import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  ActivityIndicator, Dimensions,
} from "react-native";
import { Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path, Circle, Line, Text as SvgText, Rect } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useGetFocusStatus,
  useGetFocusVCurve,
  useStartAutoFocus,
  useStopAutoFocus,
  useMoveFocuser,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

const { width: W } = Dimensions.get("window");
const GRAPH_W = W - 32;
const GRAPH_H = 180;
const PADDING = { top: 16, bottom: 32, left: 44, right: 16 };

function VCurveGraph({ points, optimalPosition }: {
  points: Array<{ position: number; fwhm: number; hfd: number }>;
  optimalPosition?: number;
}) {
  const colors = useColors();

  if (!points.length) {
    return (
      <View style={[styles.graphPlaceholder, { backgroundColor: colors.card }]}>
        <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>Run autofocus to see V-curve</Text>
      </View>
    );
  }

  const positions = points.map(p => p.position);
  const fwhms = points.map(p => p.fwhm);
  const minPos = Math.min(...positions);
  const maxPos = Math.max(...positions);
  const minFwhm = Math.min(...fwhms);
  const maxFwhm = Math.max(...fwhms);

  const gW = GRAPH_W - PADDING.left - PADDING.right;
  const gH = GRAPH_H - PADDING.top - PADDING.bottom;

  const toX = (pos: number) => PADDING.left + ((pos - minPos) / Math.max(1, maxPos - minPos)) * gW;
  const toY = (fwhm: number) => PADDING.top + (1 - (fwhm - minFwhm) / Math.max(0.01, maxFwhm - minFwhm)) * gH;

  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"}${toX(p.position).toFixed(1)},${toY(p.fwhm).toFixed(1)}`).join(" ");

  const optX = optimalPosition != null ? toX(optimalPosition) : null;

  // Y-axis labels
  const yLabels = [minFwhm, (minFwhm + maxFwhm) / 2, maxFwhm].map(v => +v.toFixed(1));

  return (
    <Svg width={GRAPH_W} height={GRAPH_H}>
      <Rect x={0} y={0} width={GRAPH_W} height={GRAPH_H} fill="#080c14" rx={8} />

      {/* Grid lines */}
      {yLabels.map((v, i) => {
        const y = toY(v);
        return (
          <React.Fragment key={i}>
            <Line x1={PADDING.left} y1={y} x2={GRAPH_W - PADDING.right} y2={y}
              stroke="#1e3a4a" strokeWidth={1} strokeDasharray="3,3" />
            <SvgText x={PADDING.left - 4} y={y + 4} fontSize={9} fill="#4a7a9b" textAnchor="end">{v}</SvgText>
          </React.Fragment>
        );
      })}

      {/* Axes */}
      <Line x1={PADDING.left} y1={PADDING.top} x2={PADDING.left} y2={GRAPH_H - PADDING.bottom}
        stroke="#2d5468" strokeWidth={1} />
      <Line x1={PADDING.left} y1={GRAPH_H - PADDING.bottom} x2={GRAPH_W - PADDING.right} y2={GRAPH_H - PADDING.bottom}
        stroke="#2d5468" strokeWidth={1} />

      {/* Axis labels */}
      <SvgText x={PADDING.left + 4} y={GRAPH_H - 4} fontSize={9} fill="#4a7a9b">Position</SvgText>
      <SvgText x={4} y={PADDING.top + 8} fontSize={9} fill="#4a7a9b">FWHM</SvgText>

      {/* Optimal position line */}
      {optX != null && (
        <Line x1={optX} y1={PADDING.top} x2={optX} y2={GRAPH_H - PADDING.bottom}
          stroke="#00C8FF" strokeWidth={1.5} strokeDasharray="4,3" />
      )}

      {/* V-curve path */}
      <Path d={pathD} stroke="#00C8FF" strokeWidth={2} fill="none" />

      {/* Data points */}
      {points.map((p, i) => (
        <Circle key={i} cx={toX(p.position)} cy={toY(p.fwhm)} r={3}
          fill={optimalPosition === p.position ? "#00C8FF" : "#1e6a8a"} stroke="#00C8FF" strokeWidth={1} />
      ))}
    </Svg>
  );
}

const JOG_STEPS = [50, 100, 200, 500, 1000];

