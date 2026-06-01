import { Router, type IRouter } from "express";
import { indiClient } from "../lib/indi";

const router: IRouter = Router();

function getMountDevice() {
  return indiClient.getDeviceByType("mount");
}

function getMountStatus() {
  const device = getMountDevice();
  if (!device) {
    return { connected: false, tracking: false, parked: false, slewing: false };
  }

  const eqCoords = indiClient.getDeviceProperty(device.name, "EQUATORIAL_EOD_COORD");
  const ra = eqCoords?.values.find(v => v.name === "RA")?.value;
  const dec = eqCoords?.values.find(v => v.name === "DEC")?.value;

  const trackProp = indiClient.getDeviceProperty(device.name, "TELESCOPE_TRACK_STATE");
  const tracking = trackProp?.values.find(v => v.name === "TRACK_ON")?.value === "On";

  const parkProp = indiClient.getDeviceProperty(device.name, "TELESCOPE_PARK");
  const parked = parkProp?.values.find(v => v.name === "PARK")?.value === "On";

  const motionProp = indiClient.getDeviceProperty(device.name, "EQUATORIAL_EOD_COORD");
  const slewing = motionProp?.state === "Busy";

  const trackModeProp = indiClient.getDeviceProperty(device.name, "TELESCOPE_TRACK_MODE");
  let trackingMode: string | undefined;
  if (trackModeProp) {
    const on = trackModeProp.values.find(v => v.value === "On");
    trackingMode = on?.label;
  }

  return {
    connected: device.connected,
    deviceName: device.name,
    tracking,
    parked,
    slewing,
    ra: ra ? parseFloat(ra) : undefined,
    dec: dec ? parseFloat(dec) : undefined,
    trackingMode: trackingMode as "Sidereal" | "Solar" | "Lunar" | "None" | undefined,
    pierSide: "Unknown" as const,
  };
}

router.get("/mount/status", async (req, res): Promise<void> => {
  res.json(getMountStatus());
});

router.post("/mount/goto", async (req, res): Promise<void> => {
  const { ra, dec, targetName } = req.body as { ra?: number; dec?: number; targetName?: string };

  if (ra == null || dec == null) {
    res.status(400).json({ error: "bad_request", message: "ra and dec are required" });
    return;
  }

  if (!indiClient.connected) {
    res.status(400).json({ error: "not_connected", message: "Not connected to INDI server" });
    return;
  }

  const device = getMountDevice();
  if (!device) {
    res.status(400).json({ error: "no_mount", message: "No mount device found" });
    return;
  }

  try {
    indiClient.setProperty(device.name, "ON_COORD_SET", [
      { name: "TRACK", value: "On" },
    ]);
    indiClient.setProperty(device.name, "EQUATORIAL_EOD_COORD", [
      { name: "RA", value: String(ra) },
      { name: "DEC", value: String(dec) },
    ]);
    req.log.info({ deviceName: device.name, ra, dec, targetName }, "Mount slewing to target");
    res.json({ success: true, message: `Slewing to ${targetName ?? `RA ${ra.toFixed(4)}h Dec ${dec.toFixed(4)}°`}` });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Goto failed";
    res.status(400).json({ error: "goto_failed", message: msg });
  }
});

router.post("/mount/park", async (req, res): Promise<void> => {
  const device = getMountDevice();
  if (!device || !indiClient.connected) {
    res.status(400).json({ error: "not_connected", message: "Mount not connected" });
    return;
  }
  try {
    indiClient.setProperty(device.name, "TELESCOPE_PARK", [{ name: "PARK", value: "On" }]);
    res.json({ success: true, message: "Parking mount" });
  } catch (err) {
    res.status(400).json({ error: "park_failed", message: err instanceof Error ? err.message : "Park failed" });
  }
});

router.post("/mount/unpark", async (req, res): Promise<void> => {
  const device = getMountDevice();
  if (!device || !indiClient.connected) {
    res.status(400).json({ error: "not_connected", message: "Mount not connected" });
    return;
  }
  try {
    indiClient.setProperty(device.name, "TELESCOPE_PARK", [{ name: "UNPARK", value: "On" }]);
    res.json({ success: true, message: "Unparking mount" });
  } catch (err) {
    res.status(400).json({ error: "unpark_failed", message: err instanceof Error ? err.message : "Unpark failed" });
  }
});

