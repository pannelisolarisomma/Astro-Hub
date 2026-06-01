import React, { useState, useRef, useCallback } from "react";
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity,
  ActivityIndicator, PanResponder, Dimensions,
} from "react-native";
import { useColors } from "@/hooks/useColors";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle, Line, Polygon, Rect } from "react-native-svg";
import * as Haptics from "expo-haptics";
import {
  useListDevices,
  useGetCameraStatus,
  useGetMountStatus,
  useGetFocuserStatus,
  useGetFilterWheelStatus,
  useGetPowerStatus,
  useGetMeridianFlipStatus,
  useJogMount,
  useTogglePowerPort,
  useSetDewHeater,
} from "@workspace/api-client-react";

type JogRate = "guide" | "center" | "move" | "slew";
const JOG_RATES: { id: JogRate; label: string; arcsec: number }[] = [
  { id: "guide", label: "Guide", arcsec: 15 },
  { id: "center", label: "Center", arcsec: 120 },
  { id: "move", label: "Move", arcsec: 600 },
  { id: "slew", label: "Slew", arcsec: 3600 },
];

const DPAD_SIZE = 140;
const CENTER = DPAD_SIZE / 2;

function VirtualJoystick({ onJog, disabled }: {
  onJog: (dir: "N" | "S" | "E" | "W" | "stop") => void;
  disabled?: boolean;
}) {
  const colors = useColors();
  const [active, setActive] = useState<string | null>(null);

  const handleJog = useCallback((dir: "N" | "S" | "E" | "W") => {
    if (disabled) return;
    setActive(dir);
    onJog(dir);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [disabled, onJog]);

  const handleRelease = useCallback(() => {
    setActive(null);
    onJog("stop");
  }, [onJog]);

  const btnColor = (dir: string) =>
    active === dir ? colors.primary : disabled ? colors.border : colors.card;

  const btnSize = 44;
  const offset = 8;

  return (
    <View style={{ width: DPAD_SIZE, height: DPAD_SIZE, position: "relative" }}>
      {/* Background circle */}
      <Svg width={DPAD_SIZE} height={DPAD_SIZE} style={StyleSheet.absoluteFill}>
        <Circle cx={CENTER} cy={CENTER} r={CENTER - 4} fill="#0d1829" stroke={colors.border} strokeWidth={1} />
        <Circle cx={CENTER} cy={CENTER} r={16} fill={colors.secondary} />
        <Line x1={CENTER} y1={20} x2={CENTER} y2={DPAD_SIZE - 20} stroke={colors.border} strokeWidth={1} opacity={0.5} />
        <Line x1={20} y1={CENTER} x2={DPAD_SIZE - 20} y2={CENTER} stroke={colors.border} strokeWidth={1} opacity={0.5} />
      </Svg>

      {/* N */}
      <TouchableOpacity
        style={[styles.dpadBtn, { top: offset, left: CENTER - btnSize / 2, backgroundColor: btnColor("N") }]}
        onPressIn={() => handleJog("N")} onPressOut={handleRelease}
        disabled={disabled}
      >
        <Ionicons name="chevron-up" size={20} color={active === "N" ? "#000" : colors.foreground} />
      </TouchableOpacity>

      {/* S */}
      <TouchableOpacity
        style={[styles.dpadBtn, { bottom: offset, left: CENTER - btnSize / 2, backgroundColor: btnColor("S") }]}
        onPressIn={() => handleJog("S")} onPressOut={handleRelease}
        disabled={disabled}
      >
        <Ionicons name="chevron-down" size={20} color={active === "S" ? "#000" : colors.foreground} />
      </TouchableOpacity>

      {/* W */}
      <TouchableOpacity
        style={[styles.dpadBtn, { left: offset, top: CENTER - btnSize / 2, backgroundColor: btnColor("W") }]}
        onPressIn={() => handleJog("W")} onPressOut={handleRelease}
        disabled={disabled}
      >
        <Ionicons name="chevron-back" size={20} color={active === "W" ? "#000" : colors.foreground} />
      </TouchableOpacity>

      {/* E */}
      <TouchableOpacity
        style={[styles.dpadBtn, { right: offset, top: CENTER - btnSize / 2, backgroundColor: btnColor("E") }]}
        onPressIn={() => handleJog("E")} onPressOut={handleRelease}
        disabled={disabled}
      >
        <Ionicons name="chevron-forward" size={20} color={active === "E" ? "#000" : colors.foreground} />
      </TouchableOpacity>
    </View>
  );
}

function PowerPortRow({ port, onToggle }: {
  port: { id: string; name: string; enabled: boolean; current: number; voltage: number; watts: number };
  onToggle: (id: string, enabled: boolean) => void;
}) {
  const colors = useColors();
  return (
    <View style={[styles.portRow, { borderColor: colors.border }]}>
      <View style={styles.portInfo}>
        <Text style={[styles.portName, { color: colors.foreground }]}>{port.name}</Text>
        {port.enabled && (
          <Text style={[styles.portStats, { color: colors.mutedForeground }]}>
            {port.current.toFixed(1)}A · {port.voltage.toFixed(1)}V · {port.watts.toFixed(0)}W
          </Text>
        )}
      </View>
      <TouchableOpacity
        style={[styles.portToggle, { backgroundColor: port.enabled ? colors.primary : colors.secondary, borderColor: colors.border }]}
        onPress={() => {
          onToggle(port.id, !port.enabled);
          Haptics.selectionAsync();
        }}
      >
        <Text style={[styles.portToggleText, { color: port.enabled ? "#000" : colors.mutedForeground }]}>
          {port.enabled ? "ON" : "OFF"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function DewSlider({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) {
  const colors = useColors();
  const [local, setLocal] = useState(value);
  const sliderWidth = Dimensions.get("window").width - 200;

  const panRef = useRef(value);
  panRef.current = local;

  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: (_, gs) => {
      const newVal = Math.max(0, Math.min(100, panRef.current + gs.dx / sliderWidth * 100));
      setLocal(Math.round(newVal));
    },
    onPanResponderRelease: () => {
      onCommit(Math.round(panRef.current));
    },
  });

  return (
    <View style={styles.dewRow}>
      <Text style={[styles.dewLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <View style={[styles.dewTrack, { backgroundColor: colors.secondary, width: sliderWidth }]}>
        <View style={[styles.dewFill, { backgroundColor: colors.primary, width: `${local}%` }]} />
        <View style={[styles.dewHandle, { left: `${local}%` }]} {...pan.panHandlers} />
      </View>
      <Text style={[styles.dewValue, { color: colors.foreground }]}>{local}%</Text>
    </View>
  );
}

export default function EquipmentScreen() {
  const colors = useColors();
  const [jogRate, setJogRate] = useState<JogRate>("center");

  const { data: devices, isLoading: devicesLoading } = useListDevices({ query: { refetchInterval: 5000 } });
  const { data: camera } = useGetCameraStatus({ query: { refetchInterval: 3000 } });
  const { data: mount } = useGetMountStatus({ query: { refetchInterval: 2000 } });
  const { data: focuser } = useGetFocuserStatus({ query: { refetchInterval: 3000 } });
  const { data: filterWheel } = useGetFilterWheelStatus({ query: { refetchInterval: 5000 } });
  const { data: power } = useGetPowerStatus({ query: { refetchInterval: 3000 } });
  const { data: meridianFlip } = useGetMeridianFlipStatus({ query: { refetchInterval: 10000 } });

  const jogMount = useJogMount();
  const togglePort = useTogglePowerPort();
  const setDewHeater = useSetDewHeater();

  const handleJog = useCallback((dir: "N" | "S" | "E" | "W" | "stop") => {
    const rateInfo = JOG_RATES.find(r => r.id === jogRate);
    jogMount.mutate({ data: { direction: dir, rate: rateInfo?.arcsec } });
  }, [jogRate]);

  const handleTogglePort = useCallback((portId: string, enabled: boolean) => {
    togglePort.mutate({ portId, data: { enabled } });
  }, []);

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Equipment</Text>
      </View>

      <View style={styles.content}>

        {/* Mount + Joystick */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="telescope-outline" size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>Mount</Text>
            {mount?.connected && (
              <View style={[styles.connBadge, { backgroundColor: "rgba(0,200,100,0.15)", borderColor: colors.success }]}>
                <Text style={[styles.connBadgeText, { color: colors.success }]}>
                  {mount.parked ? "Parked" : mount.tracking ? "Tracking" : "Idle"}
                </Text>
              </View>
            )}
          </View>

          {mount?.connected ? (
            <>
              <View style={styles.mountCoords}>
                <View style={styles.coordItem}>
                  <Text style={[styles.coordLabel, { color: colors.mutedForeground }]}>RA</Text>
                  <Text style={[styles.coordValue, { color: colors.foreground }]}>
                    {mount.ra != null ? `${Math.floor(mount.ra)}h ${((mount.ra % 1) * 60).toFixed(1)}m` : "--"}
                  </Text>
                </View>
                <View style={styles.coordItem}>
                  <Text style={[styles.coordLabel, { color: colors.mutedForeground }]}>DEC</Text>
                  <Text style={[styles.coordValue, { color: colors.foreground }]}>
                    {mount.dec != null ? `${mount.dec > 0 ? "+" : ""}${mount.dec.toFixed(3)}°` : "--"}
                  </Text>
                </View>
                <View style={styles.coordItem}>
                  <Text style={[styles.coordLabel, { color: colors.mutedForeground }]}>MODE</Text>
                  <Text style={[styles.coordValue, { color: colors.foreground }]}>
                    {mount.trackingMode ?? "Sidereal"}
                  </Text>
                </View>
              </View>

              {/* Virtual Joystick */}
              <View style={styles.joystickArea}>
                <VirtualJoystick onJog={handleJog} />
                <View style={styles.rateArea}>
                  <Text style={[styles.rateTitle, { color: colors.mutedForeground }]}>Rate</Text>
                  {JOG_RATES.map(r => (
                    <TouchableOpacity
                      key={r.id}
                      style={[styles.rateBtn, {
                        backgroundColor: jogRate === r.id ? colors.primary : colors.secondary,
                        borderColor: colors.border,
                      }]}
                      onPress={() => { setJogRate(r.id); Haptics.selectionAsync(); }}
                    >
                      <Text style={[styles.rateBtnText, { color: jogRate === r.id ? "#000" : colors.foreground }]}>
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Meridian flip status */}
              {meridianFlip && (
                <View style={[styles.mfCard, {
                  backgroundColor: meridianFlip.isPastMeridian ? "rgba(255,100,0,0.1)" : colors.secondary,
                  borderColor: meridianFlip.isPastMeridian ? colors.warning : colors.border,
                }]}>
                  <Ionicons
                    name="sync-circle-outline"
                    size={16}
                    color={meridianFlip.isPastMeridian ? colors.warning : colors.mutedForeground}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.mfTitle, { color: colors.foreground }]}>Meridian Flip</Text>
                    <Text style={[styles.mfSub, { color: colors.mutedForeground }]}>
                      {meridianFlip.isFlipping ? "Flipping now…" :
                        meridianFlip.isPastMeridian ? "Past meridian — flip recommended" :
                        `In ${Math.round(meridianFlip.minutesToFlip ?? 45)} min`}
                    </Text>
                  </View>
                  {meridianFlip.enabled && !meridianFlip.isFlipping && (
                    <View style={[styles.mfAuto, { backgroundColor: colors.primary }]}>
                      <Text style={{ color: "#000", fontSize: 10, fontWeight: "700" }}>AUTO</Text>
                    </View>
                  )}
                </View>
              )}

              {/* Park / Track */}
              <View style={styles.mountBtnRow}>
                <TouchableOpacity style={[styles.mountBtn, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                  <Ionicons name="home-outline" size={16} color={colors.foreground} />
                  <Text style={[styles.mountBtnText, { color: colors.foreground }]}>Park</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.mountBtn, {
                  backgroundColor: mount.tracking ? "rgba(255,60,60,0.1)" : colors.primary,
                  borderColor: mount.tracking ? colors.destructive : colors.primary,
                }]}>
                  <Ionicons name={mount.tracking ? "pause-circle-outline" : "play-circle-outline"} size={16}
                    color={mount.tracking ? colors.destructive : "#000"} />
                  <Text style={[styles.mountBtnText, { color: mount.tracking ? colors.destructive : "#000" }]}>
                    {mount.tracking ? "Stop Track" : "Track"}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>Mount not connected</Text>
          )}
        </View>

        {/* Camera */}
        {camera?.connected && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="camera-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Camera</Text>
              {camera.coolerEnabled && (
                <View style={[styles.connBadge, { backgroundColor: "rgba(0,128,255,0.15)", borderColor: colors.primary }]}>
                  <Text style={[styles.connBadgeText, { color: colors.primary }]}>
                    Cooler {camera.coolerPower}%
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.dataGrid}>
              <View style={styles.dataItem}>
                <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>Temp</Text>
                <Text style={[styles.dataValue, { color: colors.primary }]}>{camera.temperature?.toFixed(1)}°C</Text>
              </View>
              <View style={styles.dataItem}>
                <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>Gain</Text>
                <Text style={[styles.dataValue, { color: colors.foreground }]}>{camera.gain ?? "--"}</Text>
              </View>
              <View style={styles.dataItem}>
                <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>Offset</Text>
                <Text style={[styles.dataValue, { color: colors.foreground }]}>{"--"}</Text>
              </View>
              <View style={styles.dataItem}>
                <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>Binning</Text>
                <Text style={[styles.dataValue, { color: colors.foreground }]}>1×1</Text>
              </View>
            </View>
          </View>
        )}

        {/* Focuser */}
        {focuser?.connected && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="options-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Focuser (EAF)</Text>
            </View>
            <View style={styles.dataGrid}>
              <View style={styles.dataItem}>
                <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>Position</Text>
                <Text style={[styles.dataValue, { color: colors.foreground }]}>{focuser.position?.toLocaleString()}</Text>
              </View>
              <View style={styles.dataItem}>
                <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>Status</Text>
                <Text style={[styles.dataValue, { color: focuser.moving ? colors.primary : colors.foreground }]}>
                  {focuser.moving ? "Moving" : "Idle"}
                </Text>
              </View>
              {focuser.temperature != null && (
                <View style={styles.dataItem}>
                  <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>Temp</Text>
                  <Text style={[styles.dataValue, { color: colors.foreground }]}>{focuser.temperature.toFixed(1)}°C</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Filter Wheel */}
        {filterWheel?.connected && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="aperture-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Filter Wheel (EFW)</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
              {filterWheel.filters?.map(f => (
                <TouchableOpacity
                  key={f.position}
                  style={[styles.filterChip, {
                    backgroundColor: f.position === filterWheel.currentPosition ? colors.primary : colors.secondary,
                    borderColor: f.position === filterWheel.currentPosition ? colors.primary : colors.border,
                  }]}
                >
                  <Text style={[styles.filterChipText, {
                    color: f.position === filterWheel.currentPosition ? "#000" : colors.foreground,
                  }]}>{f.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Power Box */}
        {power && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="flash-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Power Box</Text>
              <View style={styles.powerSummary}>
                <Text style={[styles.powerTotal, { color: colors.foreground }]}>
                  {power.totalCurrent.toFixed(1)}A · {power.inputVoltage.toFixed(1)}V
                </Text>
              </View>
            </View>

            <View style={styles.envRow}>
              <View style={styles.envItem}>
                <Ionicons name="thermometer-outline" size={14} color={colors.mutedForeground} />
                <Text style={[styles.envValue, { color: colors.foreground }]}>{power.temperature?.toFixed(1) ?? "--"}°C</Text>
              </View>
              <View style={styles.envItem}>
                <Ionicons name="water-outline" size={14} color={colors.mutedForeground} />
                <Text style={[styles.envValue, { color: colors.foreground }]}>{power.humidity}%</Text>
              </View>
            </View>

            {/* Ports */}
            <View style={[styles.portsContainer, { borderColor: colors.border }]}>
              {power.ports.map(port => (
                <PowerPortRow key={port.id} port={port} onToggle={handleTogglePort} />
              ))}
            </View>

            {/* Dew Heaters */}
            <View style={styles.dewSection}>
              <Text style={[styles.dewTitle, { color: colors.mutedForeground }]}>DEW HEATERS</Text>
              <DewSlider
                label="A"
                value={power.dewHeaterA}
                onCommit={v => setDewHeater.mutate({ data: { heater: "A", duty: v } })}
              />
              <DewSlider
                label="B"
                value={power.dewHeaterB}
                onCommit={v => setDewHeater.mutate({ data: { heater: "B", duty: v } })}
              />
            </View>
          </View>
        )}

        {/* Devices list */}
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>INDI DEVICES</Text>
        {devicesLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : devices?.length ? (
          devices.map((dev, i) => (
            <View key={i} style={[styles.deviceItem, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.deviceIcon}>
                <Ionicons name={getDeviceIcon(dev.type) as any} size={22} color={dev.connected ? colors.primary : colors.mutedForeground} />
              </View>
              <View style={styles.deviceInfo}>
                <Text style={[styles.deviceName, { color: colors.foreground }]}>{dev.name}</Text>
                <Text style={[styles.deviceType, { color: colors.mutedForeground }]}>{dev.type}</Text>
              </View>
              <View style={[styles.statusDot, { backgroundColor: dev.connected ? colors.success : colors.destructive }]} />
            </View>
          ))
        ) : (
          <Text style={{ color: colors.mutedForeground }}>No INDI devices found</Text>
        )}
      </View>
    </ScrollView>
  );
}

function getDeviceIcon(type: string): string {
  switch (type?.toLowerCase()) {
    case "camera": return "camera-outline";
    case "mount": return "telescope-outline";
    case "focuser": return "options-outline";
    case "filterwheel": return "aperture-outline";
    case "guider": return "locate-outline";
    default: return "hardware-chip-outline";
  }
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: 20, paddingBottom: 10 },
  title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  content: { padding: 16, gap: 16, paddingBottom: 100 },
  card: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 12 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  cardTitle: { fontSize: 17, fontWeight: "700", flex: 1 },
  connBadge: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 },
  connBadgeText: { fontSize: 11, fontWeight: "700" },
  mountCoords: { flexDirection: "row", justifyContent: "space-between" },
  coordItem: { alignItems: "center" },
  coordLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 0.5, marginBottom: 4 },
  coordValue: { fontSize: 15, fontWeight: "700" },
  joystickArea: { flexDirection: "row", alignItems: "center", gap: 20 },
  rateArea: { flex: 1, gap: 6 },
  rateTitle: { fontSize: 10, fontWeight: "700", letterSpacing: 0.5, marginBottom: 2 },
  rateBtn: { paddingVertical: 8, borderRadius: 8, borderWidth: 1, alignItems: "center" },
  rateBtnText: { fontSize: 12, fontWeight: "600" },
  dpadBtn: {
    position: "absolute", width: 44, height: 44,
    borderRadius: 10, alignItems: "center", justifyContent: "center",
  },
  mfCard: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderRadius: 10, borderWidth: 1, padding: 10,
  },
  mfTitle: { fontSize: 13, fontWeight: "600" },
  mfSub: { fontSize: 11, marginTop: 2 },
  mfAuto: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  mountBtnRow: { flexDirection: "row", gap: 10 },
  mountBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, padding: 10, borderRadius: 10, borderWidth: 1,
  },
  mountBtnText: { fontSize: 13, fontWeight: "600" },
  dataGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  dataItem: { minWidth: 70, gap: 2 },
  dataLabel: { fontSize: 10, fontWeight: "600", letterSpacing: 0.3 },
  dataValue: { fontSize: 16, fontWeight: "700" },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 14, borderWidth: 1, marginRight: 8 },
  filterChipText: { fontSize: 13, fontWeight: "600" },
  powerSummary: { alignItems: "flex-end" },
  powerTotal: { fontSize: 13, fontWeight: "600" },
  envRow: { flexDirection: "row", gap: 16 },
  envItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  envValue: { fontSize: 13, fontWeight: "600" },
  portsContainer: { borderTopWidth: 1, borderBottomWidth: 1 },
  portRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  portInfo: { flex: 1, gap: 2 },
  portName: { fontSize: 14, fontWeight: "600" },
  portStats: { fontSize: 11 },
  portToggle: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  portToggleText: { fontSize: 12, fontWeight: "700" },
  dewSection: { gap: 10 },
  dewTitle: { fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  dewRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  dewLabel: { fontSize: 13, fontWeight: "600", width: 16 },
  dewTrack: { height: 8, borderRadius: 4, position: "relative", flex: 0 },
  dewFill: { height: 8, borderRadius: 4, position: "absolute", left: 0 },
  dewHandle: { position: "absolute", top: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: "#00C8FF", marginLeft: -10 },
  dewValue: { fontSize: 12, fontWeight: "600", width: 36, textAlign: "right" },
  sectionTitle: { fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  deviceItem: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, padding: 14, gap: 14 },
  deviceIcon: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: "rgba(0,200,255,0.08)", alignItems: "center", justifyContent: "center",
  },
  deviceInfo: { flex: 1 },
  deviceName: { fontSize: 15, fontWeight: "600", marginBottom: 2 },
  deviceType: { fontSize: 12, textTransform: "capitalize" },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
});
