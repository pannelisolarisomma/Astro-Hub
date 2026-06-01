import { Router, type IRouter } from "express";
import { getPowerStatus, togglePort, setDewHeater } from "../lib/powerBox";

const router: IRouter = Router();

router.get("/power/status", async (req, res): Promise<void> => {
  res.json(getPowerStatus());
});

router.post("/power/ports/:portId", async (req, res): Promise<void> => {
  const { portId } = req.params;
  const { enabled } = req.body as { enabled: boolean };

  if (typeof enabled !== "boolean") {
    res.status(400).json({ error: "bad_request", message: "enabled must be boolean" });
    return;
  }

  const ok = togglePort(portId, enabled);
  if (!ok) {
    res.status(404).json({ error: "not_found", message: `Port ${portId} not found` });
    return;
  }

  res.json({ success: true, message: `Port ${portId} ${enabled ? "on" : "off"}` });
});

router.post("/power/dew", async (req, res): Promise<void> => {
  const { heater, duty } = req.body as { heater: "A" | "B"; duty: number };

  if (!["A", "B"].includes(heater)) {
    res.status(400).json({ error: "bad_request", message: "heater must be A or B" });
    return;
  }

  setDewHeater(heater, duty);
  res.json({ success: true, message: `Dew heater ${heater} set to ${duty}%` });
});

export default router;
