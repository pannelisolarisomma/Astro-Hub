import { Router, type IRouter } from "express";
import { getLiveStackStatus, startLiveStack, pauseLiveStack, stopLiveStack } from "../lib/liveStack";

const router: IRouter = Router();

router.get("/livestack/status", async (req, res): Promise<void> => {
  res.json(getLiveStackStatus());
});

router.post("/livestack/start", async (req, res): Promise<void> => {
  const { exposure = 120, filter, calibrate = true } = req.body as {
    exposure?: number;
    filter?: string;
    calibrate?: boolean;
  };
  startLiveStack(exposure, filter, calibrate);
  res.json({ success: true, message: `Live stacking started — ${exposure}s frames` });
});

router.post("/livestack/stop", async (req, res): Promise<void> => {
  stopLiveStack();
  res.json({ success: true, message: "Live stacking stopped" });
});

export default router;
