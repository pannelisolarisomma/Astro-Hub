import React, { useState, useCallback } from "react";
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity,
  ActivityIndicator, TextInput, Dimensions,
} from "react-native";
import { useColors } from "@/hooks/useColors";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  useGetCameraStatus,
  useGetSequenceHistory,
  useGetCameraLatestImage,
  useGetLiveStackStatus,
  useGetFocusStatus,
  useGetPolarAlignStatus,
  useStartCapture,
  useAbortCapture,
} from "@workspace/api-client-react";

type CaptureMode = "preview" | "focus" | "pa" | "autorun" | "plan" | "stack" | "video";

const MODES: { id: CaptureMode; label: string; icon: string; desc: string; navigate?: string }[] = [
  { id: "preview", label: "Preview", icon: "eye-outline", desc: "Single frame preview", navigate: "/camera-view" },
  { id: "focus",   label: "Focus",   icon: "aperture-outline", desc: "V-curve autofocus", navigate: "/focus-mode" },
  { id: "pa",      label: "PA",      icon: "navigate-circle-outline", desc: "Polar alignment", navigate: "/polar-align" },
  { id: "autorun", label: "Autorun", icon: "play-circle-outline", desc: "Sequence capture" },
  { id: "plan",    label: "Plan",    icon: "calendar-outline", desc: "Multi-target plan", navigate: "/plan-mode" },
  { id: "stack",   label: "Stack",   icon: "layers-outline", desc: "Live stacking", navigate: "/live-stack" },
  { id: "video",   label: "Video",   icon: "videocam-outline", desc: "Planetary video" },
];

const FRAME_TYPES = ["Light", "Dark", "Flat", "Bias"] as const;
const FILTERS = ["Lum", "Ha", "OIII", "SII", "R", "G", "B"] as const;

interface SequenceJob {
  id: string;
  frameType: string;
  exposure: number;
  gain: number;
  count: number;
  filter: string;
  binning: string;
}

