import React from "react";
import { StyleSheet, Text, View, ScrollView, TextInput, TouchableOpacity } from "react-native";
import { useColors } from "@/hooks/useColors";
import { Ionicons } from "@expo/vector-icons";

export default function SettingsScreen() {
  const colors = useColors();

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.content}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>CONNECTIONS</Text>
        
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.foreground }]}>INDI Host</Text>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} defaultValue="localhost" />
          </View>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.foreground }]}>PHD2 Host</Text>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} defaultValue="localhost" />
          </View>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.foreground }]}>Ekos Host</Text>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} defaultValue="localhost" />
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.mutedForeground, marginTop: 12 }]}>LOCATION</Text>
        
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.foreground }]}>Latitude</Text>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} defaultValue="37.7749" keyboardType="numeric" />
          </View>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.foreground }]}>Longitude</Text>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} defaultValue="-122.4194" keyboardType="numeric" />
          </View>
        </View>

        <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.primary, marginTop: 24 }]}>
          <Text style={styles.saveBtnText}>Save Configuration</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, gap: 16 },
  sectionTitle: { fontSize: 12, fontWeight: "700", letterSpacing: 1.2, marginLeft: 4 },
  card: { padding: 16, borderRadius: 12, borderWidth: 1, gap: 16 },
  inputGroup: { gap: 8 },
  label: { fontSize: 14, fontWeight: "600" },
  input: { padding: 12, borderRadius: 8, borderWidth: 1, fontSize: 16 },
  saveBtn: { padding: 16, borderRadius: 8, alignItems: "center" },
  saveBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
