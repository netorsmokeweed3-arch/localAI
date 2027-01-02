import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { DebateConfig } from "../types/chat";

interface Props {
  debate: DebateConfig;
  sending: boolean;
  onToggleAuto: () => void;
  onNextTurn: () => void;
  onStop: () => void;
}

export function DebateArenaView({
  debate,
  sending,
  onToggleAuto,
  onNextTurn,
  onStop,
}: Props) {
  const activeAgent =
    debate.agents[debate.activeAgentIndex % Math.max(1, debate.agents.length)];

  return (
    <View style={styles.bar}>
      <View style={styles.meta}>
        <Text numberOfLines={1} style={styles.topic}>
          {debate.topic.trim() || "Вільні дебати"}
        </Text>
        <Text style={styles.sub}>
          Хід: {activeAgent?.name ?? "Агент"} · {debate.turnCount}/{debate.maxTurns}
        </Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          onPress={onToggleAuto}
          style={[styles.btn, debate.autoRun && styles.btnActive]}
        >
          <Text style={styles.btnText}>{debate.autoRun ? "Пауза" : "Авто"}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onNextTurn}
          disabled={sending}
          style={[styles.btn, sending && styles.btnDisabled]}
        >
          <Text style={styles.btnText}>Хід</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onStop} style={[styles.btn, styles.btnStop]}>
          <Text style={styles.btnText}>Стоп</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(35, 22, 27, 0.9)",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  meta: { flex: 1, gap: 2 },
  topic: { color: "#fff", fontSize: 13, fontWeight: "700" },
  sub: { color: "#d5c2c7", fontSize: 11 },
  actions: { flexDirection: "row", gap: 6 },
  btn: {
    backgroundColor: "#38262d",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  btnActive: { backgroundColor: "#a82442" },
  btnStop: { backgroundColor: "#6e1c2b" },
  btnDisabled: { opacity: 0.45 },
  btnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
});