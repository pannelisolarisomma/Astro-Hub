import React, { useCallback } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Dimensions,
} from "react-native";
import { Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle, Line, Path, Text as SvgText, Defs, Marker, Polygon, Rect, G } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useGetPolarAlignStatus,
  useStartPolarAlign,
  useAdvancePolarAlign,
  useCompletePolarAlign,
  useStopPolarAlign,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

const { width: W } = Dimensions.get("window");
const ERR_RADIUS = (W - 64) / 2;

function ErrorArrowDiagram({ altError, azError, altDir, azDir }: {
  altError?: number;
  azError?: number;
  altDir?: string;
  azDir?: string;
}) {
  const colors = useColors();
  const cx = ERR_RADIUS;
  const cy = ERR_RADIUS;
  const maxErr = 60; // arcseconds
  const scale = (ERR_RADIUS - 20) / maxErr;

  const altPx = Math.min((altError ?? 0) * scale, ERR_RADIUS - 24);
  const azPx = Math.min((azError ?? 0) * scale, ERR_RADIUS - 24);

  const altYEnd = altDir === "up" ? cy - altPx : cy + altPx;
  const azXEnd = azDir === "right" ? cx + azPx : cx - azPx;

  const hasError = (altError ?? 0) > 0 || (azError ?? 0) > 0;

  // Concentric reference circles at 10, 30, 60 arcsec
  const refCircles = [10, 30, 60].map(r => ({ r: r * scale, label: r }));

  return (
    <Svg width={ERR_RADIUS * 2} height={ERR_RADIUS * 2}>
      <Rect x={0} y={0} width={ERR_RADIUS * 2} height={ERR_RADIUS * 2} fill="#080c14" rx={ERR_RADIUS} />

      {/* Reference circles */}
      {refCircles.map(({ r, label }) => (
        <React.Fragment key={label}>
          <Circle cx={cx} cy={cy} r={r} stroke="#1e3a4a" strokeWidth={1} fill="none" />
          <SvgText x={cx + r + 3} y={cy - 2} fontSize={8} fill="#2d5468">{label}"</SvgText>
        </React.Fragment>
      ))}

      {/* Cross-hair */}
      <Line x1={cx} y1={20} x2={cx} y2={ERR_RADIUS * 2 - 20} stroke="#1e3a4a" strokeWidth={1} />
      <Line x1={20} y1={cy} x2={ERR_RADIUS * 2 - 20} y2={cy} stroke="#1e3a4a" strokeWidth={1} />

      {/* Axis labels */}
      <SvgText x={cx + 4} y={24} fontSize={9} fill="#4a7a9b">ALT</SvgText>
      <SvgText x={ERR_RADIUS * 2 - 20} y={cy + 12} fontSize={9} fill="#4a7a9b">AZ</SvgText>

      {hasError && (
        <>
          {/* ALT arrow */}
          {altPx > 0 && (
            <>
              <Line x1={cx} y1={cy} x2={cx} y2={altYEnd}
                stroke="#ff9900" strokeWidth={3} strokeLinecap="round" />
              <Polygon
                points={`${cx},${altYEnd + (altDir === "up" ? -10 : 10)} ${cx - 6},${altYEnd + (altDir === "up" ? 0 : 0)} ${cx + 6},${altYEnd + (altDir === "up" ? 0 : 0)}`}
                fill="#ff9900"
              />
            </>
          )}
          {/* AZ arrow */}
          {azPx > 0 && (
            <>
              <Line x1={cx} y1={cy} x2={azXEnd} y2={cy}
                stroke="#00C8FF" strokeWidth={3} strokeLinecap="round" />
              <Polygon
                points={`${azXEnd + (azDir === "right" ? 10 : -10)},${cy} ${azXEnd},${cy - 6} ${azXEnd},${cy + 6}`}
                fill="#00C8FF"
              />
            </>
          )}
          {/* Combined error dot */}
          <Circle cx={azXEnd} cy={altYEnd} r={5} fill="#ff3366" opacity={0.8} />
        </>
      )}

      {/* Center dot */}
      <Circle cx={cx} cy={cy} r={4} fill="#ffffff" />
    </Svg>
  );
}

function StepIndicator({ totalSteps, currentStep }: { totalSteps: number; currentStep: number }) {
  const colors = useColors();
  return (
    <View style={styles.stepIndicator}>
      {Array.from({ length: totalSteps }, (_, i) => (
        <View
          key={i}
          style={[
            styles.stepDot,
            {
              backgroundColor: i < currentStep ? colors.primary :
                i === currentStep ? colors.warning :
                colors.border,
            }
          ]}
        />
      ))}
    </View>
  );
}

