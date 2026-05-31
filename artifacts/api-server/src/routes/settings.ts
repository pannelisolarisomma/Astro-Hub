import { Router, type IRouter } from "express";
import { getSettings, updateSettings } from "../lib/settings";

const router: IRouter = Router();

router.get("/settings", async (req, res): Promise<void> => {
  res.json(getSettings());
});

router.post("/settings", async (req, res): Promise<void> => {
  const updates = req.body as {
    indiHost?: string;
    indiPort?: number;
    phd2Host?: string;
    phd2Port?: number;
    ekosHost?: string;
    ekosPort?: number;
    latitude?: number;
    longitude?: number;
    elevation?: number;
    autoConnect?: boolean;
    imageSavePath?: string;
  };

  const saved = updateSettings(updates);
  req.log.info("Settings updated");
  res.json(saved);
});

export default router;
