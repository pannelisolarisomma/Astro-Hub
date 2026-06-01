import { logger } from "./logger";

export interface PowerPort {
  id: string;
  name: string;
  enabled: boolean;
  current: number;   // Amps
  voltage: number;   // Volts
  watts: number;
}

export interface PowerBoxStatus {
  connected: boolean;
  totalCurrent: number;
  inputVoltage: number;
  dewHeaterA: number;   // 0-100 duty cycle
  dewHeaterB: number;
  temperature: number;
  humidity: number;
  ports: PowerPort[];
}

const state: PowerBoxStatus = {
  connected: true,
  totalCurrent: 2.1,
  inputVoltage: 12.1,
  dewHeaterA: 30,
  dewHeaterB: 0,
  temperature: 14.2,
  humidity: 68,
  ports: [
    { id: "dc1", name: "Mount", enabled: true,  current: 0.8, voltage: 12.1, watts: 9.7 },
    { id: "dc2", name: "Camera", enabled: true,  current: 0.9, voltage: 12.0, watts: 10.8 },
    { id: "dc3", name: "Focuser", enabled: true,  current: 0.2, voltage: 12.1, watts: 2.4 },
    { id: "dc4", name: "Dew Shield", enabled: false, current: 0.0, voltage: 0.0, watts: 0.0 },
    { id: "usb1", name: "USB Hub", enabled: true, current: 0.1, voltage: 5.0, watts: 0.5 },
    { id: "usb2", name: "Guide Camera", enabled: true, current: 0.1, voltage: 5.0, watts: 0.5 },
  ],
};

// Simulate small current fluctuations
function fluctuate(base: number, pct = 0.05): number {
  return +(base * (1 + (Math.random() - 0.5) * pct)).toFixed(2);
}

export function getPowerStatus(): PowerBoxStatus {
  const ports = state.ports.map(p => ({
    ...p,
    current: p.enabled ? fluctuate(p.current) : 0,
    voltage: p.enabled ? fluctuate(p.voltage, 0.01) : 0,
  }));
  const totalCurrent = ports.reduce((s, p) => s + p.current, 0);
  return {
    ...state,
    ports,
    totalCurrent: +totalCurrent.toFixed(2),
    inputVoltage: fluctuate(state.inputVoltage, 0.005),
    temperature: +(state.temperature + (Math.random() - 0.5) * 0.1).toFixed(1),
    humidity: +Math.max(0, Math.min(100, state.humidity + (Math.random() - 0.5) * 0.5)).toFixed(0),
  };
}

export function togglePort(portId: string, enabled: boolean): boolean {
  const port = state.ports.find(p => p.id === portId);
  if (!port) return false;
  port.enabled = enabled;
  logger.info({ portId, enabled }, "Power port toggled");
  return true;
}

export function setDewHeater(heater: "A" | "B", duty: number): void {
  const value = Math.max(0, Math.min(100, Math.round(duty)));
  if (heater === "A") state.dewHeaterA = value;
  else state.dewHeaterB = value;
  logger.info({ heater, duty: value }, "Dew heater set");
}
