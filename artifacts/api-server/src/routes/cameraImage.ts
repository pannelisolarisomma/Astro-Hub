import { Router, type IRouter } from "express";
import * as fs from "fs";
import * as path from "path";
import { getLatestImageMetadata, getImageStats, getLatestImagePath } from "../lib/imageStore";

const router: IRouter = Router();

router.get("/camera/image/latest", async (req, res): Promise<void> => {
  res.json(getLatestImageMetadata());
});

router.get("/camera/image/stats", async (req, res): Promise<void> => {
  res.json(getImageStats());
});

// Binary endpoint – not in OpenAPI spec, called directly via fetch URL
router.get("/camera/image/preview", async (req, res): Promise<void> => {
  const imagePath = getLatestImagePath();

  if (!imagePath) {
    res.status(404).json({ error: "no_image", message: "No image available" });
    return;
  }

  const ext = path.extname(imagePath).toLowerCase();
  const contentType =
    ext === ".png" ? "image/png" :
    ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" :
    "application/octet-stream";

  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "no-cache");

  const stream = fs.createReadStream(imagePath);
  stream.on("error", () => {
    res.status(500).json({ error: "read_error", message: "Failed to read image" });
  });
  stream.pipe(res);
});

export default router;
