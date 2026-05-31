import { Router, type IRouter } from "express";
import { searchTargets, getVisibleTargets, getSkyOverview } from "../lib/targets";
import { getSettings } from "../lib/settings";

const router: IRouter = Router();

router.get("/targets/search", async (req, res): Promise<void> => {
  const qRaw = Array.isArray(req.query.q) ? req.query.q[0] : req.query.q;
  const limitRaw = Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit;

  const q = String(qRaw ?? "");
  const limit = limitRaw ? parseInt(String(limitRaw), 10) : 20;

  if (!q) {
    res.status(400).json({ error: "bad_request", message: "Query parameter q is required" });
    return;
  }

  res.json(searchTargets(q, limit));
});

router.get("/targets/visible", async (req, res): Promise<void> => {
  const settings = getSettings();
  const lat = settings.latitude ?? 40.7128;
  const lon = settings.longitude ?? -74.006;
  res.json(getVisibleTargets(lat, lon));
});

router.get("/sky/overview", async (req, res): Promise<void> => {
  const settings = getSettings();
  const lat = settings.latitude ?? 40.7128;
  const lon = settings.longitude ?? -74.006;
  res.json(getSkyOverview(lat, lon));
});

export default router;
