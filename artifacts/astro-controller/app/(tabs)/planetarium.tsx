import React, { useState, useCallback, useMemo } from "react";
import {
  StyleSheet, Text, View, ScrollView, TextInput,
  TouchableOpacity, Dimensions, Modal,
} from "react-native";
import { useColors } from "@/hooks/useColors";
import { Ionicons } from "@expo/vector-icons";
import Svg, {
  Circle, Line, Text as SvgText, Rect, Path, G, Defs, RadialGradient, Stop,
} from "react-native-svg";
import * as Haptics from "expo-haptics";
import {
  useSearchTargets, useGetVisibleTargets, useGetSkyOverview,
  useGetMountStatus, useGetPlateSolveStatus, useStartPlateSolve,
  useJogMount,
} from "@workspace/api-client-react";

const { width: W } = Dimensions.get("window");
const MAP_SIZE = W - 32;
const CX = MAP_SIZE / 2;
const CY = MAP_SIZE / 2;
const R = (MAP_SIZE / 2) - 12;

// Prominent bright stars (RA in hours, Dec in degrees, magnitude)
const BRIGHT_STARS = [
  { name: "Sirius",       ra: 6.75,  dec: -16.7, mag: -1.5 },
  { name: "Canopus",      ra: 6.40,  dec: -52.7, mag: -0.7 },
  { name: "Arcturus",     ra: 14.26, dec: 19.2,  mag: -0.1 },
  { name: "Vega",         ra: 18.62, dec: 38.8,  mag: 0.0  },
  { name: "Capella",      ra: 5.28,  dec: 46.0,  mag: 0.1  },
  { name: "Rigel",        ra: 5.24,  dec: -8.2,  mag: 0.1  },
  { name: "Procyon",      ra: 7.65,  dec: 5.2,   mag: 0.4  },
  { name: "Betelgeuse",   ra: 5.92,  dec: 7.4,   mag: 0.5  },
  { name: "Altair",       ra: 19.85, dec: 8.9,   mag: 0.8  },
  { name: "Aldebaran",    ra: 4.60,  dec: 16.5,  mag: 0.9  },
  { name: "Spica",        ra: 13.42, dec: -11.2, mag: 1.0  },
  { name: "Antares",      ra: 16.49, dec: -26.4, mag: 1.1  },
  { name: "Pollux",       ra: 7.76,  dec: 28.0,  mag: 1.2  },
  { name: "Fomalhaut",    ra: 22.96, dec: -29.6, mag: 1.2  },
  { name: "Deneb",        ra: 20.69, dec: 45.3,  mag: 1.3  },
  { name: "Regulus",      ra: 10.14, dec: 12.0,  mag: 1.4  },
  { name: "Castor",       ra: 7.58,  dec: 31.9,  mag: 1.6  },
  { name: "Bellatrix",    ra: 5.42,  dec: 6.3,   mag: 1.6  },
  { name: "Shaula",       ra: 17.56, dec: -37.1, mag: 1.6  },
  { name: "Alnilam",      ra: 5.60,  dec: -1.2,  mag: 1.7  },
  { name: "Alnitak",      ra: 5.68,  dec: -1.9,  mag: 1.8  },
  { name: "Mintaka",      ra: 5.53,  dec: -0.3,  mag: 2.2  },
  { name: "Adhara",       ra: 6.98,  dec: -29.0, mag: 1.5  },
  { name: "Mirfak",       ra: 3.41,  dec: 49.9,  mag: 1.8  },
  { name: "Dubhe",        ra: 11.06, dec: 61.8,  mag: 1.8  },
  { name: "Acrux",        ra: 12.44, dec: -63.1, mag: 0.8  },
  { name: "Mimosa",       ra: 12.80, dec: -59.7, mag: 1.3  },
  { name: "Hadar",        ra: 14.06, dec: -60.4, mag: 0.6  },
  { name: "Rigil Kent",   ra: 14.66, dec: -60.8, mag: -0.3 },
  { name: "Peacock",      ra: 20.43, dec: -56.7, mag: 1.9  },
];

