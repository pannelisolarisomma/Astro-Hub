import React, { useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  useColorScheme,
  PanResponder,
  Dimensions,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { useRouter, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Rect, Line, Path, Text as SvgText } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { useGetCameraLatestImage, useGetCameraImageStats } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const HISTOGRAM_WIDTH = SCREEN_WIDTH - 32;
const HISTOGRAM_HEIGHT = 80;
const IMAGE_PREVIEW_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/camera/image/preview`;

function Histogram({ histogram, blackPoint, whitePoint, onBlackPointChange, onWhitePointChange }: {
  histogram: number[];
  blackPoint: number;
  whitePoint: number;
  onBlackPointChange: (v: number) => void;
  onWhitePointChange: (v: number) => void;
}) {
  const colors = useColors();
  const bins = histogram.length;
  const maxVal = Math.max(...histogram);
  const barWidth = HISTOGRAM_WIDTH / bins;

  const toX = (v: number) => (v / 255) * HISTOGRAM_WIDTH;

  const bpPanRef = useRef(blackPoint);
  const wpPanRef = useRef(whitePoint);

  const bpPanResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: (_, gs) => {
      const newVal = Math.max(0, Math.min(wpPanRef.current - 5, bpPanRef.current + gs.dx / HISTOGRAM_WIDTH * 255));
      bpPanRef.current = newVal;
      onBlackPointChange(Math.round(newVal));
    },
  });

  const wpPanResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: (_, gs) => {
      const newVal = Math.min(255, Math.max(bpPanRef.current + 5, wpPanRef.current + gs.dx / HISTOGRAM_WIDTH * 255));
      wpPanRef.current = newVal;
      onWhitePointChange(Math.round(newVal));
    },
  });

  bpPanRef.current = blackPoint;
  wpPanRef.current = whitePoint;

  // Build SVG path for histogram bars
  const bars = histogram.map((count, i) => {
    const h = maxVal > 0 ? (count / maxVal) * HISTOGRAM_HEIGHT : 0;
    const x = i * barWidth;
    const isInRange = i >= (blackPoint / 255 * bins) && i <= (whitePoint / 255 * bins);
    return { x, h, inRange: isInRange };
  });

  return (
    <View style={styles.histogramWrapper}>
      <Svg width={HISTOGRAM_WIDTH} height={HISTOGRAM_HEIGHT + 20}>
        {/* Background */}
        <Rect x={0} y={0} width={HISTOGRAM_WIDTH} height={HISTOGRAM_HEIGHT} fill="#0a0e17" rx={4} />

        {/* Bars */}
        {bars.map((bar, i) => (
          <Rect
            key={i}
            x={bar.x}
            y={HISTOGRAM_HEIGHT - bar.h}
            width={Math.max(1, barWidth - 0.5)}
            height={bar.h}
            fill={bar.inRange ? "#00C8FF" : "#1e3a4a"}
          />
        ))}

        {/* Black point line */}
        <Line
          x1={toX(blackPoint)}
          y1={0}
          x2={toX(blackPoint)}
          y2={HISTOGRAM_HEIGHT}
          stroke="#ffffff"
          strokeWidth={2}
          strokeDasharray="3,2"
        />
        {/* White point line */}
        <Line
          x1={toX(whitePoint)}
          y1={0}
          x2={toX(whitePoint)}
          y2={HISTOGRAM_HEIGHT}
          stroke="#ffe9a0"
          strokeWidth={2}
          strokeDasharray="3,2"
        />

        {/* Labels */}
        <SvgText x={toX(blackPoint) + 3} y={12} fill="#ffffff" fontSize={9}>{blackPoint}</SvgText>
        <SvgText x={toX(whitePoint) - 18} y={12} fill="#ffe9a0" fontSize={9}>{whitePoint}</SvgText>
      </Svg>

      {/* Drag handles */}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <View
          style={[styles.handleTouchZone, { left: toX(blackPoint) - 16 }]}
          {...bpPanResponder.panHandlers}
        >
          <View style={[styles.handle, { backgroundColor: "#ffffff" }]} />
        </View>
        <View
          style={[styles.handleTouchZone, { left: toX(whitePoint) - 16 }]}
          {...wpPanResponder.panHandlers}
        >
          <View style={[styles.handle, { backgroundColor: "#ffe9a0" }]} />
        </View>
      </View>
    </View>
  );
}

function StatsBadge({ label, value, unit }: { label: string; value: number | string; unit?: string }) {
  const colors = useColors();
  return (
    <View style={[styles.statBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.statValue, { color: colors.foreground }]}>
        {value}{unit ? <Text style={{ color: colors.mutedForeground }}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

export default function CameraViewScreen() {
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme !== "light";

  const [blackPoint, setBlackPoint] = useState(10);
  const [whitePoint, setWhitePoint] = useState(220);
  const [stretchMode, setStretchMode] = useState<"linear" | "log" | "sqrt">("linear");
  const [imageKey, setImageKey] = useState(0);

  const { data: imageMeta, isLoading: metaLoading } = useGetCameraLatestImage({
    query: { refetchInterval: 5000 },
  });
  const { data: stats } = useGetCameraImageStats({
    query: { refetchInterval: 10000 },
  });

  const handleRefresh = useCallback(() => {
    setImageKey(k => k + 1);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const handleAutoStretch = useCallback(() => {
    if (!stats) return;
    const range = stats.max - stats.min;
    const bp = Math.max(0, stats.min + range * 0.02);
    const wp = Math.min(255, stats.mean + stats.stdDev * 3);
    setBlackPoint(Math.round(bp));
    setWhitePoint(Math.round(wp));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [stats]);

  const handleResetStretch = useCallback(() => {
    setBlackPoint(0);
    setWhitePoint(255);
  }, []);

  const bg = isDark ? colors.background : "#f0f4f8";
  const cardBg = isDark ? colors.card : "#ffffff";

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      <Stack.Screen
        options={{
          title: "Image Viewer",
          headerStyle: { backgroundColor: isDark ? colors.card : "#ffffff" },
          headerTintColor: colors.foreground,
          headerRight: () => (
            <TouchableOpacity onPress={handleRefresh} style={styles.headerBtn}>
              <Ionicons name="refresh" size={20} color={colors.primary} />
            </TouchableOpacity>
          ),
        }}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Image Panel */}
        <View style={[styles.imagePanel, { backgroundColor: "#000000" }]}>
          {imageMeta?.hasImage || true ? (
            <Image
              key={imageKey}
              source={{ uri: `${IMAGE_PREVIEW_URL}?t=${imageKey}` }}
              style={styles.astroImage}
              contentFit="contain"
              transition={300}
              placeholder={null}
            />
          ) : (
            <View style={styles.noImageState}>
              <Ionicons name="camera-outline" size={48} color={colors.mutedForeground} />
              <Text style={[styles.noImageText, { color: colors.mutedForeground }]}>
                No image captured yet
              </Text>
              <Text style={[styles.noImageSub, { color: colors.mutedForeground }]}>
                Go to Capture tab to take a photo
              </Text>
            </View>
          )}

          {/* Image metadata overlay */}
          {imageMeta?.hasImage && (
            <View style={styles.imageOverlay}>
              {imageMeta.exposure && (
                <Text style={styles.overlayText}>{imageMeta.exposure}s</Text>
              )}
              {imageMeta.filter && (
                <View style={[styles.filterPill, { backgroundColor: colors.primary }]}>
                  <Text style={styles.filterPillText}>{imageMeta.filter}</Text>
                </View>
              )}
              {imageMeta.frameType && (
                <View style={[styles.frameTypePill, { backgroundColor: "rgba(0,0,0,0.6)" }]}>
                  <Text style={styles.overlayText}>{imageMeta.frameType}</Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Image Metadata */}
        {imageMeta?.hasImage && (
          <View style={[styles.section, { paddingTop: 16 }]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statRow}>
              {imageMeta.width && imageMeta.height && (
                <StatsBadge label="SIZE" value={`${imageMeta.width}×${imageMeta.height}`} />
              )}
              {imageMeta.exposure != null && (
                <StatsBadge label="EXP" value={imageMeta.exposure} unit="s" />
              )}
              {imageMeta.gain != null && (
                <StatsBadge label="GAIN" value={imageMeta.gain} />
              )}
              {imageMeta.timestamp && (
                <StatsBadge
                  label="TIME"
                  value={new Date(imageMeta.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                />
              )}
            </ScrollView>
          </View>
        )}

        {/* Stretch Controls */}
        <View style={[styles.section, { backgroundColor: cardBg, marginHorizontal: 16, borderRadius: 12, marginTop: 16 }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Stretch</Text>
            <View style={styles.stretchModeRow}>
              {(["linear", "log", "sqrt"] as const).map(mode => (
                <TouchableOpacity
                  key={mode}
                  style={[
                    styles.modeBtn,
                    {
                      backgroundColor: stretchMode === mode ? colors.primary : colors.secondary,
                      borderColor: stretchMode === mode ? colors.primary : colors.border,
                    }
                  ]}
                  onPress={() => { setStretchMode(mode); Haptics.selectionAsync(); }}
                >
                  <Text style={[
                    styles.modeBtnText,
                    { color: stretchMode === mode ? "#000" : colors.mutedForeground }
                  ]}>
                    {mode === "linear" ? "Lin" : mode === "log" ? "Log" : "√"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Histogram */}
          <View style={styles.histogramContainer}>
            {stats ? (
              <Histogram
                histogram={stats.histogram}
                blackPoint={blackPoint}
                whitePoint={whitePoint}
                onBlackPointChange={setBlackPoint}
                onWhitePointChange={setWhitePoint}
              />
            ) : (
              <View style={[styles.histogramPlaceholder, { backgroundColor: colors.muted }]}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            )}
          </View>

          {/* BP/WP readouts */}
          <View style={styles.stretchReadouts}>
            <View style={styles.stretchReadout}>
              <Text style={[styles.readoutLabel, { color: colors.mutedForeground }]}>Black</Text>
              <Text style={[styles.readoutValue, { color: "#ffffff" }]}>{blackPoint}</Text>
            </View>
            <View style={styles.stretchReadout}>
              <Text style={[styles.readoutLabel, { color: colors.mutedForeground }]}>White</Text>
              <Text style={[styles.readoutValue, { color: "#ffe9a0" }]}>{whitePoint}</Text>
            </View>
          </View>

          {/* Stretch action buttons */}
          <View style={styles.stretchActions}>
            <TouchableOpacity
              style={[styles.stretchBtn, { backgroundColor: colors.primary }]}
              onPress={handleAutoStretch}
            >
              <Ionicons name="analytics-outline" size={14} color="#000" />
              <Text style={styles.stretchBtnText}>Auto Stretch</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.stretchBtn, { backgroundColor: colors.secondary, borderColor: colors.border, borderWidth: 1 }]}
              onPress={handleResetStretch}
            >
              <Text style={[styles.stretchBtnText, { color: colors.foreground }]}>Reset</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Pixel Statistics */}
        {stats && (
          <View style={[styles.section, { backgroundColor: cardBg, marginHorizontal: 16, borderRadius: 12, marginTop: 12 }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 }]}>
              Pixel Statistics
            </Text>
            <View style={styles.statsGrid}>
              <StatsBadge label="MEAN" value={stats.mean} />
              <StatsBadge label="MEDIAN" value={stats.median} />
              <StatsBadge label="MIN" value={stats.min} />
              <StatsBadge label="MAX" value={stats.max} />
              <StatsBadge label="STD DEV" value={stats.stdDev} />
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  imagePanel: {
    width: "100%",
    height: SCREEN_WIDTH * 0.75,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  astroImage: {
    width: "100%",
    height: "100%",
  },
  noImageState: {
    alignItems: "center",
    gap: 12,
  },
  noImageText: {
    fontSize: 16,
    fontWeight: "600",
  },
  noImageSub: {
    fontSize: 13,
  },
  imageOverlay: {
    position: "absolute",
    bottom: 10,
    left: 10,
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  overlayText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "600",
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  filterPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  filterPillText: {
    color: "#000",
    fontSize: 11,
    fontWeight: "700",
  },
  frameTypePill: {
    borderRadius: 4,
  },
  section: {},
  statRow: {
    paddingHorizontal: 16,
  },
  statBadge: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 8,
    minWidth: 64,
    alignItems: "center",
  },
  statLabel: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  statValue: {
    fontSize: 13,
    fontWeight: "600",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  stretchModeRow: {
    flexDirection: "row",
    gap: 6,
  },
  modeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  histogramContainer: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  histogramWrapper: {
    height: HISTOGRAM_HEIGHT,
    position: "relative",
  },
  histogramPlaceholder: {
    height: HISTOGRAM_HEIGHT,
    borderRadius: 4,
    justifyContent: "center",
    alignItems: "center",
  },
  handleTouchZone: {
    position: "absolute",
    top: 0,
    width: 32,
    height: HISTOGRAM_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  handle: {
    width: 3,
    height: HISTOGRAM_HEIGHT,
    borderRadius: 2,
    opacity: 0.8,
  },
  stretchReadouts: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 16,
    marginBottom: 12,
  },
  stretchReadout: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  readoutLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  readoutValue: {
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  stretchActions: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 10,
  },
  stretchBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
  },
  stretchBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#000",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 8,
  },
});
