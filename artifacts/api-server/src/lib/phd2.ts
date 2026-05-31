import * as net from "net";
import { EventEmitter } from "events";
import { logger } from "./logger";

export type Phd2State =
  | "Stopped"
  | "Selected"
  | "Calibrating"
  | "Guiding"
  | "LostLock"
  | "Paused"
  | "Looping";

export interface GuidingPoint {
  timestamp: number;
  raError: number;
  decError: number;
  raCorrection: number;
  decCorrection: number;
  snr: number;
}

export interface GuidingStatus {
  connected: boolean;
  state: Phd2State;
  rmsTotal?: number;
  rmsRa?: number;
  rmsDec?: number;
  snr?: number;
  starMass?: number;
  pixelScale?: number;
  calibrated?: boolean;
}

class Phd2Client extends EventEmitter {
  private socket: net.Socket | null = null;
  private buffer = "";
  private _connected = false;
  private msgId = 1;
  private pendingRequests = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  private _state: Phd2State = "Stopped";
  private _rmsRa = 0;
  private _rmsDec = 0;
  private _snr = 0;
  private _calibrated = false;
  private _pixelScale = 1.0;
  private graphData: GuidingPoint[] = [];
  private host = "";
  private port = 4400;

  get connected() { return this._connected; }
  get currentHost() { return this.host; }
  get currentPort() { return this.port; }

  connect(host: string, port = 4400): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this._connected) { resolve(); return; }

      this.host = host;
      this.port = port;
      this.socket = new net.Socket();
      this.socket.setEncoding("utf8");

      const timeout = setTimeout(() => {
        this.socket?.destroy();
        reject(new Error(`Connection timeout to PHD2 at ${host}:${port}`));
      }, 5000);

      this.socket.connect(port, host, () => {
        clearTimeout(timeout);
        this._connected = true;
        logger.info({ host, port }, "Connected to PHD2");
        resolve();
      });

      this.socket.on("data", (data: string) => {
        this.buffer += data;
        this.processBuffer();
      });

      this.socket.on("error", (err) => {
        clearTimeout(timeout);
        this._connected = false;
        logger.error({ err }, "PHD2 socket error");
        if (!this._connected) reject(err);
      });

      this.socket.on("close", () => {
        this._connected = false;
        this.socket = null;
        this._state = "Stopped";
        logger.info("PHD2 connection closed");
        this.emit("disconnected");
      });
    });
  }

  disconnect() {
    this.socket?.destroy();
    this.socket = null;
    this._connected = false;
    this._state = "Stopped";
    this.pendingRequests.clear();
  }

  private processBuffer() {
    const lines = this.buffer.split("\n");
    this.buffer = lines.pop() || "";
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const msg = JSON.parse(line);
        this.handleMessage(msg);
      } catch {
        logger.debug({ line }, "PHD2 non-JSON line");
      }
    }
  }

  private handleMessage(msg: Record<string, unknown>) {
    if (msg.id !== undefined && (msg.result !== undefined || msg.error !== undefined)) {
      const pending = this.pendingRequests.get(msg.id as number);
      if (pending) {
        this.pendingRequests.delete(msg.id as number);
        if (msg.error) {
          pending.reject(new Error((msg.error as { message?: string }).message || "PHD2 error"));
        } else {
          pending.resolve(msg.result);
        }
      }
      return;
    }

    if (msg.Event) {
      this.handleEvent(msg as Record<string, unknown>);
    }
  }

  private handleEvent(event: Record<string, unknown>) {
    const name = event.Event as string;
    logger.debug({ event: name }, "PHD2 event");

    switch (name) {
      case "AppState":
        this._state = event.State as Phd2State;
        this.emit("state", this._state);
        break;
      case "StartGuiding":
        this._state = "Guiding";
        this.emit("state", this._state);
        break;
      case "Paused":
        this._state = "Paused";
        this.emit("state", this._state);
        break;
      case "Resumed":
        this._state = "Guiding";
        this.emit("state", this._state);
        break;
      case "Calibrating":
        this._state = "Calibrating";
        this.emit("state", this._state);
        break;
      case "CalibrationComplete":
        this._calibrated = true;
        this._state = "Guiding";
        this.emit("state", this._state);
        break;
      case "GuidingDithered":
        break;
      case "LockPositionLost":
        this._state = "LostLock";
        this.emit("state", this._state);
        break;
      case "GuideStep": {
        const ra = event.RADistanceRaw as number ?? 0;
        const dec = event.DecDistanceRaw as number ?? 0;
        const raCorr = event.RADuration as number ?? 0;
        const decCorr = event.DecDuration as number ?? 0;
        const snr = event.SNR as number ?? 0;

        const point: GuidingPoint = {
          timestamp: Date.now(),
          raError: ra,
          decError: dec,
          raCorrection: raCorr,
          decCorrection: decCorr,
          snr,
        };

        this.graphData.push(point);
        if (this.graphData.length > 500) {
          this.graphData.shift();
        }

        const recent = this.graphData.slice(-50);
        if (recent.length > 0) {
          const raMean = recent.reduce((s, p) => s + p.raError, 0) / recent.length;
          const decMean = recent.reduce((s, p) => s + p.decError, 0) / recent.length;
          this._rmsRa = Math.sqrt(recent.reduce((s, p) => s + (p.raError - raMean) ** 2, 0) / recent.length);
          this._rmsDec = Math.sqrt(recent.reduce((s, p) => s + (p.decError - decMean) ** 2, 0) / recent.length);
        }
        this._snr = snr;
        this.emit("guideStep", point);
        break;
      }
    }
  }

  private call<T>(method: string, params?: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      if (!this._connected || !this.socket) {
        reject(new Error("Not connected to PHD2"));
        return;
      }
      const id = this.msgId++;
      const req = JSON.stringify({ method, id, ...(params ? { params } : {}) });
      this.pendingRequests.set(id, {
        resolve: resolve as (v: unknown) => void,
        reject,
      });
      this.socket.write(req + "\r\n");
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error(`PHD2 call timeout: ${method}`));
        }
      }, 10000);
    });
  }

  getStatus(): GuidingStatus {
    return {
      connected: this._connected,
      state: this._state,
      rmsRa: this._rmsRa,
      rmsDec: this._rmsDec,
      rmsTotal: Math.sqrt(this._rmsRa ** 2 + this._rmsDec ** 2),
      snr: this._snr,
      calibrated: this._calibrated,
      pixelScale: this._pixelScale,
    };
  }

  getGraphData(limit = 100): GuidingPoint[] {
    return this.graphData.slice(-limit);
  }

  async startGuiding(): Promise<void> {
    await this.call("guide", [{ pixels: 1.5, time: 8, timeout: 40 }, false]);
  }

  async stopGuiding(): Promise<void> {
    await this.call("stop_capture");
  }

  async startCalibration(): Promise<void> {
    await this.call("guide", [{ pixels: 1.5, time: 8, timeout: 40 }, true]);
  }

  async dither(pixels: number, raOnly: boolean, settle: { pixels: number; time: number; timeout: number }): Promise<void> {
    await this.call("dither", [pixels, raOnly, settle]);
  }

  async getAppState(): Promise<string> {
    return this.call<string>("get_app_state");
  }

  async loop(): Promise<void> {
    await this.call("loop");
  }
}

export const phd2Client = new Phd2Client();