// Prominent DSOs
const CATALOG_DSOS = [
  { name: "M42", type: "nebula",   ra: 5.59,  dec: -5.4,   mag: 4 },
  { name: "M31", type: "galaxy",   ra: 0.71,  dec: 41.3,   mag: 3.4 },
  { name: "M45", type: "cluster",  ra: 3.79,  dec: 24.1,   mag: 1.5 },
  { name: "M33", type: "galaxy",   ra: 1.56,  dec: 30.7,   mag: 5.7 },
  { name: "M13", type: "cluster",  ra: 16.70, dec: 36.5,   mag: 5.8 },
  { name: "M57", type: "nebula",   ra: 18.89, dec: 33.0,   mag: 8.8 },
  { name: "M27", type: "nebula",   ra: 19.99, dec: 22.7,   mag: 7.4 },
  { name: "M8",  type: "nebula",   ra: 18.06, dec: -24.4,  mag: 5.0 },
  { name: "M16", type: "nebula",   ra: 18.31, dec: -13.8,  mag: 6.4 },
  { name: "M17", type: "nebula",   ra: 18.35, dec: -16.2,  mag: 6.0 },
  { name: "M51", type: "galaxy",   ra: 13.50, dec: 47.2,   mag: 8.4 },
  { name: "M81", type: "galaxy",   ra: 9.93,  dec: 69.1,   mag: 6.9 },
  { name: "M82", type: "galaxy",   ra: 9.93,  dec: 69.7,   mag: 8.4 },
  { name: "NGC 7000", type: "nebula", ra: 20.99, dec: 44.3, mag: 4.0 },
  { name: "IC 1805",  type: "nebula", ra: 2.53,  dec: 61.5, mag: 6.5 },
  { name: "M78",  type: "nebula",   ra: 5.78,  dec: 0.1,   mag: 8.3 },
  { name: "M35",  type: "cluster",  ra: 6.15,  dec: 24.3,  mag: 5.1 },
  { name: "M44",  type: "cluster",  ra: 8.67,  dec: 19.7,  mag: 3.1 },
  { name: "NGC 891", type: "galaxy", ra: 2.38, dec: 42.3,  mag: 9.9 },
  { name: "M64",  type: "galaxy",   ra: 12.95, dec: 21.7,  mag: 8.5 },
];

function raDecToXY(ra: number, dec: number, centerRa = 12, centerDec = 30) {
  const dRa = (ra - centerRa) * 15; // degrees
  const dDec = dec - centerDec;
  const scale = R / 90;
  return {
    x: CX + dRa * scale * Math.cos(centerDec * Math.PI / 180),
    y: CY - dDec * scale,
  };
}

function DSO_SYMBOL({ type, x, y, size = 7 }: { type: string; x: number; y: number; size?: number }) {
  if (type === "galaxy") {
    return <Circle cx={x} cy={y} r={size} fill="none" stroke="#ff9500" strokeWidth={1.2} />;
  }
  if (type === "cluster") {
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return `${(x + Math.cos(a) * size).toFixed(1)},${(y + Math.sin(a) * size).toFixed(1)}`;
    }).join(" ");
    return <Path d={`M${pts.split(" ").map((p, i) => `${i === 0 ? "M" : "L"}${p}`).join("")}Z`} fill="none" stroke="#00ddaa" strokeWidth={1.2} />;
  }
  // nebula
  return <Rect x={x - size} y={y - size} width={size * 2} height={size * 2} fill="none" stroke="#44aaff" strokeWidth={1.2} rx={1} />;
}

const TYPE_COLORS: Record<string, string> = {
  galaxy: "#ff9500",
  cluster: "#00ddaa",
  nebula: "#44aaff",
};

