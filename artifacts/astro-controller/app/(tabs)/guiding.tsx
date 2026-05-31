import React from "react";
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from "react-native";
import { useColors } from "@/hooks/useColors";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path, Line, G } from "react-native-svg";
import { useGetGuidingStatus, useGetGuidingGraph } from "@workspace/api-client-react";

export default function GuidingScreen() {
  const colors = useColors();
  const { data: status } = useGetGuidingStatus({ query: { refetchInterval: 1000 } });
  const { data: graph } = useGetGuidingGraph({ query: { params: { limit: 100 } } }, { query: { refetchInterval: 2000, enabled: status?.state === 'Guiding' } });

  const renderGraph = () => {
    if (!graph?.points || graph.points.length === 0) {
      return (
        <View style={styles.emptyGraph}>
          <Ionicons name="analytics-outline" size={48} color={colors.mutedForeground} style={{ opacity: 0.5 }} />
          <Text style={{ color: colors.mutedForeground, marginTop: 12 }}>No guiding data</Text>
        </View>
      );
    }

    const width = 300;
    const height = 150;
    const maxError = 4; // arcsecs

    let raPath = `M 0 ${height/2}`;
    let decPath = `M 0 ${height/2}`;

    const points = graph.points;
    const xStep = width / Math.max(points.length - 1, 1);

    points.forEach((pt, i) => {
      const x = i * xStep;
      // Map -4..+4 to height..0
      const yRa = height/2 - (Math.max(Math.min(pt.raError, maxError), -maxError) / maxError) * (height/2);
      const yDec = height/2 - (Math.max(Math.min(pt.decError, maxError), -maxError) / maxError) * (height/2);
      
      raPath += ` L ${x} ${yRa}`;
      decPath += ` L ${x} ${yDec}`;
    });

    return (
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <G opacity="0.2">
          <Line x1="0" y1={height/2} x2={width} y2={height/2} stroke={colors.foreground} strokeWidth="1" />
          <Line x1="0" y1={height/4} x2={width} y2={height/4} stroke={colors.foreground} strokeWidth="0.5" strokeDasharray="4,4" />
          <Line x1="0" y1={(height/4)*3} x2={width} y2={(height/4)*3} stroke={colors.foreground} strokeWidth="0.5" strokeDasharray="4,4" />
        </G>
        <Path d={raPath} fill="none" stroke={colors.primary} strokeWidth="2" strokeLinejoin="round" />
        <Path d={decPath} fill="none" stroke="#f97316" strokeWidth="2" strokeLinejoin="round" />
      </Svg>
    );
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Guiding</Text>
        <View style={[styles.statusBadge, { backgroundColor: status?.state === 'Guiding' ? colors.success : colors.card }]}>
          <Text style={styles.statusText}>{status?.state || "Stopped"}</Text>
        </View>
      </View>

      <View style={styles.content}>
        <View style={[styles.graphCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {renderGraph()}
          <View style={styles.legend}>
            <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: colors.primary }]} /><Text style={{color: colors.mutedForeground, fontSize: 12}}>RA Err</Text></View>
            <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: "#f97316" }]} /><Text style={{color: colors.mutedForeground, fontSize: 12}}>DEC Err</Text></View>
          </View>
        </View>

        <View style={styles.statsGrid}>
          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={{ color: colors.mutedForeground, fontSize: 12, fontWeight: "600" }}>Total RMS</Text>
            <Text style={{ color: colors.foreground, fontSize: 24, fontWeight: "700" }}>{status?.rmsTotal?.toFixed(2) || "--"}"</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={{ color: colors.mutedForeground, fontSize: 12, fontWeight: "600" }}>RA RMS</Text>
            <Text style={{ color: colors.primary, fontSize: 24, fontWeight: "700" }}>{status?.rmsRa?.toFixed(2) || "--"}"</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={{ color: colors.mutedForeground, fontSize: 12, fontWeight: "600" }}>DEC RMS</Text>
            <Text style={{ color: "#f97316", fontSize: 24, fontWeight: "700" }}>{status?.rmsDec?.toFixed(2) || "--"}"</Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="play-outline" size={24} color={colors.foreground} />
            <Text style={{ color: colors.foreground, marginTop: 8, fontWeight: "600" }}>Start</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="stop-outline" size={24} color={colors.destructive} />
            <Text style={{ color: colors.destructive, marginTop: 8, fontWeight: "600" }}>Stop</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="shuffle-outline" size={24} color={colors.primary} />
            <Text style={{ color: colors.primary, marginTop: 8, fontWeight: "600" }}>Dither</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: 20, paddingBottom: 10, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  statusText: { color: "#fff", fontSize: 12, fontWeight: "700", textTransform: "uppercase" },
  content: { padding: 20, gap: 20, paddingBottom: 100 },
  graphCard: { padding: 16, borderRadius: 16, borderWidth: 1, height: 220 },
  emptyGraph: { flex: 1, alignItems: "center", justifyContent: "center" },
  legend: { flexDirection: "row", justifyContent: "center", gap: 16, marginTop: 16 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  statsGrid: { flexDirection: "row", gap: 12 },
  statBox: { flex: 1, padding: 16, borderRadius: 12, borderWidth: 1, alignItems: "center", gap: 8 },
  actionsRow: { flexDirection: "row", gap: 12 },
  actionBtn: { flex: 1, padding: 16, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
