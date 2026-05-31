import { Router, type IRouter } from "express";
import { indiClient } from "../lib/indi";

const router: IRouter = Router();

function getFilterDevice() {
  return indiClient.getDeviceByType("filterwheel");
}

router.get("/filterwheel/status", async (req, res): Promise<void> => {
  const device = getFilterDevice();
  if (!device) {
    res.json({ connected: false, moving: false, filters: [] });
    return;
  }

  const posProp = indiClient.getDeviceProperty(device.name, "FILTER_SLOT");
  const namesProp = indiClient.getDeviceProperty(device.name, "FILTER_NAME");

  const currentPosition = posProp?.values[0] ? parseInt(posProp.values[0].value, 10) : 1;

  const filters = namesProp?.values.map((v, idx) => ({
    position: idx + 1,
    name: v.value || `Filter ${idx + 1}`,
  })) ?? Array.from({ length: 5 }, (_, i) => ({
    position: i + 1,
    name: `Filter ${i + 1}`,
  }));

  res.json({
    connected: device.connected,
    deviceName: device.name,
    currentPosition,
    filters,
    moving: posProp?.state === "Busy",
  });
});

router.post("/filterwheel/position", async (req, res): Promise<void> => {
  const { position } = req.body as { position?: number };

  if (position == null) {
    res.status(400).json({ error: "bad_request", message: "position is required" });
    return;
  }

  if (!indiClient.connected) {
    res.status(400).json({ error: "not_connected", message: "Not connected to INDI server" });
    return;
  }

  const device = getFilterDevice();
  if (!device) {
    res.status(400).json({ error: "no_filterwheel", message: "No filter wheel device found" });
    return;
  }

  try {
    indiClient.setProperty(device.name, "FILTER_SLOT", [
      { name: "FILTER_SLOT_VALUE", value: String(position) },
    ]);
    res.json({ success: true, message: `Moving filter wheel to position ${position}` });
  } catch (err) {
    res.status(400).json({ error: "move_failed", message: err instanceof Error ? err.message : "Move failed" });
  }
});

export default router;
