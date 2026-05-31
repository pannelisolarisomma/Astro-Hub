import React from "react";
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { useColors } from "@/hooks/useColors";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useGetCameraStatus, useGetSequenceHistory, useGetCameraLatestImage } from "@workspace/api-client-react";

export default function CaptureScreen() {
  const colors = useColors();
  const router = useRouter();
  const { data: camera } = useGetCameraStatus({ query: { refetchInterval: 2000 } });
  const { data: history, isLoading: historyLoading } = useGetSequenceHistory();
  const { data: latestImage } = useGetCameraLatestImage({ query: { refetchInterval: 5000 } });

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Capture</Text>
      </View>

      <View style={styles.content}>
        <View style={[styles.captureCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>Single Exposure</Text>
          <View style={styles.controlsRow}>
            <View style={styles.controlBox}>
              <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Time (s)</Text>
              <Text style={{ color: colors.foreground, fontSize: 18, fontWeight: "600" }}>10.0</Text>
            </View>
            <View style={styles.controlBox}>
              <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Type</Text>
              <Text style={{ color: colors.foreground, fontSize: 18, fontWeight: "600" }}>Light</Text>
            </View>
            <View style={styles.controlBox}>
              <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Bin</Text>
              <Text style={{ color: colors.foreground, fontSize: 18, fontWeight: "600" }}>1x1</Text>
            </View>
          </View>
          <TouchableOpacity style={[styles.captureBtn, { backgroundColor: camera?.capturing ? colors.destructive : colors.primary }]}>
            <Text style={styles.captureBtnText}>{camera?.capturing ? "Stop" : "Capture"}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.viewImageBtn, { backgroundColor: colors.card, borderColor: colors.primary, borderWidth: 1.5 }]}
            onPress={() => router.push("/camera-view")}
          >
            <Ionicons name="telescope-outline" size={16} color={colors.primary} />
            <Text style={[styles.viewImageBtnText, { color: colors.primary }]}>
              View Last Image
              {latestImage?.hasImage && latestImage?.timestamp
                ? `  ·  ${new Date(latestImage.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                : ""}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={colors.primary} />
          </TouchableOpacity>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>SESSION HISTORY</Text>
        <View style={styles.historyList}>
          {historyLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : history?.length ? (
            history.map((session) => (
              <View key={session.id} style={[styles.historyItem, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.historyHeader}>
                  <Text style={[styles.targetName, { color: colors.foreground }]}>{session.targetName || "Unknown Target"}</Text>
                  <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{new Date(session.date).toLocaleDateString()}</Text>
                </View>
                <View style={styles.historyDetails}>
                  <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>{session.totalFrames} frames</Text>
                  <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>{(session.totalTime / 3600).toFixed(1)} hrs</Text>
                </View>
              </View>
            ))
          ) : (
            <Text style={{ color: colors.mutedForeground, textAlign: "center", padding: 20 }}>No past sessions found</Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: 20, paddingBottom: 10 },
  title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  content: { padding: 20, gap: 24, paddingBottom: 100 },
  sectionTitle: { fontSize: 12, fontWeight: "700", letterSpacing: 1.2, marginBottom: -16 },
  captureCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    gap: 20,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  controlsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  controlBox: {
    alignItems: "center",
    gap: 4,
  },
  captureBtn: {
    width: "100%",
    padding: 16,
    borderRadius: 30,
    alignItems: "center",
  },
  captureBtnText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  viewImageBtn: {
    width: "100%",
    padding: 14,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  viewImageBtnText: {
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
  },
  historyList: {
    gap: 12,
  },
  historyItem: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  targetName: {
    fontSize: 16,
    fontWeight: "600",
  },
  historyDetails: {
    flexDirection: "row",
    gap: 16,
  },
});
