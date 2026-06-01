import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Dimensions, TextInput,
} from "react-native";
import { Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import Svg, { Rect, Line, Path } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useGetLiveStackStatus,
  useStartLiveStack,
  useStopLiveStack,
  useGetCameraImageStats,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

const { width: W } = Dimensions.get("window");
const IMAGE_H = W * 0.7;
const HIST_W = W - 32;
const HIST_H = 60;
const IMAGE_PREVIEW_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/camera/image/preview`;

const FILTERS = ["Lum", "Ha", "OIII", "SII", "R", "G", "B"];

function MiniHistogram({ histogram }: { histogram: number[] }) {
  const bins = histogram.length;
  const maxVal = Math.max(...histogram);
  const barW = HIST_W / bins;

  const pathParts: string[] = [];
  histogram.forEach((v, i) => {
    const h = maxVal > 0 ? (v / maxVal) * HIST_H : 0;
    const x = i * barW;
    pathParts.push(`M${x.toFixed(1)},${HIST_H} L${x.toFixed(1)},${(HIST_H - h).toFixed(1)}`);
  });

  return (
    <Svg width={HIST_W} height={HIST_H}>
      <Rect x={0} y={0} width={HIST_W} height={HIST_H} fill="#080c14" rx={6} />
      <Path d={pathParts.join(" ")} stroke="#00C8FF" strokeWidth={barW * 0.8} fill="none" opacity={0.7} />
    </Svg>
  );
}

function FrameProgress({ frameCount, target }: { frameCount: number; target: number }) {
  const colors = useColors();
  const pct = target > 0 ? Math.min(1, frameCount / target) : 0;
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.progressLabelRow}>
        <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Frames</Text>
        <Text style={{ color: colors.foreground, fontSize: 12, fontWeight: "700" }}>
          {frameCount} / {target}
        </Text>
      </View>
      <View style={[styles.progressBg, { backgroundColor: colors.secondary }]}>
        <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${pct * 100}%` }]} />
      </View>
    </View>
  );
}

