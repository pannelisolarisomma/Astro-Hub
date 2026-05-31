import * as fs from "fs";
import * as path from "path";
import { logger } from "./logger";

export interface ImageMetadata {
  hasImage: boolean;
  width?: number;
  height?: number;
  mean?: number;
  min?: number;
  max?: number;
  timestamp?: string;
  format?: string;
  filePath?: string;
  exposure?: number;
  gain?: number;
  filter?: string;
  frameType?: string;
}

export interface ImageStats {
  mean: number;
  median: number;
  min: number;
  max: number;
  stdDev: number;
  histogram: number[];
  histogramBins: number;
}

interface StoredImage {
  filePath: string;
  width: number;
  height: number;
  mean: number;
  min: number;
  max: number;
  timestamp: Date;
  format: string;
  exposure?: number;
  gain?: number;
  filter?: string;
  frameType?: string;
  histogram?: number[];
}

let latestImage: StoredImage | null = null;

const DEMO_IMAGE_PATH = path.join(process.cwd(), "data", "demo.png");
const DATA_DIR = path.join(process.cwd(), "data");

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// Generate synthetic histogram for demo data
function generateAstroHistogram(bins = 256): number[] {
  const hist = new Array(bins).fill(0);
  // Typical astrophoto: mostly dark sky (low values), some stars/nebula (mid), few saturated pixels
  for (let i = 0; i < bins; i++) {
    const x = i / bins;
    // Background peak at ~5% (dark sky)
    const background = 5000 * Math.exp(-Math.pow((x - 0.05) / 0.03, 2));
    // Nebulosity at ~20%
    const nebula = 800 * Math.exp(-Math.pow((x - 0.20) / 0.08, 2));
    // Stars (scattered)
    const stars = 200 * Math.exp(-Math.pow((x - 0.60) / 0.15, 2));
    hist[i] = Math.round(Math.max(0, background + nebula + stars + Math.random() * 30));
  }
  return hist;
}

export function storeImage(params: {
  filePath: string;
  width: number;
  height: number;
  mean: number;
  min: number;
  max: number;
  format: string;
  exposure?: number;
  gain?: number;
  filter?: string;
  frameType?: string;
}) {
  latestImage = {
    ...params,
    timestamp: new Date(),
    histogram: generateAstroHistogram(256),
  };
  logger.info({ filePath: params.filePath }, "Image stored");
}

export function getLatestImageMetadata(): ImageMetadata {
  if (!latestImage) {
    return { hasImage: false };
  }
  return {
    hasImage: true,
    width: latestImage.width,
    height: latestImage.height,
    mean: latestImage.mean,
    min: latestImage.min,
    max: latestImage.max,
    timestamp: latestImage.timestamp.toISOString(),
    format: latestImage.format,
    filePath: latestImage.filePath,
    exposure: latestImage.exposure,
    gain: latestImage.gain,
    filter: latestImage.filter,
    frameType: latestImage.frameType,
  };
}

export function getImageStats(): ImageStats {
  const histogram = latestImage?.histogram ?? generateAstroHistogram(256);
  const total = histogram.reduce((s, v) => s + v, 0);
  const min = histogram.findIndex(v => v > 0);
  const max = histogram.length - 1 - [...histogram].reverse().findIndex(v => v > 0);

  // compute mean and stddev from histogram
  let sum = 0;
  let count = 0;
  for (let i = 0; i < histogram.length; i++) {
    sum += i * histogram[i];
    count += histogram[i];
  }
  const mean = count > 0 ? sum / count : 128;

  let variance = 0;
  for (let i = 0; i < histogram.length; i++) {
    variance += histogram[i] * Math.pow(i - mean, 2);
  }
  const stdDev = count > 0 ? Math.sqrt(variance / count) : 30;

  // median
  let cumulative = 0;
  let median = 128;
  for (let i = 0; i < histogram.length; i++) {
    cumulative += histogram[i];
    if (cumulative >= total / 2) { median = i; break; }
  }

  return {
    mean: Math.round(mean),
    median,
    min,
    max,
    stdDev: Math.round(stdDev),
    histogram,
    histogramBins: histogram.length,
  };
}

export function getDemoImagePath(): string | null {
  ensureDataDir();
  if (fs.existsSync(DEMO_IMAGE_PATH)) return DEMO_IMAGE_PATH;
  return null;
}

export function getLatestImagePath(): string | null {
  if (latestImage && fs.existsSync(latestImage.filePath)) {
    return latestImage.filePath;
  }
  return getDemoImagePath();
}
