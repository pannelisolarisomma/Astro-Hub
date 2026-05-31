import * as net from "net";
import { EventEmitter } from "events";
import { logger } from "./logger";

export interface IndiDevice {
  name: string;
  type: "camera" | "mount" | "focuser" | "filterwheel" | "guider" | "weather" | "dome" | "generic";
  connected: boolean;
  driver?: string;
}

export interface IndiPropertyValue {
  name: string;
  label: string;
  value: string;
}

export interface IndiProperty {
  name: string;
  label: string;
  type: "number" | "text" | "switch" | "light" | "blob";
  state: "Idle" | "Ok" | "Busy" | "Alert";
  values: IndiPropertyValue[];
}

const DEVICE_TYPE_MAP: Record<string, IndiDevice["type"]> = {
  "CCD": "camera",
  "Camera": "camera",
  "Telescope": "mount",
  "Mount": "mount",
  "EQ": "mount",
  "Focuser": "focuser",
  "Filter": "filterwheel",
  "Guider": "guider",
  "Weather": "weather",
  "Dome": "dome",
};

function detectDeviceType(name: string): IndiDevice["type"] {
  const upper = name.toUpperCase();
  for (const [key, type] of Object.entries(DEVICE_TYPE_MAP)) {
    if (upper.includes(key.toUpperCase())) return type;
  }
  return "generic";
}

class IndiClient extends EventEmitter {
  private socket: net.Socket | null = null;
  private buffer = "";
  private devices = new Map<string, IndiDevice>();
  private properties = new Map<string, IndiProperty[]>();
  private _connected = false;
  private host = "";
  private port = 7624;
  private msgId = 1;

  get connected() { return this._connected; }
  get currentHost() { return this.host; }
  get currentPort() { return this.port; }

