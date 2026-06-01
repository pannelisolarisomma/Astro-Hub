import { Router, type IRouter } from "express";
import {
  getFocusStatus,
  startAutoFocus,
  stopAutoFocus,
  moveFocuserTo,
} from "../lib/focusEngine";

const router: IRouter = Router();

router.get("/focus/status", async (req, res): Promise<void> => {
  res.json(getFocusStatus());
});

router.get("/focus/vcurve", async (req, res): Promise<void> => {
  const status = getFocusStatus();
  res.json({
    points: status.curve,
    optimalPosition: status.optimalPosition,
    minFwhm: status.optimalPosition
      ? status.curve.find(p => p.position === status.optimalPosition)?.fwhm
      : undefined,
  });
});

router.post("/focus/start", async (req, res): Promise<void> => {
  const { stepSize = 200, steps = 11 } = req.body as { stepSize?: number; steps?: number };
  startAutoFocus(stepSize, steps);
  res.json({ success: true, message: `Auto-focus started: ${steps} steps × ${stepSize} positions` });
});

router.post("/focus/stop", async (req, res): Promise<void> => {
  stopAutoFocus();
  res.json({ success: true, message: "Auto-focus stopped" });
});

export default router;