export default function LiveStackScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [exposure, setExposure] = useState("120");
  const [filter, setFilter] = useState("Lum");
  const [calibrate, setCalibrate] = useState(true);
  const [targetFrames, setTargetFrames] = useState("30");
  const [imageKey, setImageKey] = useState(0);

  const { data: status, refetch } = useGetLiveStackStatus({ query: { refetchInterval: 2000 } });
  const { data: stats } = useGetCameraImageStats({ query: { refetchInterval: 5000 } });
  const startStack = useStartLiveStack();
  const stopStack = useStopLiveStack();

  const isRunning = status?.state === "running";
  const isPaused = status?.state === "paused";

  const handleStart = useCallback(() => {
    startStack.mutate({ data: { exposure: parseFloat(exposure) || 120, filter, calibrate } });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, [exposure, filter, calibrate]);

  const handleStop = useCallback(() => {
    stopStack.mutate();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{
        title: "Live Stacking",
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.foreground,
        headerRight: () => (
          <TouchableOpacity style={{ paddingHorizontal: 8 }} onPress={() => setImageKey(k => k + 1)}>
            <Ionicons name="refresh" size={20} color={colors.primary} />
          </TouchableOpacity>
        ),
      }} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        {/* Stacked Image */}
        <View style={[styles.imagePanel, { backgroundColor: "#000" }]}>
          <Image
            key={imageKey}
            source={{ uri: `${IMAGE_PREVIEW_URL}?t=${imageKey}` }}
            style={styles.stackedImage}
            contentFit="contain"
            transition={500}
          />

          {/* Status Overlay */}
          {isRunning && (
            <View style={styles.statusOverlay}>
              <View style={[styles.statusPill, { backgroundColor: "rgba(0,200,255,0.15)", borderColor: colors.primary }]}>
                <View style={[styles.recDot, { backgroundColor: colors.primary }]} />
                <Text style={[styles.statusPillText, { color: colors.primary }]}>
                  STACKING · {status?.frameCount} frames
                </Text>
              </View>
            </View>
          )}

          {/* SNR improvement badge */}
          {status?.snrImprovement && status.snrImprovement > 1 && (
            <View style={[styles.snrBadge, { backgroundColor: "rgba(0,0,0,0.7)" }]}>
              <Text style={[styles.snrText, { color: colors.primary }]}>
                SNR ×{status.snrImprovement.toFixed(1)}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.content}>
          {/* Stats row */}
          {isRunning && status && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {[
                { label: "FRAMES", value: status.frameCount.toString(), color: colors.primary },
                { label: "REJECTED", value: status.rejectedFrames.toString(), color: colors.warning },
                { label: "TOTAL EXP", value: formatTime(status.totalExposure), color: colors.foreground },
                { label: "ALIGN RMS", value: status.alignmentRms ? `${status.alignmentRms}"` : "--", color: colors.foreground },
                { label: "SNR GAIN", value: status.snrImprovement ? `×${status.snrImprovement.toFixed(1)}` : "--", color: colors.success },
              ].map(item => (
                <View key={item.label} style={[styles.statBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
                  <Text style={[styles.statValue, { color: item.color }]}>{item.value}</Text>
                </View>
              ))}
            </ScrollView>
          )}

          {/* Histogram */}
          {stats && (
            <View style={[styles.histCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Live Histogram</Text>
              <MiniHistogram histogram={stats.histogram} />
              <View style={styles.histStats}>
                <Text style={[styles.histStat, { color: colors.mutedForeground }]}>Mean {stats.mean}</Text>
                <Text style={[styles.histStat, { color: colors.mutedForeground }]}>Median {stats.median}</Text>
                <Text style={[styles.histStat, { color: colors.mutedForeground }]}>σ {stats.stdDev}</Text>
              </View>
            </View>
          )}

          {/* Frame target progress */}
          {isRunning && (
            <View style={[styles.progressCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <FrameProgress frameCount={status?.frameCount ?? 0} target={parseInt(targetFrames) || 30} />
              {status?.lastFrameTime && (
                <Text style={[styles.lastFrame, { color: colors.mutedForeground }]}>
                  Last frame: {new Date(status.lastFrameTime).toLocaleTimeString()}
                </Text>
              )}
            </View>
          )}

          {/* Settings (shown when not running) */}
          {!isRunning && (
            <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Stack Settings</Text>

              <View style={styles.formRow}>
                <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>Filter</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {FILTERS.map(f => (
                    <TouchableOpacity
                      key={f}
                      style={[styles.pill, { backgroundColor: filter === f ? colors.primary : colors.secondary, borderColor: colors.border }]}
                      onPress={() => setFilter(f)}
                    >
                      <Text style={[styles.pillText, { color: filter === f ? "#000" : colors.foreground }]}>{f}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.formGrid}>
                <View style={styles.formField}>
                  <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>Exp (s)</Text>
                  <TextInput
                    style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
                    value={exposure}
                    onChangeText={setExposure}
                    keyboardType="numeric"
                    placeholderTextColor={colors.mutedForeground}
                  />
                </View>
                <View style={styles.formField}>
                  <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>Frames</Text>
                  <TextInput
                    style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
                    value={targetFrames}
                    onChangeText={setTargetFrames}
                    keyboardType="numeric"
                    placeholderTextColor={colors.mutedForeground}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.toggleRow, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                onPress={() => setCalibrate(c => !c)}
              >
                <View>
                  <Text style={[styles.toggleTitle, { color: colors.foreground }]}>Dark/Flat Calibration</Text>
                  <Text style={[styles.toggleSub, { color: colors.mutedForeground }]}>
                    Subtract calibration frames before stacking
                  </Text>
                </View>
                <View style={[styles.toggleBtn, { backgroundColor: calibrate ? colors.primary : colors.border }]}>
                  <View style={[styles.toggleKnob, { transform: [{ translateX: calibrate ? 18 : 2 }] }]} />
                </View>
              </TouchableOpacity>
            </View>
          )}

          {/* Start / Stop */}
          {isRunning ? (
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.destructive }]} onPress={handleStop}>
              <Ionicons name="stop-circle-outline" size={22} color="#fff" />
              <Text style={[styles.actionBtnText, { color: "#fff" }]}>Stop Stacking</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.primary }]} onPress={handleStart}>
              <Ionicons name="layers-outline" size={22} color="#000" />
              <Text style={styles.actionBtnText}>Start Live Stack</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  imagePanel: { width: "100%", height: IMAGE_H, position: "relative" },
  stackedImage: { width: "100%", height: "100%" },
  statusOverlay: {
    position: "absolute", top: 12, left: 12,
  },
  statusPill: {
    flexDirection: "row", alignItems: "center", gap: 6,
    borderRadius: 20, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 5,
  },
  recDot: { width: 8, height: 8, borderRadius: 4 },
  statusPillText: { fontSize: 12, fontWeight: "700" },
  snrBadge: {
    position: "absolute", bottom: 12, right: 12,
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5,
  },
  snrText: { fontSize: 13, fontWeight: "700" },
  content: { padding: 16, gap: 14 },
  statBadge: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1, marginRight: 8, alignItems: "center", minWidth: 70,
  },
  statLabel: { fontSize: 9, fontWeight: "700", letterSpacing: 0.5, marginBottom: 3 },
  statValue: { fontSize: 15, fontWeight: "700" },
  histCard: { borderRadius: 12, borderWidth: 1, padding: 14, gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: "700" },
  histStats: { flexDirection: "row", justifyContent: "space-around" },
  histStat: { fontSize: 12 },
  progressCard: { borderRadius: 12, borderWidth: 1, padding: 14, gap: 8 },
  progressLabelRow: { flexDirection: "row", justifyContent: "space-between" },
  progressBg: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
  lastFrame: { fontSize: 11, textAlign: "right" },
  settingsCard: { borderRadius: 12, borderWidth: 1, padding: 16, gap: 14 },
  formRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  formLabel: { fontSize: 12, fontWeight: "600" },
  formGrid: { flexDirection: "row", gap: 10 },
  formField: { flex: 1, gap: 4 },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, fontSize: 15, textAlign: "center" },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1, marginRight: 6 },
  pillText: { fontSize: 12, fontWeight: "600" },
  toggleRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    borderRadius: 10, borderWidth: 1, padding: 12, gap: 12,
  },
  toggleTitle: { fontSize: 14, fontWeight: "600", marginBottom: 2 },
  toggleSub: { fontSize: 11 },
  toggleBtn: { width: 44, height: 26, borderRadius: 13, position: "relative" },
  toggleKnob: {
    position: "absolute", top: 3, width: 20, height: 20,
    borderRadius: 10, backgroundColor: "#fff",
  },
  actionBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, padding: 16, borderRadius: 14,
  },
  actionBtnText: { fontSize: 16, fontWeight: "700", color: "#000" },
});
