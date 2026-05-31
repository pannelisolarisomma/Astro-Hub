import React from "react";
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { useColors } from "@/hooks/useColors";
import { Ionicons } from "@expo/vector-icons";
import { Link } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  useGetConnectionStatus,
  useConnectIndi,
  useDisconnectIndi,
  useConnectPhd2,
  useDisconnectPhd2,
  useConnectEkos,
  useDisconnectEkos,
  useGetCameraStatus,
  useGetMountStatus,
  useGetGuidingStatus,
  useGetSkyOverview,
} from "@workspace/api-client-react";

export default function DashboardScreen() {
  const colors = useColors();
  const { data: status, isLoading: statusLoading } = useGetConnectionStatus({ query: { refetchInterval: 3000 } });
  const { data: cameraStatus } = useGetCameraStatus({ query: { refetchInterval: 3000 } });
  const { data: mountStatus } = useGetMountStatus({ query: { refetchInterval: 3000 } });
  const { data: guidingStatus } = useGetGuidingStatus({ query: { refetchInterval: 3000 } });
  const { data: skyOverview } = useGetSkyOverview({ query: { refetchInterval: 60000 } });

  const connectIndi = useConnectIndi();
  const disconnectIndi = useDisconnectIndi();
  const connectPhd2 = useConnectPhd2();
  const disconnectPhd2 = useDisconnectPhd2();
  const connectEkos = useConnectEkos();
  const disconnectEkos = useDisconnectEkos();

  const handleToggleIndi = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (status?.indi.connected) disconnectIndi.mutate();
    else connectIndi.mutate({ data: { host: "localhost" } }); // Default, would come from settings
  };

  const handleTogglePhd2 = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (status?.phd2.connected) disconnectPhd2.mutate();
    else connectPhd2.mutate({ data: { host: "localhost" } });
  };

  const handleToggleEkos = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (status?.ekos.connected) disconnectEkos.mutate();
    else connectEkos.mutate({ data: { host: "localhost" } });
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Dashboard</Text>
        <Link href="/settings" asChild>
          <TouchableOpacity style={styles.settingsIcon}>
            <Ionicons name="settings-outline" size={24} color={colors.foreground} />
          </TouchableOpacity>
        </Link>
      </View>

      <View style={styles.content}>
        {/* Connections */}
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>CONNECTIONS</Text>
        <View style={styles.connectionGrid}>
          <ConnectionCard
            title="INDI"
            connected={!!status?.indi.connected}
            onToggle={handleToggleIndi}
            loading={connectIndi.isPending || disconnectIndi.isPending}
            colors={colors}
          />
          <ConnectionCard
            title="PHD2"
            connected={!!status?.phd2.connected}
            onToggle={handleTogglePhd2}
            loading={connectPhd2.isPending || disconnectPhd2.isPending}
            colors={colors}
          />
          <ConnectionCard
            title="EKOS"
            connected={!!status?.ekos.connected}
            onToggle={handleToggleEkos}
            loading={connectEkos.isPending || disconnectEkos.isPending}
            colors={colors}
          />
        </View>

        {/* Equipment Summary */}
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>ACTIVE EQUIPMENT</Text>
        <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.summaryRow}>
            <Ionicons name="camera-outline" size={20} color={colors.primary} />
            <Text style={[styles.summaryText, { color: colors.foreground }]}>
              {cameraStatus?.connected ? `${cameraStatus.temperature?.toFixed(1) || "--"}°C` : "Disconnected"}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Ionicons name="telescope-outline" size={20} color={colors.primary} />
            <Text style={[styles.summaryText, { color: colors.foreground }]}>
              {mountStatus?.connected ? (mountStatus.tracking ? "Tracking" : "Stopped") : "Disconnected"}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Ionicons name="analytics-outline" size={20} color={colors.primary} />
            <Text style={[styles.summaryText, { color: colors.foreground }]}>
              {guidingStatus?.connected ? `RMS: ${guidingStatus.rmsTotal?.toFixed(2) || "--"}"` : "Disconnected"}
            </Text>
          </View>
        </View>

        {/* Sky Overview */}
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>SKY OVERVIEW</Text>
        <View style={[styles.skyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.skyStat}>
            <Ionicons name="moon-outline" size={24} color={colors.foreground} />
            <Text style={[styles.skyValue, { color: colors.foreground }]}>{skyOverview?.moonPhase ? `${Math.round(skyOverview.moonPhase)}%` : "--%"}</Text>
            <Text style={[styles.skyLabel, { color: colors.mutedForeground }]}>Moon</Text>
          </View>
          <View style={styles.skyStat}>
            <Ionicons name="time-outline" size={24} color={colors.foreground} />
            <Text style={[styles.skyValue, { color: colors.foreground }]}>{skyOverview?.darkness ? `${skyOverview.darkness.toFixed(1)}h` : "--"}</Text>
            <Text style={[styles.skyLabel, { color: colors.mutedForeground }]}>Darkness</Text>
          </View>
          <View style={styles.skyStat}>
            <Ionicons name="cloud-outline" size={24} color={colors.foreground} />
            <Text style={[styles.skyValue, { color: colors.foreground }]}>{skyOverview?.seeing ? `${skyOverview.seeing.toFixed(1)}"` : "--"}</Text>
            <Text style={[styles.skyLabel, { color: colors.mutedForeground }]}>Seeing</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

function ConnectionCard({ title, connected, onToggle, loading, colors }: any) {
  return (
    <View style={[styles.connCard, { backgroundColor: colors.card, borderColor: connected ? colors.primary : colors.border }]}>
      <Text style={[styles.connTitle, { color: colors.foreground }]}>{title}</Text>
      <View style={styles.connStatusRow}>
        <View style={[styles.statusDot, { backgroundColor: connected ? colors.success : colors.destructive }]} />
        <Text style={[styles.connStatus, { color: colors.mutedForeground }]}>{connected ? "Connected" : "Offline"}</Text>
      </View>
      <TouchableOpacity
        style={[styles.connectBtn, { backgroundColor: connected ? colors.destructive : colors.primary }]}
        onPress={onToggle}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.connectBtnText}>{connected ? "Disconnect" : "Connect"}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    paddingBottom: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  settingsIcon: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  content: {
    padding: 20,
    gap: 24,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: -16,
  },
  connectionGrid: {
    flexDirection: "row",
    gap: 12,
  },
  connCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  connTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  connStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  connStatus: {
    fontSize: 12,
  },
  connectBtn: {
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: "center",
    marginTop: 4,
  },
  connectBtnText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "600",
  },
  summaryCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    gap: 16,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  summaryText: {
    fontSize: 16,
    fontWeight: "500",
  },
  skyCard: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 20,
    justifyContent: "space-around",
  },
  skyStat: {
    alignItems: "center",
    gap: 6,
  },
  skyValue: {
    fontSize: 20,
    fontWeight: "700",
  },
  skyLabel: {
    fontSize: 12,
  },
});
