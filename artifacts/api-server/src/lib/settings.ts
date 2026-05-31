import * as fs from "fs";
import * as path from "path";
import { logger } from "./logger";

export interface AppSettings {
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
}

const SETTINGS_FILE = path.join(process.cwd(), "data", "settings.json");

function ensureDataDir() {
  const dir = path.dirname(SETTINGS_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function loadSettings(): AppSettings {
  try {
    ensureDataDir();
    if (fs.existsSync(SETTINGS_FILE)) {
      const raw = fs.readFileSync(SETTINGS_FILE, "utf8");
      return JSON.parse(raw) as AppSettings;
    }
  } catch (err) {
    logger.error({ err }, "Failed to load settings");
  }
  return {
    indiHost: "localhost",
    indiPort: 7624,
    phd2Host: "localhost",
    phd2Port: 4400,
    ekosHost: "localhost",
    ekosPort: 8624,
    autoConnect: false,
  };
}

export function saveSettings(settings: AppSettings): AppSettings {
  try {
    ensureDataDir();
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), "utf8");
    logger.info("Settings saved");
  } catch (err) {
    logger.error({ err }, "Failed to save settings");
  }
  return settings;
}

let _cachedSettings: AppSettings | null = null;

export function getSettings(): AppSettings {
  if (!_cachedSettings) {
    _cachedSettings = loadSettings();
  }
  return _cachedSettings;
}

export function updateSettings(updates: Partial<AppSettings>): AppSettings {
  const current = getSettings();
  _cachedSettings = { ...current, ...updates };
  return saveSettings(_cachedSettings);
}