export default function CaptureScreen() {
  const colors = useColors();
  const router = useRouter();
  const [mode, setMode] = useState<CaptureMode>("autorun");
  const [exposure, setExposure] = useState("120");
  const [gain, setGain] = useState("100");
  const [frameType, setFrameType] = useState<string>("Light");
  const [filter, setFilter] = useState<string>("Lum");
  const [binning, setBinning] = useState<string>("1x1");
  const [count, setCount] = useState("10");
  const [jobs, setJobs] = useState<SequenceJob[]>([
    { id: "1", frameType: "Light", exposure: 300, gain: 100, count: 20, filter: "Ha", binning: "1x1" },
    { id: "2", frameType: "Light", exposure: 300, gain: 100, count: 20, filter: "OIII", binning: "1x1" },
  ]);

  const { data: camera } = useGetCameraStatus({ query: { refetchInterval: 2000 } });
  const { data: history, isLoading: historyLoading } = useGetSequenceHistory();
  const { data: latestImage } = useGetCameraLatestImage({ query: { refetchInterval: 5000 } });
  const { data: stackStatus } = useGetLiveStackStatus({ query: { refetchInterval: 3000 } });
  const { data: focusStatus } = useGetFocusStatus({ query: { refetchInterval: 3000 } });
  const { data: paStatus } = useGetPolarAlignStatus({ query: { refetchInterval: 3000 } });
  const startCapture = useStartCapture();
  const abortCapture = useAbortCapture();

  const handleModeSelect = useCallback((m: CaptureMode) => {
    const modeInfo = MODES.find(x => x.id === m);
    Haptics.selectionAsync();
    if (modeInfo?.navigate) {
      router.push(modeInfo.navigate as any);
    } else {
      setMode(m);
    }
  }, [router]);

  const addJob = useCallback(() => {
    setJobs(prev => [...prev, {
      id: Date.now().toString(),
      frameType,
      exposure: parseFloat(exposure) || 120,
      gain: parseInt(gain) || 100,
      count: parseInt(count) || 10,
      filter,
      binning,
    }]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [frameType, exposure, gain, count, filter, binning]);

  const removeJob = useCallback((id: string) => {
    setJobs(prev => prev.filter(j => j.id !== id));
  }, []);

  const totalFrames = jobs.reduce((s, j) => s + j.count, 0);
  const totalHours = jobs.reduce((s, j) => s + j.count * j.exposure, 0) / 3600;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Capture</Text>
        <View style={[styles.statusDot, {
          backgroundColor: camera?.capturing ? colors.destructive : colors.success,
        }]} />
      </View>

      {/* Mode Switcher */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.modeSwitcherScroll}
        contentContainerStyle={styles.modeSwitcherContent}
      >
        {MODES.map(m => {
          const isActive = mode === m.id && !m.navigate;
          return (
            <TouchableOpacity
              key={m.id}
              style={[
                styles.modeChip,
                {
                  backgroundColor: isActive ? colors.primary : colors.card,
                  borderColor: isActive ? colors.primary : colors.border,
                  borderWidth: 1,
                }
              ]}
              onPress={() => handleModeSelect(m.id)}
            >
              <Ionicons
                name={m.icon as any}
                size={14}
                color={isActive ? "#000" : colors.mutedForeground}
              />
              <Text style={[
                styles.modeChipText,
                { color: isActive ? "#000" : colors.foreground }
              ]}>
                {m.label}
              </Text>
              {m.navigate && (
                <Ionicons name="chevron-forward" size={10} color={isActive ? "#000" : colors.mutedForeground} />
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.content}>
        {/* Mode status badges */}
        {mode === "autorun" && (
          <>
            {/* Quick status row */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={[styles.statusBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.badgeLabel, { color: colors.mutedForeground }]}>FRAMES</Text>
                <Text style={[styles.badgeValue, { color: colors.foreground }]}>{totalFrames}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.badgeLabel, { color: colors.mutedForeground }]}>TOTAL</Text>
                <Text style={[styles.badgeValue, { color: colors.foreground }]}>{totalHours.toFixed(1)}h</Text>
              </View>
              {camera?.temperature != null && (
                <View style={[styles.statusBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.badgeLabel, { color: colors.mutedForeground }]}>CMOS</Text>
                  <Text style={[styles.badgeValue, { color: colors.primary }]}>{camera.temperature.toFixed(1)}°C</Text>
                </View>
              )}
            </ScrollView>

            {/* Sequence Jobs */}
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>SEQUENCE PLAN</Text>
            {jobs.map((job, i) => (
              <View key={job.id} style={[styles.jobCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.jobIndex}>
                  <Text style={[styles.jobIndexText, { color: colors.primary }]}>{i + 1}</Text>
                </View>
                <View style={styles.jobInfo}>
                  <Text style={[styles.jobTitle, { color: colors.foreground }]}>
                    {job.filter} · {job.frameType}
                  </Text>
                  <Text style={[styles.jobSub, { color: colors.mutedForeground }]}>
                    {job.exposure}s × {job.count}  ·  Gain {job.gain}  ·  {job.binning}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => removeJob(job.id)} style={styles.removeBtn}>
                  <Ionicons name="trash-outline" size={16} color={colors.destructive} />
                </TouchableOpacity>
              </View>
            ))}

            {/* Add Job Form */}
            <View style={[styles.addJobCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Add Exposure</Text>

              <View style={styles.formRow}>
                <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>Filter</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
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

              <View style={styles.formRow}>
                <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>Type</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
                  {FRAME_TYPES.map(t => (
                    <TouchableOpacity
                      key={t}
                      style={[styles.pill, { backgroundColor: frameType === t ? colors.primary : colors.secondary, borderColor: colors.border }]}
                      onPress={() => setFrameType(t)}
                    >
                      <Text style={[styles.pillText, { color: frameType === t ? "#000" : colors.foreground }]}>{t}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.formGrid}>
                <View style={styles.formField}>
                  <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>Exp (s)</Text>
                  <TextInput
                    style={[styles.formInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
                    value={exposure}
                    onChangeText={setExposure}
                    keyboardType="numeric"
                    placeholderTextColor={colors.mutedForeground}
                  />
                </View>
                <View style={styles.formField}>
                  <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>Gain</Text>
                  <TextInput
                    style={[styles.formInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
                    value={gain}
                    onChangeText={setGain}
                    keyboardType="numeric"
                    placeholderTextColor={colors.mutedForeground}
                  />
                </View>
                <View style={styles.formField}>
                  <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>Count</Text>
                  <TextInput
                    style={[styles.formInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
                    value={count}
                    onChangeText={setCount}
                    keyboardType="numeric"
                    placeholderTextColor={colors.mutedForeground}
                  />
                </View>
                <View style={styles.formField}>
                  <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>Bin</Text>
                  <TouchableOpacity
                    style={[styles.formInput, { borderColor: colors.border, backgroundColor: colors.secondary, justifyContent: "center" }]}
                    onPress={() => setBinning(b => b === "1x1" ? "2x2" : "1x1")}
                  >
                    <Text style={{ color: colors.foreground, textAlign: "center" }}>{binning}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
                onPress={addJob}
              >
                <Ionicons name="add" size={18} color="#000" />
                <Text style={styles.addBtnText}>Add to Sequence</Text>
              </TouchableOpacity>
            </View>

            {/* Run / Stop */}
            <View style={styles.runRow}>
              <TouchableOpacity
                style={[styles.runBtn, { backgroundColor: camera?.capturing ? colors.destructive : colors.primary }]}
                onPress={() => {
                  if (camera?.capturing) {
                    abortCapture.mutate();
                  } else {
                    startCapture.mutate({ data: { exposure: parseFloat(exposure), gain: parseInt(gain), count: parseInt(count), frameType: frameType as any, filter, binningX: 1, binningY: 1 } });
                  }
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                }}
              >
                <Ionicons name={camera?.capturing ? "stop-circle" : "play-circle"} size={22} color="#000" />
                <Text style={styles.runBtnText}>{camera?.capturing ? "Abort Sequence" : "Start Sequence"}</Text>
              </TouchableOpacity>
            </View>

            {/* View last image */}
            <TouchableOpacity
              style={[styles.viewImageBtn, { backgroundColor: colors.card, borderColor: colors.primary, borderWidth: 1 }]}
              onPress={() => router.push("/camera-view")}
            >
              <Ionicons name="telescope-outline" size={16} color={colors.primary} />
              <Text style={[styles.viewImageText, { color: colors.primary }]}>
                View Last Image
                {latestImage?.hasImage && latestImage?.timestamp
                  ? `  ·  ${new Date(latestImage.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                  : ""}
              </Text>
              <Ionicons name="chevron-forward" size={14} color={colors.primary} />
            </TouchableOpacity>
          </>
        )}

        {mode === "video" && <VideoModePanel colors={colors} />}

        {/* Session History */}
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>SESSION HISTORY</Text>
        {historyLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : history?.length ? (
          history.map((session) => (
            <View key={session.id} style={[styles.historyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.historyHeader}>
                <Text style={[styles.historyTarget, { color: colors.foreground }]}>{session.targetName || "Unknown"}</Text>
                <Text style={[styles.historyDate, { color: colors.mutedForeground }]}>
                  {new Date(session.date).toLocaleDateString()}
                </Text>
              </View>
              <View style={styles.historyDetails}>
                <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>{session.totalFrames} frames</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>{(session.totalTime / 3600).toFixed(1)} hrs</Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={{ color: colors.mutedForeground, textAlign: "center", padding: 16 }}>No past sessions</Text>
        )}
      </View>
    </ScrollView>
  );
}

function VideoModePanel({ colors }: { colors: ReturnType<typeof useColors> }) {
  const [roiSize, setRoiSize] = useState<"full" | "800" | "400" | "200">("full");
  const [fps, setFps] = useState(100);
  const [recording, setRecording] = useState(false);

  return (
    <View style={{ gap: 16 }}>
      <View style={[styles.addJobCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.foreground }]}>Video / Planetary</Text>

        <View style={styles.formRow}>
          <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>ROI</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
            {(["full", "800", "400", "200"] as const).map(r => (
              <TouchableOpacity
                key={r}
                style={[styles.pill, { backgroundColor: roiSize === r ? colors.primary : colors.secondary, borderColor: colors.border }]}
                onPress={() => setRoiSize(r)}
              >
                <Text style={[styles.pillText, { color: roiSize === r ? "#000" : colors.foreground }]}>
                  {r === "full" ? "Full" : `${r}px`}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.formRow}>
          <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>FPS</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
            {[25, 50, 100, 200].map(f => (
              <TouchableOpacity
                key={f}
                style={[styles.pill, { backgroundColor: fps === f ? colors.primary : colors.secondary, borderColor: colors.border }]}
                onPress={() => setFps(f)}
              >
                <Text style={[styles.pillText, { color: fps === f ? "#000" : colors.foreground }]}>{f}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <TouchableOpacity
          style={[styles.runBtn, { backgroundColor: recording ? colors.destructive : "#cc0000" }]}
          onPress={() => setRecording(r => !r)}
        >
          <Ionicons name={recording ? "stop-circle" : "radio-button-on"} size={20} color="#fff" />
          <Text style={[styles.runBtnText, { color: "#fff" }]}>
            {recording ? "Stop Recording" : "Start Recording (SER)"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    padding: 20, paddingBottom: 10,
    flexDirection: "row", alignItems: "center", gap: 10,
  },
  title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  modeSwitcherScroll: { flexGrow: 0 },
  modeSwitcherContent: { paddingHorizontal: 16, gap: 8, paddingVertical: 4 },
  modeChip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
  },
  modeChipText: { fontSize: 13, fontWeight: "600" },
  content: { padding: 16, gap: 16, paddingBottom: 100 },
  statusBadge: {
    padding: 12, borderRadius: 10, borderWidth: 1,
    marginRight: 8, minWidth: 70, alignItems: "center",
  },
  badgeLabel: { fontSize: 9, fontWeight: "700", letterSpacing: 0.5, marginBottom: 2 },
  badgeValue: { fontSize: 16, fontWeight: "700" },
  sectionTitle: { fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  jobCard: {
    flexDirection: "row", alignItems: "center", borderRadius: 12,
    borderWidth: 1, padding: 12, gap: 12,
  },
  jobIndex: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: "rgba(0,200,255,0.12)",
    alignItems: "center", justifyContent: "center",
  },
  jobIndexText: { fontSize: 13, fontWeight: "700" },
  jobInfo: { flex: 1 },
  jobTitle: { fontSize: 15, fontWeight: "600" },
  jobSub: { fontSize: 12, marginTop: 2 },
  removeBtn: { padding: 8 },
  addJobCard: { borderRadius: 12, borderWidth: 1, padding: 16, gap: 14 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  formRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  formLabel: { fontSize: 12, fontWeight: "600", width: 40 },
  pillScroll: { flex: 1 },
  pill: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14,
    borderWidth: 1, marginRight: 6,
  },
  pillText: { fontSize: 12, fontWeight: "600" },
  formGrid: { flexDirection: "row", gap: 8 },
  formField: { flex: 1, gap: 4 },
  formInput: {
    borderWidth: 1, borderRadius: 8, padding: 8,
    fontSize: 14, textAlign: "center", height: 38,
  },
  addBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, padding: 12, borderRadius: 10,
  },
  addBtnText: { fontSize: 14, fontWeight: "700", color: "#000" },
  runRow: { flexDirection: "row", gap: 10 },
  runBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, padding: 16, borderRadius: 14,
  },
  runBtnText: { fontSize: 16, fontWeight: "700", color: "#000" },
  viewImageBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, padding: 14, borderRadius: 12,
  },
  viewImageText: { fontSize: 14, fontWeight: "600", flex: 1, textAlign: "center" },
  historyCard: {
    padding: 14, borderRadius: 12, borderWidth: 1, gap: 6,
  },
  historyHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
  },
  historyTarget: { fontSize: 15, fontWeight: "600" },
  historyDate: { fontSize: 12 },
  historyDetails: { flexDirection: "row", gap: 16 },
});
