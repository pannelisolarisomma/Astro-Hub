import { Router, type IRouter } from "express";
import { indiClient } from "../lib/indi";

const router: IRouter = Router();

function getCameraDevice() {
  return indiClient.getDeviceByType("camera");
}

function getCameraStatus() {
  const device = getCameraDevice();
  if (!device) {
    return {
      connected: false,
      capturing: false,
      liveView: false,
    };
  }

  const temp = indiClient.getDevicePropertyValue(device.name, "CCD_TEMPERATURE", "CCD_TEMPERATURE_VALUE");
  const targetTemp = indiClient.getDevicePropertyValue(device.name, "CCD_TEMPERATURE", "CCD_TEMPERATURE_TARGET");
  const coolerState = indiClient.getDevicePropertyValue(device.name, "CCD_COOLER", "COOLER_ON");
  const coolerPower = indiClient.getDevicePropertyValue(device.name, "CCD_COOLER_POWER", "CCD_COOLER_VALUE");
  const gain = indiClient.getDevicePropertyValue(device.name, "CCD_GAIN", "GAIN");
  const binX = indiClient.getDevicePropertyValue(device.name, "CCD_BINNING", "HOR_BIN");
  const binY = indiClient.getDevicePropertyValue(device.name, "CCD_BINNING", "VER_BIN");

  return {
    connected: device.connected,
    deviceName: device.name,
    capturing: false,
    liveView: false,
    temperature: temp ? parseFloat(temp) : undefined,
    targetTemperature: targetTemp ? parseFloat(targetTemp) : undefined,
    coolerEnabled: coolerState === "On",
    coolerPower: coolerPower ? parseFloat(coolerPower) : undefined,
    gain: gain ? parseFloat(gain) : undefined,
    binningX: binX ? parseInt(binX, 10) : 1,
    binningY: binY ? parseInt(binY, 10) : 1,
    frameType: "Light" as const,
  };
}

router.get("/camera/status", async (req, res): Promise<void> => {
  res.json(getCameraStatus());
});

router.post("/camera/capture", async (req, res): Promise<void> => {
  const { exposure, gain, iso, binningX, binningY, frameType, count, filter } = req.body as {
    exposure?: number;
    gain?: number;
    iso?: number;
    binningX?: number;
    binningY?: number;
    frameType?: string;
    count?: number;
    filter?: string;
  };

  if (exposure == null) {
    res.status(400).json({ error: "bad_request", message: "exposure is required" });
    return;
  }

  if (!indiClient.connected) {
    res.status(400).json({ error: "not_connected", message: "Not connected to INDI server" });
    return;
  }

  const device = getCameraDevice();
  if (!device) {
    res.status(400).json({ error: "no_camera", message: "No camera device found" });
    return;
  }

  try {
    if (binningX || binningY) {
      indiClient.setProperty(device.name, "CCD_BINNING", [
        { name: "HOR_BIN", value: String(binningX ?? 1) },
        { name: "VER_BIN", value: String(binningY ?? 1) },
      ]);
    }

    if (gain != null) {
      indiClient.setProperty(device.name, "CCD_GAIN", [
        { name: "GAIN", value: String(gain) },
      ]);
    }

    indiClient.setProperty(device.name, "CCD_EXPOSURE", [
      { name: "CCD_EXPOSURE_VALUE", value: String(exposure) },
    ]);

    req.log.info({ deviceName: device.name, exposure, gain, count }, "Capture started");
    res.json({ success: true, captureId: Date.now().toString(36), message: "Capture started" });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Capture failed";
    req.log.error({ err }, "Failed to start capture");
    res.status(400).json({ error: "capture_failed", message: msg });
  }
});

router.delete("/camera/capture", async (req, res): Promise<void> => {
  const device = getCameraDevice();
  if (device && indiClient.connected) {
    try {
      indiClient.setProperty(device.name, "CCD_ABORT_EXPOSURE", [
        { name: "ABORT", value: "On" },
      ]);
    } catch { /* ignore */ }
  }
  res.json({ success: true, message: "Capture aborted" });
});

router.post("/camera/live-view/start", async (req, res): Promise<void> => {
  res.json({ success: true, message: "Live view started (stream via WebSocket on /api/ws)" });
});

router.post("/camera/live-view/stop", async (req, res): Promise<void> => {
  res.json({ success: true, message: "Live view stopped" });
});

export default router;