export default function FocusModeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [stepSize, setStepSize] = useState(200);
  const [steps, setSteps] = useState(11);

  const { data: status, refetch } = useGetFocusStatus({ query: { refetchInterval: 1000 } });
  const { data: vcurve } = useGetFocusVCurve({ query: { refetchInterval: 2000 } });
  const startAF = useStartAutoFocus();
  const stopAF = useStopAutoFocus();
  const moveFocuser = useMoveFocuser();

  const handleStart = useCallback(() => {
    startAF.mutate({ data: { stepSize, steps } });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, [stepSize, steps]);

  const handleStop = useCallback(() => {
    stopAF.mutate();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const handleJog = useCallback((delta: number) => {
    if (!status) return;
    moveFocuser.mutate({ data: { position: status.currentPosition + delta } });
    Haptics.selectionAsync();
  }, [status]);

  const isRunning = status?.mode === "running";
  const isComplete = status?.mode === "complete";

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{
        title: "Focus Mode",
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.foreground,
      }} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>

        {/* Status Bar */}
        <View style={[styles.statusRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.statItem}>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>POSITION</Text>
            <Text style={[styles.statValue, { color: colors.foreground }]}>
              {status?.currentPosition?.toLocaleString() ?? "--"}
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>FWHM</Text>
            <Text style={[styles.statValue, { color: colors.primary }]}>
              {status?.fwhm?.toFixed(2) ?? "--"}"
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>HFD</Text>
            <Text style={[styles.statValue, { color: colors.foreground }]}>
              {status?.hfd?.toFixed(2) ?? "--"}
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>TEMP</Text>
            <Text style={[styles.statValue, { color: colors.foreground }]}>
              {status?.temperature?.toFixed(1) ?? "--"}°
            </Text>
          </View>
        </View>

        {/* Running progress */}
        {isRunning && (
          <View style={[styles.progressCard, { backgroundColor: colors.card, borderColor: colors.primary }]}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[styles.progressText, { color: colors.primary }]}>
              Step {status?.currentStep}/{status?.steps}  ·  pos {status?.currentPosition?.toLocaleString()}
            </Text>
          </View>
        )}

        {isComplete && (
          <View style={[styles.progressCard, { backgroundColor: "rgba(0,200,100,0.1)", borderColor: colors.success }]}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <Text style={[styles.progressText, { color: colors.success }]}>
              Focus complete  ·  optimal @ {status?.optimalPosition?.toLocaleString()}  ·  FWHM {status?.fwhm?.toFixed(2)}"
            </Text>
          </View>
        )}

        {/* V-Curve */}
        <View style={[styles.graphCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>V-Curve</Text>
          <VCurveGraph
            points={vcurve?.points ?? status?.curve ?? []}
            optimalPosition={vcurve?.optimalPosition ?? status?.optimalPosition}
          />
          {vcurve?.optimalPosition && (
            <Text style={[styles.optimalLabel, { color: colors.primary }]}>
              Optimal: {vcurve.optimalPosition.toLocaleString()}  ·  min FWHM: {vcurve.minFwhm?.toFixed(2)}"
            </Text>
          )}
        </View>

        {/* Manual Jog */}
        <View style={[styles.jogCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>Manual Jog</Text>
          <View style={styles.stepRow}>
            <Text style={[styles.stepLabel, { color: colors.mutedForeground }]}>Step</Text>
            {JOG_STEPS.map(s => (
              <TouchableOpacity
                key={s}
                style={[styles.stepPill, { backgroundColor: stepSize === s ? colors.primary : colors.secondary, borderColor: colors.border }]}
                onPress={() => setStepSize(s)}
              >
                <Text style={[styles.stepPillText, { color: stepSize === s ? "#000" : colors.foreground }]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.jogButtons}>
            <TouchableOpacity
              style={[styles.jogBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => handleJog(-stepSize)}
              disabled={isRunning}
            >
              <Ionicons name="remove-circle-outline" size={24} color={isRunning ? colors.mutedForeground : colors.primary} />
              <Text style={[styles.jogBtnText, { color: colors.foreground }]}>IN</Text>
            </TouchableOpacity>
            <View style={[styles.posDisplay, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Text style={[styles.posValue, { color: colors.foreground }]}>
                {status?.currentPosition?.toLocaleString() ?? "--"}
              </Text>
              <Text style={[styles.posLabel, { color: colors.mutedForeground }]}>steps</Text>
            </View>
            <TouchableOpacity
              style={[styles.jogBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => handleJog(+stepSize)}
              disabled={isRunning}
            >
              <Ionicons name="add-circle-outline" size={24} color={isRunning ? colors.mutedForeground : colors.primary} />
              <Text style={[styles.jogBtnText, { color: colors.foreground }]}>OUT</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* AutoFocus Settings */}
        <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>Auto-Focus Settings</Text>

          <View style={styles.settingRow}>
            <Text style={[styles.settingLabel, { color: colors.mutedForeground }]}>Step Size</Text>
            <View style={styles.pillRow}>
              {[100, 200, 500, 1000].map(s => (
                <TouchableOpacity
                  key={s}
                  style={[styles.settingPill, { backgroundColor: stepSize === s ? colors.primary : colors.secondary, borderColor: colors.border }]}
                  onPress={() => setStepSize(s)}
                >
                  <Text style={[styles.pillText, { color: stepSize === s ? "#000" : colors.foreground }]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.settingRow}>
            <Text style={[styles.settingLabel, { color: colors.mutedForeground }]}>Steps</Text>
            <View style={styles.pillRow}>
              {[7, 9, 11, 15].map(s => (
                <TouchableOpacity
                  key={s}
                  style={[styles.settingPill, { backgroundColor: steps === s ? colors.primary : colors.secondary, borderColor: colors.border }]}
                  onPress={() => setSteps(s)}
                >
                  <Text style={[styles.pillText, { color: steps === s ? "#000" : colors.foreground }]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Start / Stop */}
        {isRunning ? (
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.destructive }]} onPress={handleStop}>
            <Ionicons name="stop-circle-outline" size={22} color="#fff" />
            <Text style={[styles.actionBtnText, { color: "#fff" }]}>Stop Auto-Focus</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.primary }]} onPress={handleStart}>
            <Ionicons name="analytics-outline" size={22} color="#000" />
            <Text style={styles.actionBtnText}>Start Auto-Focus ({steps} steps × {stepSize})</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 16 },
  statusRow: {
    flexDirection: "row", borderRadius: 12, borderWidth: 1,
    padding: 16, justifyContent: "space-between",
  },
  statItem: { alignItems: "center", gap: 4 },
  statLabel: { fontSize: 9, fontWeight: "700", letterSpacing: 0.5 },
  statValue: { fontSize: 18, fontWeight: "700", fontVariant: ["tabular-nums"] },
  progressCard: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderRadius: 10, borderWidth: 1, padding: 12,
  },
  progressText: { fontSize: 13, fontWeight: "600", flex: 1 },
  graphCard: { borderRadius: 12, borderWidth: 1, padding: 16, gap: 12 },
  graphPlaceholder: {
    height: GRAPH_H, borderRadius: 8,
    alignItems: "center", justifyContent: "center",
  },
  optimalLabel: { fontSize: 12, fontWeight: "600", textAlign: "center" },
  jogCard: { borderRadius: 12, borderWidth: 1, padding: 16, gap: 14 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepLabel: { fontSize: 12, fontWeight: "600", marginRight: 4 },
  stepPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1 },
  stepPillText: { fontSize: 12, fontWeight: "600" },
  jogButtons: { flexDirection: "row", alignItems: "center", gap: 12 },
  jogBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, padding: 14, borderRadius: 12, borderWidth: 1,
  },
  jogBtnText: { fontSize: 14, fontWeight: "700" },
  posDisplay: {
    flex: 1.2, alignItems: "center", justifyContent: "center",
    padding: 14, borderRadius: 12, borderWidth: 1,
  },
  posValue: { fontSize: 20, fontWeight: "800", fontVariant: ["tabular-nums"] },
  posLabel: { fontSize: 10, fontWeight: "600" },
  settingsCard: { borderRadius: 12, borderWidth: 1, padding: 16, gap: 14 },
  settingRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  settingLabel: { fontSize: 12, fontWeight: "600", width: 70 },
  pillRow: { flex: 1, flexDirection: "row", gap: 6 },
  settingPill: { flex: 1, paddingVertical: 6, borderRadius: 10, borderWidth: 1, alignItems: "center" },
  pillText: { fontSize: 12, fontWeight: "600" },
  cardTitle: { fontSize: 16, fontWeight: "700", marginBottom: 4 },
  actionBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, padding: 16, borderRadius: 14,
  },
  actionBtnText: { fontSize: 16, fontWeight: "700", color: "#000" },
});
