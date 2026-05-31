import { Router, type IRouter } from "express";
import { indiClient } from "../lib/indi";

const router: IRouter = Router();

router.get("/devices", async (req, res): Promise<void> => {
  const devices = indiClient.listDevices();
  res.json(devices);
});

router.get("/devices/:deviceName/properties", async (req, res): Promise<void> => {
  const deviceName = Array.isArray(req.params.deviceName)
    ? req.params.deviceName[0]
    : req.params.deviceName;

  const properties = indiClient.getDeviceProperties(deviceName);
  res.json(properties);
});

router.post("/devices/:deviceName/properties", async (req, res): Promise<void> => {
  const deviceName = Array.isArray(req.params.deviceName)
    ? req.params.deviceName[0]
    : req.params.deviceName;

  const { property, values } = req.body as {
    property?: string;
    values?: Array<{ name: string; value: string }>;
  };

  if (!property || !values) {
    res.status(400).json({ error: "bad_request", message: "property and values are required" });
    return;
  }

  if (!indiClient.connected) {
    res.status(400).json({ error: "not_connected", message: "Not connected to INDI server" });
    return;
  }

  try {
    indiClient.setProperty(deviceName, property, values);
    res.json({ success: true, message: `Property ${property} set on ${deviceName}` });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to set property";
    req.log.error({ err }, "Failed to set INDI property");
    res.status(400).json({ error: "set_failed", message: msg });
  }
});

export default router;