export default function PlanetariumScreen() {
  const colors = useColors();
  const [query, setQuery] = useState("");
  const [selectedTarget, setSelectedTarget] = useState<any>(null);
  const [showMap, setShowMap] = useState(true);
  const [centerRa, setCenterRa] = useState(12);
  const [centerDec, setCenterDec] = useState(30);

  const { data: targets } = useSearchTargets({ q: query }, { query: { enabled: query.length > 2 } });
  const { data: visible } = useGetVisibleTargets({ query: { refetchInterval: 60000 } });
  const { data: sky } = useGetSkyOverview({ query: { refetchInterval: 300000 } });
  const { data: mount } = useGetMountStatus({ query: { refetchInterval: 5000 } });
  const { data: plateSolve } = useGetPlateSolveStatus({ query: { refetchInterval: 2000 } });
  const startSolve = useStartPlateSolve();
  const jogMount = useJogMount();

  const listToShow = (query.length > 2 ? targets : visible) ?? [];

  const handleTargetPress = useCallback((target: any) => {
    setSelectedTarget(target);
    if (target.ra != null) {
      setCenterRa(target.ra);
      setCenterDec(target.dec ?? 30);
    }
    Haptics.selectionAsync();
  }, []);

  const handleGoTo = useCallback((target: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedTarget(null);
  }, []);

  const handleSolve = useCallback(() => {
    startSolve.mutate({ data: {} });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  // Project mount position onto map
  const mountXY = mount?.ra != null && mount?.dec != null
    ? raDecToXY(mount.ra, mount.dec, centerRa, centerDec)
    : null;

  // Project all sky objects
  const starPositions = useMemo(() =>
    BRIGHT_STARS.map(s => ({ ...s, ...raDecToXY(s.ra, s.dec, centerRa, centerDec) })),
    [centerRa, centerDec]
  );
  const dsoPositions = useMemo(() =>
    CATALOG_DSOS.map(d => ({ ...d, ...raDecToXY(d.ra, d.dec, centerRa, centerDec) })),
    [centerRa, centerDec]
  );

  function isVisible(x: number, y: number) {
    return Math.hypot(x - CX, y - CY) < R - 2;
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Sky Atlas</Text>
        <View style={styles.headerRight}>
          {sky && (
            <View style={[styles.moonBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Ionicons name="moon-outline" size={12} color={colors.mutedForeground} />
              <Text style={[styles.moonText, { color: colors.mutedForeground }]}>{sky.moonPhase}%</Text>
            </View>
          )}
          <TouchableOpacity
            style={[styles.mapToggle, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => setShowMap(m => !m)}
          >
            <Ionicons name={showMap ? "list-outline" : "planet-outline"} size={16} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Search */}
      <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search" size={16} color={colors.mutedForeground} />
        <TextInput
          style={[styles.searchInput, { color: colors.foreground }]}
          placeholder="Search catalog — M31, Orion, NGC 7000…"
          placeholderTextColor={colors.mutedForeground}
          value={query}
          onChangeText={setQuery}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery("")}>
            <Ionicons name="close-circle" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      </View>

      {/* Sky Map */}
      {showMap && (
        <View style={styles.mapContainer}>
          <Svg width={MAP_SIZE} height={MAP_SIZE}>
            <Defs>
              <RadialGradient id="skyGrad" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#0d1829" />
                <Stop offset="80%" stopColor="#060c18" />
                <Stop offset="100%" stopColor="#030810" />
              </RadialGradient>
            </Defs>

            {/* Sky background */}
            <Circle cx={CX} cy={CY} r={R} fill="url(#skyGrad)" />
            <Circle cx={CX} cy={CY} r={R} fill="none" stroke="#1e3a4a" strokeWidth={1} />

            {/* RA/Dec grid lines (simplified) */}
            {[0, 30, 60, -30].map(d => {
              const scale = R / 90;
              const py = CY - (d - centerDec) * scale;
              if (Math.abs(py - CY) < R) {
                return (
                  <Line key={d} x1={CX - R} y1={py} x2={CX + R} y2={py}
                    stroke="#1a3040" strokeWidth={0.5} opacity={0.6} />
                );
              }
              return null;
            })}

            {/* Stars */}
            {starPositions.filter(s => isVisible(s.x, s.y)).map((s, i) => {
              const r = Math.max(1, 4.5 - s.mag * 0.8);
              return (
                <Circle key={i} cx={s.x} cy={s.y} r={r}
                  fill={s.mag < 0.5 ? "#fffbe8" : "#d0e8ff"} opacity={0.9} />
              );
            })}

            {/* DSOs */}
            {dsoPositions.filter(d => isVisible(d.x, d.y)).map((d, i) => (
              <G key={i}>
                <DSO_SYMBOL type={d.type} x={d.x} y={d.y} />
                {(d.mag ?? 9) < 7 && (
                  <SvgText x={d.x + 8} y={d.y - 4} fontSize={8} fill={TYPE_COLORS[d.type] ?? "#888"} opacity={0.9}>
                    {d.name}
                  </SvgText>
                )}
              </G>
            ))}

            {/* FOVI indicator (10' wide) */}
            {mountXY && isVisible(mountXY.x, mountXY.y) && (
              <Rect
                x={mountXY.x - 20} y={mountXY.y - 14}
                width={40} height={28}
                fill="none" stroke="#00C8FF" strokeWidth={1.5}
                strokeDasharray="4,3" opacity={0.8}
              />
            )}

            {/* Mount crosshair */}
            {mountXY && isVisible(mountXY.x, mountXY.y) && (
              <G>
                <Line x1={mountXY.x - 12} y1={mountXY.y} x2={mountXY.x + 12} y2={mountXY.y}
                  stroke="#00C8FF" strokeWidth={1.5} />
                <Line x1={mountXY.x} y1={mountXY.y - 12} x2={mountXY.x} y2={mountXY.y + 12}
                  stroke="#00C8FF" strokeWidth={1.5} />
                <Circle cx={mountXY.x} cy={mountXY.y} r={5} fill="none" stroke="#00C8FF" strokeWidth={1.5} />
              </G>
            )}

            {/* Selected target highlight */}
            {selectedTarget?.ra != null && (() => {
              const pos = raDecToXY(selectedTarget.ra, selectedTarget.dec ?? centerDec, centerRa, centerDec);
              return isVisible(pos.x, pos.y) ? (
                <G>
                  <Circle cx={pos.x} cy={pos.y} r={12} fill="none" stroke="#ffcc00" strokeWidth={1.5} strokeDasharray="4,3" />
                  <SvgText x={pos.x + 14} y={pos.y + 4} fontSize={10} fill="#ffcc00">{selectedTarget.name}</SvgText>
                </G>
              ) : null;
            })()}

            {/* Cardinal directions */}
            <SvgText x={CX - 4} y={14} fontSize={11} fill="#4a7a9b" fontWeight="700">N</SvgText>
            <SvgText x={CX - 4} y={MAP_SIZE - 4} fontSize={11} fill="#4a7a9b" fontWeight="700">S</SvgText>
            <SvgText x={6} y={CY + 4} fontSize={11} fill="#4a7a9b" fontWeight="700">W</SvgText>
            <SvgText x={MAP_SIZE - 14} y={CY + 4} fontSize={11} fill="#4a7a9b" fontWeight="700">E</SvgText>
          </Svg>

          {/* Legend */}
          <View style={styles.legend}>
            {Object.entries(TYPE_COLORS).map(([type, color]) => (
              <View key={type} style={styles.legendItem}>
                <View style={[styles.legendDot, { borderColor: color }]} />
                <Text style={[styles.legendText, { color: colors.mutedForeground }]}>{type}</Text>
              </View>
            ))}
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { borderColor: "#00C8FF" }]} />
              <Text style={[styles.legendText, { color: colors.mutedForeground }]}>Mount / FOVI</Text>
            </View>
          </View>

          {/* Plate Solve */}
          <View style={styles.plateSolveRow}>
            <TouchableOpacity
              style={[styles.solveBtn, { backgroundColor: colors.card, borderColor: colors.primary, borderWidth: 1 }]}
              onPress={handleSolve}
              disabled={plateSolve?.state === "solving"}
            >
              <Ionicons name="scan-outline" size={16} color={colors.primary} />
              <Text style={[styles.solveBtnText, { color: colors.primary }]}>
                {plateSolve?.state === "solving" ? "Solving…" : "Plate Solve"}
              </Text>
            </TouchableOpacity>
            {plateSolve?.state === "solved" && (
              <Text style={[styles.solveResult, { color: colors.success }]}>
                RA {plateSolve.ra?.toFixed(3)}h  DEC {plateSolve.dec?.toFixed(2)}°  {plateSolve.solveTime}s
              </Text>
            )}
            {plateSolve?.state === "failed" && (
              <Text style={[styles.solveResult, { color: colors.destructive }]}>Solve failed</Text>
            )}
          </View>
        </View>
      )}

      {/* Target List */}
      <View style={styles.listContainer}>
        <View style={styles.listHeader}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
            {query.length > 2 ? "SEARCH RESULTS" : "TONIGHT'S BEST"}
          </Text>
          {sky && (
            <Text style={[styles.darknessLabel, { color: colors.primary }]}>
              {sky.darkness.toFixed(1)}h darkness
            </Text>
          )}
        </View>

        {listToShow.length === 0 && (
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            {query.length > 2 ? "No results found" : "Loading tonight's targets…"}
          </Text>
        )}

        {listToShow.slice(0, 20).map((t: any, i: number) => (
          <TouchableOpacity
            key={i}
            style={[
              styles.targetCard,
              {
                backgroundColor: colors.card,
                borderColor: selectedTarget?.catalogId === t.catalogId ? colors.primary : colors.border,
                borderWidth: selectedTarget?.catalogId === t.catalogId ? 1.5 : 1,
              }
            ]}
            onPress={() => handleTargetPress(t)}
          >
            <View style={[styles.targetIcon, { backgroundColor: `${TYPE_COLORS[t.type] ?? colors.primary}1a` }]}>
              <Text style={[styles.targetTypeIcon, { color: TYPE_COLORS[t.type] ?? colors.primary }]}>
                {t.type === "galaxy" ? "G" : t.type === "nebula" ? "N" : t.type === "cluster" ? "C" : "★"}
              </Text>
            </View>

            <View style={styles.targetInfo}>
              <View style={styles.targetNameRow}>
                <Text style={[styles.targetName, { color: colors.foreground }]}>{t.name}</Text>
                <Text style={[styles.targetCat, { color: colors.mutedForeground }]}>{t.catalogId}</Text>
              </View>
              <Text style={[styles.targetSub, { color: colors.mutedForeground }]}>
                {t.constellation}  ·  Mag {t.magnitude?.toFixed(1)}
                {t.altitude != null ? `  ·  Alt ${t.altitude.toFixed(0)}°` : ""}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.gotoBtn, { backgroundColor: colors.primary }]}
              onPress={() => handleGoTo(t)}
            >
              <Ionicons name="navigate" size={14} color="#000" />
              <Text style={styles.gotoBtnText}>GoTo</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    padding: 20, paddingBottom: 12,
  },
  title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  moonBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderRadius: 12, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4,
  },
  moonText: { fontSize: 12, fontWeight: "600" },
  mapToggle: {
    width: 34, height: 34, borderRadius: 17,
    borderWidth: 1, alignItems: "center", justifyContent: "center",
  },
  searchBar: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderRadius: 14, borderWidth: 1, marginHorizontal: 16,
    paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 14 },
  mapContainer: { alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
  legend: { flexDirection: "row", gap: 14, flexWrap: "wrap" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 2, borderWidth: 1.5 },
  legendText: { fontSize: 11 },
  plateSolveRow: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" },
  solveBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8,
  },
  solveBtnText: { fontSize: 13, fontWeight: "600" },
  solveResult: { fontSize: 12, fontWeight: "600" },
  listContainer: { paddingHorizontal: 16, paddingBottom: 100, gap: 10 },
  listHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  darknessLabel: { fontSize: 12, fontWeight: "600" },
  emptyText: { textAlign: "center", padding: 20, fontSize: 14 },
  targetCard: { flexDirection: "row", alignItems: "center", borderRadius: 12, padding: 12, gap: 12 },
  targetIcon: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  targetTypeIcon: { fontSize: 16, fontWeight: "800" },
  targetInfo: { flex: 1, gap: 3 },
  targetNameRow: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  targetName: { fontSize: 15, fontWeight: "700" },
  targetCat: { fontSize: 12 },
  targetSub: { fontSize: 12 },
  gotoBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6,
  },
  gotoBtnText: { fontSize: 12, fontWeight: "700", color: "#000" },
});