export default function PolarAlignScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const { data: status, refetch } = useGetPolarAlignStatus({ query: { refetchInterval: 800 } });
  const start = useStartPolarAlign();
  const advance = useAdvancePolarAlign();
  const complete = useCompletePolarAlign();
  const stop = useStopPolarAlign();

  const isIdle = !status || status.state === "idle";
  const isAdjusting = status?.state === "adjusting";
  const isDone = status?.state === "complete";
  const isRunning = !isIdle && !isDone;
  const canAdvance = status?.state === "idle" && status.step > 0 && status.step < status.totalSteps;

  const handleStart = useCallback(() => {
    start.mutate();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const handleAdvance = useCallback(() => {
    advance.mutate();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const handleComplete = useCallback(() => {
    complete.mutate();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  const handleStop = useCallback(() => {
    stop.mutate();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const totalError = status?.totalError;
  const errorColor = totalError == null ? colors.mutedForeground :
    totalError < 5 ? colors.success :
    totalError < 20 ? colors.warning :
    colors.destructive;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{
        title: "Polar Alignment",
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.foreground,
      }} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>

        {/* Step progress */}
        {status && (
          <View style={[styles.stepCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.stepHeader}>
              <Text style={[styles.stepTitle, { color: colors.foreground }]}>
                {isDone ? "Alignment Complete!" : `Step ${status.step} of ${status.totalSteps}`}
              </Text>
              <Text style={[styles.stepState, {
                color: status.state === "complete" ? colors.success :
                  ["slewing", "capturing", "solving"].includes(status.state) ? colors.primary :
                  status.state === "adjusting" ? colors.warning : colors.mutedForeground
              }]}>
                {status.state.toUpperCase()}
              </Text>
            </View>
            <StepIndicator totalSteps={status.totalSteps} currentStep={status.step} />
            {/* Progress bar */}
            <View style={[styles.progressBg, { backgroundColor: colors.secondary }]}>
              <View style={[styles.progressFill, {
                backgroundColor: isDone ? colors.success : colors.primary,
                width: `${status.progress}%`,
              }]} />
            </View>
            <Text style={[styles.statusMsg, { color: colors.foreground }]}>{status.message}</Text>
          </View>
        )}

        {/* Error arrows diagram */}
        {isAdjusting && (
          <View style={[styles.diagramCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>Adjustment Vectors</Text>

            <View style={styles.diagramRow}>
              <ErrorArrowDiagram
                altError={status?.altError}
                azError={status?.azError}
                altDir={status?.altDirection}
                azDir={status?.azDirection}
              />

              <View style={styles.errorsPanel}>
                <View style={styles.errorRow}>
                  <View style={[styles.errDot, { backgroundColor: "#ff9900" }]} />
                  <Text style={[styles.errLabel, { color: colors.mutedForeground }]}>ALT</Text>
                  <Text style={[styles.errValue, { color: "#ff9900" }]}>
                    {status?.altError?.toFixed(1)}" {status?.altDirection?.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.errorRow}>
                  <View style={[styles.errDot, { backgroundColor: "#00C8FF" }]} />
                  <Text style={[styles.errLabel, { color: colors.mutedForeground }]}>AZ</Text>
                  <Text style={[styles.errValue, { color: "#00C8FF" }]}>
                    {status?.azError?.toFixed(1)}" {status?.azDirection?.toUpperCase()}
                  </Text>
                </View>
                <View style={[styles.totalErrBox, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                  <Text style={[styles.errLabel, { color: colors.mutedForeground }]}>TOTAL</Text>
                  <Text style={[styles.totalErrValue, { color: errorColor }]}>
                    {totalError?.toFixed(1)}"
                  </Text>
                  <Text style={[styles.errRating, { color: errorColor }]}>
                    {!totalError ? "" : totalError < 5 ? "Excellent" : totalError < 20 ? "Good" : "Needs Work"}
                  </Text>
                </View>
              </View>
            </View>

            <View style={[styles.adjustHint, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
              <Text style={[styles.hintText, { color: colors.foreground }]}>
                Use the alt/az bolts on your mount to centre the star. Orange = altitude (up/down), Cyan = azimuth (left/right)
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.success }]}
              onPress={handleComplete}
            >
              <Ionicons name="checkmark-circle-outline" size={20} color="#000" />
              <Text style={styles.actionBtnText}>Mark as Aligned</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* How it works */}
        {isIdle && status?.step === 0 && (
          <View style={[styles.howCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>Three-Point PA</Text>
            {[
              { n: 1, text: "Slew to polar region and plate-solve initial position" },
              { n: 2, text: "Rotate RA axis 60° and plate-solve second position" },
              { n: 3, text: "Calculate alt/az errors and show correction vectors" },
            ].map(step => (
              <View key={step.n} style={styles.howStep}>
                <View style={[styles.howNum, { backgroundColor: colors.primary }]}>
                  <Text style={styles.howNumText}>{step.n}</Text>
                </View>
                <Text style={[styles.howText, { color: colors.foreground }]}>{step.text}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Action buttons */}
        <View style={styles.btnGroup}>
          {isIdle && status?.step === 0 && (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primary }]}
              onPress={handleStart}
            >
              <Ionicons name="navigate-circle-outline" size={22} color="#000" />
              <Text style={styles.actionBtnText}>Start Polar Alignment</Text>
            </TouchableOpacity>
          )}

          {canAdvance && (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primary }]}
              onPress={handleAdvance}
            >
              <Ionicons name="arrow-forward-circle-outline" size={22} color="#000" />
              <Text style={styles.actionBtnText}>Next Step →</Text>
            </TouchableOpacity>
          )}

          {isRunning && !isAdjusting && (
            <View style={[styles.waitCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.waitRow}>
                <Ionicons name="sync-outline" size={18} color={colors.primary} />
                <Text style={[styles.waitText, { color: colors.primary }]}>Working…</Text>
              </View>
            </View>
          )}

          {isDone && (
            <View style={[styles.successCard, { backgroundColor: "rgba(0,200,100,0.1)", borderColor: colors.success }]}>
              <Ionicons name="checkmark-circle" size={32} color={colors.success} />
              <Text style={[styles.successText, { color: colors.success }]}>Polar Alignment Complete!</Text>
              <TouchableOpacity
                style={[styles.smallBtn, { borderColor: colors.border }]}
                onPress={handleStart}
              >
                <Text style={[styles.smallBtnText, { color: colors.foreground }]}>Run Again</Text>
              </TouchableOpacity>
            </View>
          )}

          {!isIdle && (
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: colors.border }]}
              onPress={handleStop}
            >
              <Text style={[styles.cancelBtnText, { color: colors.mutedForeground }]}>Cancel</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 16 },
  stepCard: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 12 },
  stepHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  stepTitle: { fontSize: 17, fontWeight: "700" },
  stepState: { fontSize: 11, fontWeight: "700", letterSpacing: 0.5 },
  stepIndicator: { flexDirection: "row", gap: 8, paddingVertical: 4 },
  stepDot: { flex: 1, height: 4, borderRadius: 2 },
  progressBg: { height: 4, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 4, borderRadius: 2 },
  statusMsg: { fontSize: 14, fontWeight: "500" },
  diagramCard: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 16 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  diagramRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  errorsPanel: { flex: 1, gap: 12 },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  errDot: { width: 10, height: 10, borderRadius: 5 },
  errLabel: { fontSize: 11, fontWeight: "700", width: 30 },
  errValue: { fontSize: 14, fontWeight: "700" },
  totalErrBox: { borderRadius: 10, borderWidth: 1, padding: 12, alignItems: "center", gap: 2 },
  totalErrValue: { fontSize: 24, fontWeight: "800" },
  errRating: { fontSize: 11, fontWeight: "600" },
  adjustHint: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    borderRadius: 10, borderWidth: 1, padding: 12,
  },
  hintText: { fontSize: 12, flex: 1, lineHeight: 18 },
  howCard: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 14 },
  howStep: { flexDirection: "row", alignItems: "center", gap: 12 },
  howNum: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  howNumText: { color: "#000", fontSize: 13, fontWeight: "700" },
  howText: { flex: 1, fontSize: 14, lineHeight: 20 },
  btnGroup: { gap: 10 },
  actionBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, padding: 16, borderRadius: 14,
  },
  actionBtnText: { fontSize: 16, fontWeight: "700", color: "#000" },
  waitCard: { borderRadius: 12, borderWidth: 1, padding: 16 },
  waitRow: { flexDirection: "row", alignItems: "center", gap: 10, justifyContent: "center" },
  waitText: { fontSize: 15, fontWeight: "600" },
  successCard: { borderRadius: 14, borderWidth: 1, padding: 24, alignItems: "center", gap: 12 },
  successText: { fontSize: 18, fontWeight: "700" },
  smallBtn: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 20, paddingVertical: 8 },
  smallBtnText: { fontSize: 14, fontWeight: "600" },
  cancelBtn: { borderRadius: 12, borderWidth: 1, padding: 14, alignItems: "center" },
  cancelBtnText: { fontSize: 14, fontWeight: "600" },
});