  connect(host: string, port = 7624): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this._connected) {
        resolve();
        return;
      }

      this.host = host;
      this.port = port;
      this.socket = new net.Socket();
      this.socket.setEncoding("utf8");

      const timeout = setTimeout(() => {
        this.socket?.destroy();
        reject(new Error(`Connection timeout to INDI server at ${host}:${port}`));
      }, 5000);

      this.socket.connect(port, host, () => {
        clearTimeout(timeout);
        this._connected = true;
        logger.info({ host, port }, "Connected to INDI server");
        this.send("<getProperties version=\"1.7\"/>");
        resolve();
      });

      this.socket.on("data", (data: string) => {
        this.buffer += data;
        this.parseBuffer();
      });

      this.socket.on("error", (err) => {
        clearTimeout(timeout);
        const wasConnecting = !this._connected;
        this._connected = false;
        logger.error({ err }, "INDI socket error");
        if (wasConnecting) {
          reject(err);
        }
        // Do NOT re-emit the error — unhandled EventEmitter errors crash Node.js
      });

      this.socket.on("close", () => {
        this._connected = false;
        this.socket = null;
        logger.info("INDI connection closed");
        this.emit("disconnected");
      });
    });
  }

  disconnect() {
    this.socket?.destroy();
    this.socket = null;
    this._connected = false;
    this.devices.clear();
    this.properties.clear();
  }

  private send(xml: string) {
    if (!this.socket || !this._connected) return;
    this.socket.write(xml + "\n");
  }

  private parseBuffer() {
    const xmlRegex = /<(def\w+|set\w+|del\w+|message)[^>]*>[\s\S]*?<\/\1>|<(getProperties|enableBLOB)[^/]*/g;
    let match;
    while ((match = xmlRegex.exec(this.buffer)) !== null) {
      this.parseXmlElement(match[0]);
    }
    const lastClose = this.buffer.lastIndexOf(">");
    if (lastClose >= 0) {
      this.buffer = this.buffer.slice(lastClose + 1);
    }
  }

  private parseXmlElement(xml: string) {
    const deviceMatch = xml.match(/device="([^"]+)"/);
    const nameMatch = xml.match(/name="([^"]+)"/);
    const labelMatch = xml.match(/label="([^"]+)"/);
    const stateMatch = xml.match(/state="([^"]+)"/);

    if (!deviceMatch) return;
    const deviceName = deviceMatch[1];

    if (!this.devices.has(deviceName)) {
      const device: IndiDevice = {
        name: deviceName,
        type: detectDeviceType(deviceName),
        connected: false,
      };
      this.devices.set(deviceName, device);
      this.properties.set(deviceName, []);
      logger.debug({ deviceName }, "Discovered INDI device");
    }

    if (nameMatch && stateMatch) {
      const propName = nameMatch[1];
      const state = stateMatch[1] as IndiProperty["state"];
      const typeTag = xml.match(/<(def|set)(Number|Text|Switch|Light)Vector/);
      if (!typeTag) return;

      const type = typeTag[2].toLowerCase() as IndiProperty["type"];
      const values: IndiPropertyValue[] = [];

      const valueRegex = /<(one(?:Number|Text|Switch|Light))[^>]*name="([^"]+)"[^>]*(?:label="([^"]*)"[^>]*)?>([^<]*)<\/\1>/g;
      let vm;
      while ((vm = valueRegex.exec(xml)) !== null) {
        values.push({
          name: vm[2],
          label: vm[3] || vm[2],
          value: vm[4].trim(),
        });
      }

      const prop: IndiProperty = {
        name: propName,
        label: labelMatch?.[1] || propName,
        type,
        state,
        values,
      };

      const deviceProps = this.properties.get(deviceName) || [];
      const idx = deviceProps.findIndex(p => p.name === propName);
      if (idx >= 0) {
        deviceProps[idx] = prop;
      } else {
        deviceProps.push(prop);
      }
      this.properties.set(deviceName, deviceProps);

      if (propName === "CONNECTION") {
        const connectVal = values.find(v => v.name === "CONNECT");
        const device = this.devices.get(deviceName);
        if (device && connectVal) {
          device.connected = connectVal.value === "On";
        }
      }

      this.emit("property", deviceName, prop);
    }
  }

  setProperty(deviceName: string, property: string, values: { name: string; value: string }[]) {
    const device = this.devices.get(deviceName);
    if (!device) throw new Error(`Device ${deviceName} not found`);

    const props = this.properties.get(deviceName) || [];
    const prop = props.find(p => p.name === property);
    if (!prop) throw new Error(`Property ${property} not found on device ${deviceName}`);

    const valueXml = values
      .map(v => `<one${this.typeTag(prop.type)} name="${v.name}">${v.value}</one${this.typeTag(prop.type)}>`)
      .join("");

    const tag = `new${this.typeName(prop.type)}Vector`;
    const xml = `<${tag} device="${deviceName}" name="${property}">${valueXml}</${tag}>`;
    this.send(xml);
  }

  private typeTag(type: string) {
    return type.charAt(0).toUpperCase() + type.slice(1);
  }

  private typeName(type: string) {
    return type.charAt(0).toUpperCase() + type.slice(1);
  }

  getDeviceProperty(deviceName: string, propName: string): IndiProperty | undefined {
    return this.properties.get(deviceName)?.find(p => p.name === propName);
  }

  getDevicePropertyValue(deviceName: string, propName: string, valueName: string): string | undefined {
    const prop = this.getDeviceProperty(deviceName, propName);
    return prop?.values.find(v => v.name === valueName)?.value;
  }

  listDevices(): IndiDevice[] {
    return Array.from(this.devices.values());
  }

  getDeviceProperties(deviceName: string): IndiProperty[] {
    return this.properties.get(deviceName) || [];
  }

  getDeviceByType(type: IndiDevice["type"]): IndiDevice | undefined {
    return Array.from(this.devices.values()).find(d => d.type === type);
  }

  connectDevice(deviceName: string) {
    this.setProperty(deviceName, "CONNECTION", [{ name: "CONNECT", value: "On" }]);
  }

  disconnectDevice(deviceName: string) {
    this.setProperty(deviceName, "CONNECTION", [{ name: "DISCONNECT", value: "On" }]);
  }
}

export const indiClient = new IndiClient();
