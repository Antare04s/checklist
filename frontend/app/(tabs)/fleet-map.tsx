import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Linking, Platform, ActivityIndicator } from "react-native";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { palette, droneTypeColor, droneTypeLabel } from "../../src/theme";
import { useAppTheme } from "../../src/themeContext";
import { api, formatApiError } from "../../src/api";

type FleetEntry = {
  checklist_id: string;
  name: string;
  drone_type?: string;
  total_flights: number;
  last_flight: null | {
    id: string;
    flight_id?: string;
    operator_name?: string;
    location_name?: string;
    latitude?: number | null;
    longitude?: number | null;
    damage_severity?: string;
    failed_items: number;
    completed_at?: string;
  };
};

const openInMaps = (lat: number, lon: number, label: string) => {
  const q = encodeURIComponent(label || "Flight location");
  const url = Platform.select({
    ios: `http://maps.apple.com/?ll=${lat},${lon}&q=${q}`,
    android: `geo:${lat},${lon}?q=${lat},${lon}(${q})`,
    default: `https://www.google.com/maps?q=${lat},${lon}`,
  })!;
  Linking.openURL(url).catch(() => {});
};

export default function FleetMap() {
  const router = useRouter();
  const { theme: t } = useAppTheme();
  const [items, setItems] = useState<FleetEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setErr(null);
      const { data } = await api.get("/fleet/overview");
      setItems(data || []);
    } catch (e) {
      setErr(formatApiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const located = items.filter((i) => i.last_flight?.latitude != null && i.last_flight?.longitude != null);
  const flown = items.filter((i) => i.last_flight);
  const needsAttention = flown.filter(
    (i) => (i.last_flight!.damage_severity && i.last_flight!.damage_severity !== "none") || i.last_flight!.failed_items > 0
  );

  const openAll = () => {
    if (located.length === 0) return;
    // Google Maps directions URL shows every pin as a waypoint.
    const pts = located.slice(0, 10).map((i) => `${i.last_flight!.latitude},${i.last_flight!.longitude}`);
    const url = pts.length === 1
      ? `https://www.google.com/maps?q=${pts[0]}`
      : `https://www.google.com/maps/dir/${pts.join("/")}`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.background }]} edges={["top"]} testID="fleet-map-screen">
      <View style={[styles.topBar, { backgroundColor: t.surface, borderBottomColor: t.border }]}>
        <Text style={[styles.h1, { color: t.text }]}>Fleet map</Text>
        <Text style={{ color: t.textSecondary, fontSize: 12, marginTop: 2 }}>Last known location of each drone setup</Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={palette.primary} /></View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        >
          {err ? <Text style={{ color: palette.danger, marginBottom: 12 }}>{err}</Text> : null}

          <View style={styles.statsRow}>
            <Stat t={t} value={items.length} label="Setups" />
            <Stat t={t} value={flown.length} label="Flown" />
            <Stat t={t} value={needsAttention.length} label="Need attention" color={needsAttention.length ? palette.danger : undefined} />
          </View>

          {located.length > 0 && (
            <TouchableOpacity testID="fleet-open-all" style={styles.allBtn} onPress={openAll}>
              <Feather name="map" size={18} color={palette.white} />
              <Text style={styles.allBtnText}>Open all locations in Maps</Text>
            </TouchableOpacity>
          )}

          {items.length === 0 ? (
            <View style={[styles.empty, { borderColor: t.border }]}>
              <Feather name="map-pin" size={40} color={t.textSecondary} />
              <Text style={{ color: t.textSecondary, marginTop: 12, textAlign: "center" }}>
                No checklists yet. Create one and log a flight with a GPS location to see it here.
              </Text>
            </View>
          ) : (
            items.map((i) => {
              const lf = i.last_flight;
              const hasLoc = lf?.latitude != null && lf?.longitude != null;
              const issue = lf && ((lf.damage_severity && lf.damage_severity !== "none") || lf.failed_items > 0);
              return (
                <TouchableOpacity
                  key={i.checklist_id}
                  testID={`fleet-item-${i.checklist_id}`}
                  style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}
                  onPress={() => (lf ? router.push(`/history/flight/${lf.id}`) : router.push(`/history/${i.checklist_id}`))}
                  activeOpacity={0.7}
                >
                  <View style={[styles.iconBox, { backgroundColor: droneTypeColor(i.drone_type) + "20" }]}>
                    <MaterialCommunityIcons name="quadcopter" size={22} color={droneTypeColor(i.drone_type)} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>{i.name}</Text>
                    <Text style={[styles.meta, { color: t.textSecondary }]}>
                      {droneTypeLabel(i.drone_type)} · {i.total_flights} flight{i.total_flights === 1 ? "" : "s"}
                    </Text>
                    {lf ? (
                      <>
                        <Text style={[styles.meta, { color: t.textSecondary }]} numberOfLines={1}>
                          <Feather name="map-pin" size={11} /> {lf.location_name || (hasLoc ? `${lf.latitude!.toFixed(4)}, ${lf.longitude!.toFixed(4)}` : "No location recorded")}
                        </Text>
                        <Text style={[styles.meta, { color: t.textSecondary }]}>
                          Last flown {(lf.completed_at || "").slice(0, 10)}{lf.operator_name ? ` by ${lf.operator_name}` : ""}
                        </Text>
                      </>
                    ) : (
                      <Text style={[styles.meta, { color: t.textSecondary }]}>Not flown yet</Text>
                    )}
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 8 }}>
                    {lf ? (
                      <View style={[styles.badge, { backgroundColor: (issue ? palette.danger : palette.success) + "20" }]}>
                        <Text style={{ fontSize: 11, fontWeight: "700", color: issue ? palette.danger : palette.success }}>
                          {issue ? "CHECK" : "OK"}
                        </Text>
                      </View>
                    ) : null}
                    {hasLoc ? (
                      <TouchableOpacity
                        testID={`fleet-open-map-${i.checklist_id}`}
                        onPress={() => openInMaps(lf!.latitude!, lf!.longitude!, lf!.location_name || i.name)}
                        style={styles.mapBtn}
                      >
                        <Feather name="navigation" size={16} color={palette.primary} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Stat({ t, value, label, color }: { t: any; value: number; label: string; color?: string }) {
  return (
    <View style={[styles.stat, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Text style={[styles.statValue, { color: color || t.text }]}>{value}</Text>
      <Text style={{ fontSize: 11, color: t.textSecondary, marginTop: 2 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: { padding: 16, borderBottomWidth: 0.5 },
  h1: { fontSize: 24, fontWeight: "700" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  statsRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  stat: { flex: 1, borderRadius: 12, borderWidth: 0.5, padding: 12, alignItems: "center" },
  statValue: { fontSize: 22, fontWeight: "700" },
  allBtn: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", backgroundColor: palette.primary, height: 46, borderRadius: 12, marginBottom: 12 },
  allBtnText: { color: palette.white, fontWeight: "600", fontSize: 14 },
  empty: { padding: 40, alignItems: "center", borderRadius: 12, borderWidth: 0.5, borderStyle: "dashed" },
  card: { flexDirection: "row", gap: 12, padding: 14, borderRadius: 12, borderWidth: 0.5, marginBottom: 10, alignItems: "flex-start" },
  iconBox: { width: 44, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 15, fontWeight: "700" },
  meta: { fontSize: 12, marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  mapBtn: { width: 34, height: 34, borderRadius: 8, backgroundColor: palette.primary + "12", alignItems: "center", justifyContent: "center" },
});
