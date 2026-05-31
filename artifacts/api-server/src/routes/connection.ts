import { Router, type IRouter } from "express";
import { indiClient } from "../lib/indi";
import { phd2Client } from "../lib/phd2";
import { getSettings, updateSettings } from "../lib/settings";

const router: IRouter = Router();

router.get("/connection/status", async (req, res): Promise<void> => {
  res.json({
    indi: {
      connected: indiClient.connected,
      host: indiClient.currentHost,
      port: indiClient.currentPort,
    },
    phd2: {
      connected: phd2Client.connected,
      host: phd2Client.currentHost,
      port: phd2Client.currentPort,
    },
    ekos: {
      connected: false,
      host: undefined,
      port: undefined,
    },
  });
});

router.post("/connection/indi/connect", async (req, res): Promise<void> => {
  const { host, port } = req.body as { host?: string; port?: number };
  if (!host) {
    res.status(400).json({ error: "bad_request", message: "host is required" });
    return;
  }
  try {
    await indiClient.connect(host, port ?? 7624);
    updateSettings({ indiHost: host, indiPort: port ?? 7624 });
    req.log.info({ host, port }, "INDI connected");
    res.json({ success: true, message: "Connected to INDI server", host, port: port ?? 7624 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Connection failed";
    req.log.error({ err }, "Failed to connect to INDI");
    res.status(400).json({ error: "connection_failed", message: msg });
  }
});

router.post("/connection/indi/disconnect", async (req, res): Promise<void> => {
  indiClient.disconnect();
  res.json({ success: true, message: "Disconnected from INDI server" });
});

router.post("/connection/phd2/connect", async (req, res): Promise<void> => {
  const { host, port } = req.body as { host?: string; port?: number };
  if (!host) {
    res.status(400).json({ error: "bad_request", message: "host is required" });
    return;
  }
  try {
    await phd2Client.connect(host, port ?? 4400);
    updateSettings({ phd2Host: host, phd2Port: port ?? 4400 });
    req.log.info({ host, port }, "PHD2 connected");
    res.json({ success: true, message: "Connected to PHD2", host, port: port ?? 4400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Connection failed";
    req.log.error({ err }, "Failed to connect to PHD2");
    res.status(400).json({ error: "connection_failed", message: msg });
  }
});

router.post("/connection/phd2/disconnect", async (req, res): Promise<void> => {
  phd2Client.disconnect();
  res.json({ success: true, message: "Disconnected from PHD2" });
});

router.post("/connection/ekos/connect", async (req, res): Promise<void> => {
  const { host, port } = req.body as { host?: string; port?: number };
  if (!host) {
    res.status(400).json({ error: "bad_request", message: "host is required" });
    return;
  }
  updateSettings({ ekosHost: host, ekosPort: port ?? 8624 });
  req.log.info({ host, port }, "Ekos connection requested (proxied via INDI)");
  res.json({ success: true, message: "Ekos connection registered (connect via INDI on same host)", host, port: port ?? 8624 });
});

router.post("/connection/ekos/disconnect", async (req, res): Promise<void> => {
  res.json({ success: true, message: "Ekos disconnected" });
});

export default router;
