import { Router, type IRouter } from "express";
import {
  getPAStatus,
  startPolarAlign,
  advancePolarAlign,
  markAligned,
  stopPolarAlign,
} from "../lib/polarAlign";

const router: IRouter = Router();

router.get("/polaralign/status", async (req, res): Promise<void> => {
  res.json(getPAStatus());
});

router.post("/polaralign/start", async (req, res): Promise<void> => {
  startPolarAlign();
  res.json({ success: true, message: "Polar alignment started" });
});

router.post("/polaralign/advance", async (req, res): Promise<void> => {
  advancePolarAlign();
  res.json({ success: true, message: "Advanced to next step" });
});

router.post("/polaralign/complete", async (req, res): Promise<void> => {
  markAligned();
  res.json({ success: true, message: "Polar alignment marked as complete" });
});

router.post("/polaralign/stop", async (req, res): Promise<void> => {
  stopPolarAlign();
  res.json({ success: true, message: "Polar alignment cancelled" });
});

export default router;
