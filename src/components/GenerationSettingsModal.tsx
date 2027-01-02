import React, { useEffect, useState } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Keyboard,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ChatMode,
  ChatThread,
  DebateAgentConfig,
  DebateConfig,
  GenerationParams,
} from "../types/chat";
import { createDefaultDebateConfig } from "../services/debateRunner";

interface Props {
  visible: boolean;
  onClose: () => void;
  thread: ChatThread | null;
  models: string[];
  onSave: (patch: {
    mode: ChatMode;
    systemPrompt: string;
    params: GenerationParams;
    debate: DebateConfig;
  }) => void;
}

function numOrUndef(v: string): number | undefined {
  const clean = v.trim().replace(",", ".");
  if (!clean) return undefined;
  const n = Number(clean);
  return Number.isFinite(n) ? n : undefined;
}

function Field({
  label,
  value,
  placeholder,
  onChangeText,
  multiline = false,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (t: string) => void;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#888"
        multiline={multiline}
        style={[styles.input, multiline && styles.multiline]}
      />
    </View>
  );
}

function ParamsEditor({
  params,
  onChange,
}: {
  params: GenerationParams;
  onChange: (next: GenerationParams) => void;
}) {
  return (
    <View style={styles.paramsGrid}>
      <View style={styles.row2}>
        <Field
          label="Temperature"
          value={params.temperature !== undefined ? String(params.temperature) : ""}
          placeholder="0.7"
          onChangeText={(t) => onChange({ ...params, temperature: numOrUndef(t) })}
        />
        <Field
          label="Top P"
          value={params.topP !== undefined ? String(params.topP) : ""}
          placeholder="0.9"
          onChangeText={(t) => onChange({ ...params, topP: numOrUndef(t) })}
        />
      </View>
      <View style={styles.row2}>
        <Field
          label="Top K"
          value={params.topK !== undefined ? String(params.topK) : ""}
          placeholder="40"
          onChangeText={(t) => onChange({ ...params, topK: numOrUndef(t) })}
        />
        <Field
          label="Min P"
          value={params.minP !== undefined ? String(params.minP) : ""}
          placeholder="0.05"
          onChangeText={(t) => onChange({ ...params, minP: numOrUndef(t) })}
        />
      </View>
      <View style={styles.row2}>
        <Field
          label="Repeat Penalty"
          value={params.repeatPenalty !== undefined ? String(params.repeatPenalty) : ""}
          placeholder="1.1"
          onChangeText={(t) => onChange({ ...params, repeatPenalty: numOrUndef(t) })}
        />
        <Field
          label="Max Tokens"
          value={params.maxTokens !== undefined ? String(params.maxTokens) : ""}
          placeholder="512"
          onChangeText={(t) => onChange({ ...params, maxTokens: numOrUndef(t) })}
        />
      </View>
      <View style={styles.row2}>
        <Field
          label="Presence Penalty"
          value={params.presencePenalty !== undefined ? String(params.presencePenalty) : ""}
          placeholder="0"
          onChangeText={(t) => onChange({ ...params, presencePenalty: numOrUndef(t) })}
        />
        <Field
          label="Frequency Penalty"
          value={params.frequencyPenalty !== undefined ? String(params.frequencyPenalty) : ""}
          placeholder="0"
          onChangeText={(t) => onChange({ ...params, frequencyPenalty: numOrUndef(t) })}
        />
      </View>
      <View style={styles.row2}>
        <Field
          label="Seed"
          value={typeof params.seed === "number" ? String(params.seed) : ""}
          placeholder="random"
          onChangeText={(t) => {
            const n = numOrUndef(t);
            onChange({ ...params, seed: n !== undefined ? Math.trunc(n) : null });
          }}
        />
        <Field
          label="Stop (через кому)"
          value={(params.stop ?? []).join(", ")}
          placeholder="USER:, ###"
          onChangeText={(t) =>
            onChange({
              ...params,
              stop: t
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
        />
      </View>
    </View>
  );
}

export function GenerationSettingsModal({
  visible,
  onClose,
  thread,
  models,
  onSave,
}: Props) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<ChatMode>("chat");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [paramsOpen, setParamsOpen] = useState(true);
  const [params, setParams] = useState<GenerationParams>({});
  const [debate, setDebate] = useState<DebateConfig>(createDefaultDebateConfig(""));
  const [expandedAgents, setExpandedAgents] = useState<Record<string, boolean>>({});
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!thread) return;
    setMode(thread.mode ?? "chat");
    setSystemPrompt(thread.systemPrompt ?? "");
    setParams(thread.params ?? { maxTokens: 512 });
    setDebate(thread.debate ?? createDefaultDebateConfig(""));
  }, [thread, visible]);

  useEffect(() => {
    if (!visible) {
      setKeyboardHeight(0);
      return;
    }

    const showEvent =
      Platform.OS === "ios" ? "keyboardWillChangeFrame" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e.endCoordinates?.height ?? 0;
      setKeyboardHeight(Platform.OS === "ios" ? Math.max(0, h - insets.bottom) : h);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible, insets.bottom]);

  function updateAgent(id: string, patch: Partial<DebateAgentConfig>) {
    setDebate((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  }

  function addAgent() {
    setDebate((prev) => {
      if (prev.agents.length >= 4) return prev;
      const idx = prev.agents.length + 1;
      return {
        ...prev,
        agents: [
          ...prev.agents,
          {
            id: `agent_${Date.now()}`,
            name: `Агент ${idx}`,
            role: "Модератор / критик",
            systemPrompt: "Підсумовуй аргументи обох сторін і став гострі питання.",
            model: "",
            paramsOverride: {},
          },
        ],
      };
    });
  }

  function removeAgent(id: string) {
    setDebate((prev) => {
      if (prev.agents.length <= 2) return prev;
      return {
        ...prev,
        agents: prev.agents.filter((a) => a.id !== id),
        activeAgentIndex: 0,
      };
    });
  }

  function handleSave() {
    Keyboard.dismiss();
    onSave({ mode, systemPrompt, params, debate });
    onClose();
  }

  const bottomSafePad = Math.max(insets.bottom, 14);
  const keyboardOpen = keyboardHeight > 0;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            keyboardOpen && { maxHeight: "98%" },
          ]}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Налаштування чату</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeTap}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.modeRow}>
            <TouchableOpacity
              onPress={() => setMode("chat")}
              style={[styles.modeChip, mode === "chat" && styles.modeChipActive]}
            >
              <Text style={styles.modeText}>Звичайний чат</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setMode("debate")}
              style={[styles.modeChip, mode === "debate" && styles.modeChipActive]}
            >
              <Text style={styles.modeText}>Дебати агентів</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            nestedScrollEnabled
            contentContainerStyle={[
              styles.body,
              {
                paddingBottom: keyboardOpen
                  ? keyboardHeight + bottomSafePad + 220
                  : bottomSafePad + 24,
              },
            ]}
          >
            {mode === "chat" ? (
              <>
                <Field
                  label="Системний промпт"
                  value={systemPrompt}
                  placeholder="Роль або інструкція для моделі..."
                  onChangeText={setSystemPrompt}
                  multiline
                />

                <TouchableOpacity
                  onPress={() => setParamsOpen((v) => !v)}
                  style={styles.collapseBtn}
                >
                  <Text style={styles.collapseText}>
                    {paramsOpen ? "▾ Параметри генерації" : "▸ Параметри генерації"}
                  </Text>
                </TouchableOpacity>

                {paramsOpen ? <ParamsEditor params={params} onChange={setParams} /> : null}
              </>
            ) : (
              <>
                <Field
                  label="Тема спору / діалогу (можна залишити порожньою)"
                  value={debate.topic}
                  placeholder="Наприклад: Чи виправдані локальні LLM на одному GPU?"
                  onChangeText={(t) => setDebate((d) => ({ ...d, topic: t }))}
                />
                <Field
                  label="Максимум ходів"
                  value={String(debate.maxTurns)}
                  placeholder="8"
                  onChangeText={(t) => {
                    const n = numOrUndef(t);
                    setDebate((d) => ({ ...d, maxTurns: n ? Math.max(1, Math.trunc(n)) : 8 }));
                  }}
                />

                <View style={styles.agentsHeader}>
                  <Text style={styles.sectionTitle}>Агенти ({debate.agents.length})</Text>
                  <TouchableOpacity onPress={addAgent} style={styles.smallBtn}>
                    <Text style={styles.smallBtnText}>+ Агент</Text>
                  </TouchableOpacity>
                </View>

                {debate.agents.map((agent) => {
                  const isOpen = Boolean(expandedAgents[agent.id]);
                  return (
                    <View key={agent.id} style={styles.agentCard}>
                      <View style={styles.agentTopRow}>
                        <Text style={styles.agentCardTitle}>{agent.name || "Агент"}</Text>
                        {debate.agents.length > 2 ? (
                          <TouchableOpacity
                            onPress={() => removeAgent(agent.id)}
                            style={styles.removeBtn}
                          >
                            <Text style={styles.removeBtnText}>Видалити</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>

                      <View style={styles.row2}>
                        <Field
                          label="Ім'я"
                          value={agent.name}
                          placeholder="Агент"
                          onChangeText={(t) => updateAgent(agent.id, { name: t })}
                        />
                        <Field
                          label="Роль"
                          value={agent.role}
                          placeholder="Роль"
                          onChangeText={(t) => updateAgent(agent.id, { role: t })}
                        />
                      </View>

                      <Field
                        label="Модель агента (порожньо = поточна активна)"
                        value={agent.model ?? ""}
                        placeholder="Наприклад: gemma-4-26B або gpt-..."
                        onChangeText={(t) => updateAgent(agent.id, { model: t })}
                      />

                      {models.length > 0 ? (
                        <ScrollView
                          horizontal
                          keyboardShouldPersistTaps="handled"
                          showsHorizontalScrollIndicator={false}
                          style={styles.modelsRow}
                        >
                          <TouchableOpacity
                            onPress={() => updateAgent(agent.id, { model: "" })}
                            style={[
                              styles.modelChip,
                              !(agent.model || "").trim() && styles.modeChipActive,
                            ]}
                          >
                            <Text style={styles.modelChipText}>Авто / поточна</Text>
                          </TouchableOpacity>
                          {models.map((m) => {
                            const active = (agent.model || "") === m;
                            return (
                              <TouchableOpacity
                                key={m}
                                onPress={() => updateAgent(agent.id, { model: active ? "" : m })}
                                style={[styles.modelChip, active && styles.modeChipActive]}
                              >
                                <Text style={styles.modelChipText}>{m}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                      ) : null}

                      <Field
                        label="Системний промпт агента"
                        value={agent.systemPrompt}
                        placeholder="Інструкція персонажа..."
                        onChangeText={(t) => updateAgent(agent.id, { systemPrompt: t })}
                        multiline
                      />

                      <TouchableOpacity
                        onPress={() =>
                          setExpandedAgents((prev) => ({ ...prev, [agent.id]: !isOpen }))
                        }
                        style={styles.collapseBtn}
                      >
                        <Text style={styles.collapseText}>
                          {isOpen ? "▾ Перевизначити параметри" : "▸ Перевизначити параметри"}
                        </Text>
                      </TouchableOpacity>

                      {isOpen ? (
                        <ParamsEditor
                          params={agent.paramsOverride ?? {}}
                          onChange={(nextOverride) =>
                            updateAgent(agent.id, { paramsOverride: nextOverride })
                          }
                        />
                      ) : null}
                    </View>
                  );
                })}
              </>
            )}
          </ScrollView>

          {!keyboardOpen ? (
            <View style={[styles.footer, { paddingBottom: bottomSafePad }]}>
              <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
                <Text style={styles.saveText}>Зберегти для цього чату</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "92%",
    backgroundColor: "#1b1416",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: "#fff", fontSize: 17, fontWeight: "700" },
  closeTap: { padding: 4 },
  closeBtn: { color: "#ccc", fontSize: 18 },
  modeRow: { flexDirection: "row", gap: 8 },
  modeChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "#2b2024",
    alignItems: "center",
  },
  modeChipActive: { backgroundColor: "#a82442" },
  modeText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  body: { gap: 10 },
  paramsGrid: { gap: 8 },
  row2: { flexDirection: "row", gap: 8 },
  field: { flex: 1, gap: 4 },
  label: { color: "#d6c8cc", fontSize: 12, fontWeight: "600" },
  input: {
    backgroundColor: "#261c20",
    color: "#fff",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    borderWidth: 1,
    borderColor: "#3d2d33",
  },
  multiline: { minHeight: 74, textAlignVertical: "top" },
  collapseBtn: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: "#261c20",
    borderRadius: 10,
  },
  collapseText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  agentsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  sectionTitle: { color: "#fff", fontSize: 14, fontWeight: "700" },
  smallBtn: {
    backgroundColor: "#a82442",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  smallBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  agentCard: {
    backgroundColor: "#22181c",
    borderRadius: 14,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: "#3a2a30",
  },
  agentTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  agentCardTitle: { color: "#fff", fontSize: 13, fontWeight: "700" },
  removeBtn: { backgroundColor: "#5c1b29", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7 },
  removeBtnText: { color: "#ffd6de", fontSize: 11, fontWeight: "600" },
  modelsRow: { flexDirection: "row" },
  modelChip: {
    backgroundColor: "#2f2328",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    marginRight: 6,
  },
  modelChipText: { color: "#eee", fontSize: 11 },
  footer: { paddingTop: 4 },
  saveBtn: {
    backgroundColor: "#c82d52",
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  saveText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});