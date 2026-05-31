import React from "react";
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { useColors } from "@/hooks/useColors";
import { Ionicons } from "@expo/vector-icons";
import {
  useListDevices,
  useGetCameraStatus,
  useGetMountStatus,
  useGetFocuserStatus,
  useGetFilterWheelStatus,
} from "@workspace/api-client-react";

export default function EquipmentScreen() {
  const colors = useColors();
  const { data: devices, isLoading: devicesLoading } = useListDevices({ query: { refetchInterval: 5000 } });
  const { data: camera } = useGetCameraStatus({ query: { refetchInterval: 3000 } });
  const { data: mount } = useGetMountStatus({ query: { refetchInterval: 3000 } });
  const { data: focuser } = useGetFocuserStatus({ query: { refetchInterval: 3000 } });
  const { data: filterWheel } = useGetFilterWheelStatus({ query: { refetchInterval: 5000 } });

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Equipment</Text>
      </View>

      <View style={styles.content}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>DEVICES</Text>
        <View style={styles.devicesList}>
          {devicesLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : devices?.length ? (
            devices.map((dev, i) => (
              <View key={i} style={[styles.deviceItem, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.deviceIcon}>
                  <Ionicons name={getDeviceIcon(dev.type)} size={24} color={dev.connected ? colors.primary : colors.mutedForeground} />
                </View>
                <View style={styles.deviceInfo}>
                  <Text style={[styles.deviceName, { color: colors.foreground }]}>{dev.name}</Text>
                  <Text style={[styles.deviceType, { color: colors.mutedForeground }]}>{dev.type}</Text>
                </View>
                <View style={[styles.statusIndicator, { backgroundColor: dev.connected ? colors.success : colors.destructive }]} />
              </View>
            ))
          ) : (
            <Text style={{ color: colors.mutedForeground }}>No devices connected</Text>
          )}
        </View>

        {camera?.connected && (
          <View style={[styles.controlCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="camera-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Camera</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={{ color: colors.mutedForeground }}>Temp</Text>
              <Text style={{ color: colors.foreground, fontWeight: "600" }}>{camera.temperature?.toFixed(1)}°C</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={{ color: colors.mutedForeground }}>Cooler</Text>
              <Text style={{ color: camera.coolerEnabled ? colors.primary : colors.foreground, fontWeight: "600" }}>
                {camera.coolerEnabled ? `ON (${camera.coolerPower}%)` : "OFF"}
              </Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={{ color: colors.mutedForeground }}>Gain</Text>
              <Text style={{ color: colors.foreground, fontWeight: "600" }}>{camera.gain || "--"}</Text>
            </View>
          </View>
        )}

        {mount?.connected && (
          <View style={[styles.controlCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="telescope-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Mount</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={{ color: colors.mutedForeground }}>Status</Text>
              <Text style={{ color: mount.tracking ? colors.primary : colors.warning, fontWeight: "600" }}>
                {mount.parked ? "Parked" : mount.tracking ? "Tracking" : "Stopped"}
              </Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={{ color: colors.mutedForeground }}>RA</Text>
              <Text style={{ color: colors.foreground, fontWeight: "600" }}>{mount.ra?.toFixed(4)}h</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={{ color: colors.mutedForeground }}>DEC</Text>
              <Text style={{ color: colors.foreground, fontWeight: "600" }}>{mount.dec?.toFixed(4)}°</Text>
            </View>
          </View>
        )}

        {focuser?.connected && (
          <View style={[styles.controlCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="options-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Focuser</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={{ color: colors.mutedForeground }}>Position</Text>
              <Text style={{ color: colors.foreground, fontWeight: "600" }}>{focuser.position}</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={{ color: colors.mutedForeground }}>Status</Text>
              <Text style={{ color: focuser.moving ? colors.primary : colors.foreground, fontWeight: "600" }}>
                {focuser.moving ? "Moving" : "Idle"}
              </Text>
            </View>
          </View>
        )}

        {filterWheel?.connected && (
          <View style={[styles.controlCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="aperture-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Filter Wheel</Text>
            </View>
            <View style={styles.dataRow}>
              <Text style={{ color: colors.mutedForeground }}>Position</Text>
              <Text style={{ color: colors.foreground, fontWeight: "600" }}>
                {filterWheel.filters?.find(f => f.position === filterWheel.currentPosition)?.name || filterWheel.currentPosition}
              </Text>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function getDeviceIcon(type: string): any {
  switch (type.toLowerCase()) {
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
  content: { padding: 20, gap: 24, paddingBottom: 100 },
  sectionTitle: { fontSize: 12, fontWeight: "700", letterSpacing: 1.2, marginBottom: -16 },
  devicesList: { gap: 12 },
  deviceItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 16,
  },
  deviceIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(0,200,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  deviceInfo: { flex: 1 },
  deviceName: { fontSize: 16, fontWeight: "600", marginBottom: 2 },
  deviceType: { fontSize: 13, textTransform: "capitalize" },
  statusIndicator: { width: 10, height: 10, borderRadius: 5 },
  controlCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  dataRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