router.post("/mount/track", async (req, res): Promise<void> => {
  const { enabled, mode } = req.body as { enabled?: boolean; mode?: string };
  const device = getMountDevice();
  if (!device || !indiClient.connected) {
    res.status(400).json({ error: "not_connected", message: "Mount not connected" });
    return;
  }
  try {
    indiClient.setProperty(device.name, "TELESCOPE_TRACK_STATE", [
      { name: enabled ? "TRACK_ON" : "TRACK_OFF", value: "On" },
    ]);
    res.json({ success: true, message: `Tracking ${enabled ? "started" : "stopped"}` });
  } catch (err) {
    res.status(400).json({ error: "track_failed", message: err instanceof Error ? err.message : "Track failed" });
  }
});

router.post("/mount/abort", async (req, res): Promise<void> => {
  const device = getMountDevice();
  if (!device || !indiClient.connected) {
    res.status(400).json({ error: "not_connected", message: "Mount not connected" });
    return;
  }
  try {
    indiClient.setProperty(device.name, "TELESCOPE_ABORT_MOTION", [{ name: "ABORT_MOTION", value: "On" }]);
    res.json({ success: true, message: "Slew aborted" });
  } catch (err) {
    res.status(400).json({ error: "abort_failed", message: err instanceof Error ? err.message : "Abort failed" });
  }
});

const JOG_MOTION_MAP: Record<string, { prop: string; name: string }> = {
  N: { prop: "TELESCOPE_MOTION_NS", name: "MOTION_NORTH" },
  S: { prop: "TELESCOPE_MOTION_NS", name: "MOTION_SOUTH" },
  E: { prop: "TELESCOPE_MOTION_WE", name: "MOTION_EAST" },
  W: { prop: "TELESCOPE_MOTION_WE", name: "MOTION_WEST" },
};

router.post("/mount/jog", async (req, res): Promise<void> => {
  const { direction, rate } = req.body as { direction: string; rate?: number };

  if (direction === "stop") {
    if (indiClient.connected) {
      const device = getMountDevice();
      if (device) {
        indiClient.setProperty(device.name, "TELESCOPE_ABORT_MOTION", [{ name: "ABORT_MOTION", value: "On" }]);
      }
    }
    res.json({ success: true, message: "Jog stopped" });
    return;
  }

  const motion = JOG_MOTION_MAP[direction];
  if (!motion) {
    res.status(400).json({ error: "bad_request", message: `Unknown direction ${direction}` });
    return;
  }

  if (!indiClient.connected) {
    // Allow dry-run (simulated) when not connected
    res.json({ success: true, message: `Jog ${direction} (simulated)` });
    return;
  }

  const device = getMountDevice();
  if (!device) {
    res.status(400).json({ error: "no_mount", message: "No mount found" });
    return;
  }

  try {
    indiClient.setProperty(device.name, motion.prop, [{ name: motion.name, value: "On" }]);
    res.json({ success: true, message: `Jogging ${direction}` });
  } catch (err) {
    res.status(400).json({ error: "jog_failed", message: err instanceof Error ? err.message : "Jog failed" });
  }
});

// Simulated meridian flip state
let meridianFlipEnabled = true;
let isFlipping = false;

router.get("/mount/meridianflip/status", async (req, res): Promise<void> => {
  const status = getMountStatus();
  const minutesToFlip = status.ra != null
    ? Math.max(0, 120 - ((status.ra * 60) % 240))
    : 45;
  res.json({
    enabled: meridianFlipEnabled,
    isPastMeridian: minutesToFlip < 5,
    minutesToFlip: +minutesToFlip.toFixed(1),
    isFlipping,
    flipOffset: 5,
  });
});

router.post("/mount/meridianflip/trigger", async (req, res): Promise<void> => {
  isFlipping = true;
  setTimeout(() => { isFlipping = false; }, 15000);
  res.json({ success: true, message: "Meridian flip initiated" });
});

export default router;
