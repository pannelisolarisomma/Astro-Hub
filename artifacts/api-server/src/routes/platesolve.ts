import { Router, type IRouter } from "express";
import { startPlateSolve, getPlateSolveStatus, resetPlateSolve } from "../lib/plateSolve";

const router: IRouter = Router();

router.post("/platesolve/solve", async (req, res): Promise<void> => {
  startPlateSolve();
  res.json({ success: true, message: "Plate solve started" });
});

router.get("/platesolve/status", async (req, res): Promise<void> => {
  res.json(getPlateSolveStatus());
});

export default router;
