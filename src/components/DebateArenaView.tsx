import React from "react";
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from "react-native";
import { DebateConfig } from "../types/chat";

interface Props {
  debate: DebateConfig;
  sending: boolean;
  models: string[];
  fallbackModel: string;
  onToggleAuto: () => void;
  onNextTurn: () => void;
  onStop: () => void;
  onSelectAgentModel: (agentId: string, model: string) => void;
}

export function DebateArenaView({
  debate,
  sending,
  models,
  fallbackModel,
  onToggleAuto,
  onNextTurn,
  onStop,
  onSelectAgentModel,
}: Props) {
  const safeIndex =
    debate.agents.length > 0 ? debate.activeAgentIndex % debate.agents.length : 0;
  const activeAgent = debate.agents[safeIndex];

  const modelCandidates = Array.from(
    new Set(
      [
        "",
        ...(fallbackModel ? [fallbackModel] : []),
        ...(activeAgent?.model ? [activeAgent.model] : []),
        ...models,
      ].filter((m) => m !== undefined)
    )
  );

  return (
    <View style={styles.wrap}>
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

      {activeAgent ? (
        <View style={styles.modelsBlock}>
          <Text numberOfLines={1} style={styles.modelCaption}>
            {activeAgent.name}: {(activeAgent.model || "").trim() || `авто (${fallbackModel || "default"})`}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {modelCandidates.map((m) => {
              const selected = (activeAgent.model || "") === m;
              return (
                <TouchableOpacity
                  key={m || "__auto__"}
                  onPress={() => onSelectAgentModel(activeAgent.id, m)}
                  style={[styles.chip, selected && styles.chipActive]}
                >
                  <Text numberOfLines={1} style={styles.chipText}>
                    {m === "" ? "Авто" : m}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: "rgba(35, 22, 27, 0.92)",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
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
  modelsBlock: { gap: 5 },
  modelCaption: { color: "#e5d4d9", fontSize: 11, fontWeight: "600" },
  chip: {
    backgroundColor: "#2b1d22",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    marginRight: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  chipActive: {
    backgroundColor: "#a82442",
    borderColor: "#d94667",
  },
  chipText: { color: "#fff", fontSize: 11, fontWeight: "600" },
});