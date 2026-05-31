import { Router, type IRouter } from "express";
import { phd2Client } from "../lib/phd2";

const router: IRouter = Router();

router.get("/guiding/status", async (req, res): Promise<void> => {
  res.json(phd2Client.getStatus());
});

router.post("/guiding/start", async (req, res): Promise<void> => {
  if (!phd2Client.connected) {
    res.status(400).json({ error: "not_connected", message: "Not connected to PHD2" });
    return;
  }
  try {
    await phd2Client.startGuiding();
    res.json({ success: true, message: "Guiding started" });
  } catch (err) {
    req.log.error({ err }, "Failed to start guiding");
    res.status(400).json({ error: "guide_failed", message: err instanceof Error ? err.message : "Failed to start guiding" });
  }
});

router.post("/guiding/stop", async (req, res): Promise<void> => {
  if (!phd2Client.connected) {
    res.status(400).json({ error: "not_connected", message: "Not connected to PHD2" });
    return;
  }
  try {
    await phd2Client.stopGuiding();
    res.json({ success: true, message: "Guiding stopped" });
  } catch (err) {
    req.log.error({ err }, "Failed to stop guiding");
    res.status(400).json({ error: "stop_failed", message: err instanceof Error ? err.message : "Failed to stop guiding" });
  }
});

router.post("/guiding/calibrate", async (req, res): Promise<void> => {
  if (!phd2Client.connected) {
    res.status(400).json({ error: "not_connected", message: "Not connected to PHD2" });
    return;
  }
  try {
    await phd2Client.startCalibration();
    res.json({ success: true, message: "Calibration started" });
  } catch (err) {
    req.log.error({ err }, "Failed to start calibration");
    res.status(400).json({ error: "calibrate_failed", message: err instanceof Error ? err.message : "Failed to start calibration" });
  }
});

router.post("/guiding/dither", async (req, res): Promise<void> => {
  const { pixels = 3, raOnly = false, settle } = req.body as {
    pixels?: number;
    raOnly?: boolean;
    settle?: { pixels?: number; time?: number; timeout?: number };
  };

  if (!phd2Client.connected) {
    res.status(400).json({ error: "not_connected", message: "Not connected to PHD2" });
    return;
  }

  try {
    await phd2Client.dither(pixels, raOnly, {
      pixels: settle?.pixels ?? 1.5,
      time: settle?.time ?? 8,
      timeout: settle?.timeout ?? 40,
    });
    res.json({ success: true, message: `Dither sent (${pixels}px)` });
  } catch (err) {
    req.log.error({ err }, "Failed to dither");
    res.status(400).json({ error: "dither_failed", message: err instanceof Error ? err.message : "Failed to dither" });
  }
});

router.get("/guiding/graph", async (req, res): Promise<void> => {
  const limitRaw = Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit;
  const limit = limitRaw ? parseInt(String(limitRaw), 10) : 100;
  const points = phd2Client.getGraphData(limit);
  const status = phd2Client.getStatus();

  res.json({
    points,
    rmsRa: status.rmsRa,
    rmsDec: status.rmsDec,
    rmsTotal: status.rmsTotal,
  });
});

export default router;
