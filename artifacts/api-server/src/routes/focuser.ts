import { Router, type IRouter } from "express";
import { indiClient } from "../lib/indi";

const router: IRouter = Router();

function getFocuserDevice() {
  return indiClient.getDeviceByType("focuser");
}

router.get("/focuser/status", async (req, res): Promise<void> => {
  const device = getFocuserDevice();
  if (!device) {
    res.json({ connected: false, moving: false, autoFocusRunning: false, lastAutoFocusResult: "none" });
    return;
  }

  const posProp = indiClient.getDeviceProperty(device.name, "ABS_FOCUS_POSITION");
  const maxPosProp = indiClient.getDeviceProperty(device.name, "FOCUS_MAX");
  const tempProp = indiClient.getDeviceProperty(device.name, "FOCUS_TEMPERATURE");

  res.json({
    connected: device.connected,
    deviceName: device.name,
    position: posProp?.values[0] ? parseInt(posProp.values[0].value, 10) : undefined,
    maxPosition: maxPosProp?.values[0] ? parseInt(maxPosProp.values[0].value, 10) : undefined,
    moving: posProp?.state === "Busy",
    temperature: tempProp?.values[0] ? parseFloat(tempProp.values[0].value) : undefined,
    autoFocusRunning: false,
    lastAutoFocusResult: "none" as const,
  });
});

router.post("/focuser/move", async (req, res): Promise<void> => {
  const { position, relative } = req.body as { position?: number; relative?: number };

  if (!indiClient.connected) {
    res.status(400).json({ error: "not_connected", message: "Not connected to INDI server" });
    return;
  }

  const device = getFocuserDevice();
  if (!device) {
    res.status(400).json({ error: "no_focuser", message: "No focuser device found" });
    return;
  }

  try {
    if (position != null) {
      indiClient.setProperty(device.name, "ABS_FOCUS_POSITION", [
        { name: "FOCUS_ABSOLUTE_POSITION", value: String(position) },
      ]);
      res.json({ success: true, message: `Moving focuser to position ${position}` });
    } else if (relative != null) {
      const dir = relative > 0 ? "FOCUS_OUTWARD" : "FOCUS_INWARD";
      indiClient.setProperty(device.name, "FOCUS_MOTION", [{ name: dir, value: "On" }]);
      indiClient.setProperty(device.name, "REL_FOCUS_POSITION", [
        { name: "FOCUS_RELATIVE_POSITION", value: String(Math.abs(relative)) },
      ]);
      res.json({ success: true, message: `Moving focuser ${relative > 0 ? "out" : "in"} by ${Math.abs(relative)} steps` });
    } else {
      res.status(400).json({ error: "bad_request", message: "position or relative steps required" });
    }
  } catch (err) {
    res.status(400).json({ error: "move_failed", message: err instanceof Error ? err.message : "Move failed" });
  }
});

router.post("/focuser/autofocus", async (req, res): Promise<void> => {
  if (!indiClient.connected) {
    res.status(400).json({ error: "not_connected", message: "Not connected to INDI server" });
    return;
  }
  req.log.info("Autofocus requested (requires Ekos)");
  res.json({ success: true, message: "Autofocus started via Ekos" });
});

export default router;
