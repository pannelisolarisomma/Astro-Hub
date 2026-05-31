import React, { useState } from "react";
import { StyleSheet, Text, View, ScrollView, TextInput, TouchableOpacity } from "react-native";
import { useColors } from "@/hooks/useColors";
import { Ionicons } from "@expo/vector-icons";
import { useSearchTargets } from "@workspace/api-client-react";

export default function PlanetariumScreen() {
  const colors = useColors();
  const [query, setQuery] = useState("");
  const { data: targets, isLoading } = useSearchTargets({ query: { params: { q: query } } }, { query: { enabled: query.length > 2 } });

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Targets</Text>
      </View>

      <View style={styles.content}>
        <View style={[styles.searchContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="search" size={20} color={colors.mutedForeground} />
          <TextInput
            style={[styles.searchInput, { color: colors.foreground }]}
            placeholder="Search catalog (e.g. M31, Orion)"
            placeholderTextColor={colors.mutedForeground}
            value={query}
            onChangeText={setQuery}
          />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>TONIGHT's BEST</Text>
        <View style={styles.list}>
          {query.length > 2 && targets?.map((t, i) => (
            <TouchableOpacity key={i} style={[styles.targetCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.targetIcon}>
                <Ionicons name="planet" size={24} color={colors.primary} />
              </View>
              <View style={styles.targetInfo}>
                <Text style={[styles.targetName, { color: colors.foreground }]}>{t.name}</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{t.catalogId} • Mag {t.magnitude}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.mutedForeground} />
            </TouchableOpacity>
          ))}
          {(!targets || targets.length === 0) && query.length <= 2 && (
            <Text style={{ color: colors.mutedForeground, textAlign: "center", padding: 20 }}>Enter a target name to search.</Text>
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
  content: { padding: 20, gap: 20, paddingBottom: 100 },
  searchContainer: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, borderWidth: 1, gap: 12 },
  searchInput: { flex: 1, fontSize: 16 },
  sectionTitle: { fontSize: 12, fontWeight: "700", letterSpacing: 1.2, marginBottom: -8 },
  list: { gap: 12 },
  targetCard: { flexDirection: "row", alignItems: "center", padding: 16, borderRadius: 12, borderWidth: 1, gap: 16 },
  targetIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(0,200,255,0.1)", alignItems: "center", justifyContent: "center" },
  targetInfo: { flex: 1 },
  targetName: { fontSize: 16, fontWeight: "600", marginBottom: 4 },
});
