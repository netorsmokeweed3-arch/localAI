import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Image,
  Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppTheme } from "../theme/themes";
import { Attachment } from "../types/chat";

export type ComposerMode = "chat" | "code" | "plan" | "image";

const MODES: { id: ComposerMode; label: string; hint: string }[] = [
  { id: "chat", label: "Chat", hint: "Звичайний діалог" },
  { id: "code", label: "Code", hint: "Фокус на код і дебаг" },
  { id: "plan", label: "Plan", hint: "Структура і кроки перед дією" },
  { id: "image", label: "Image", hint: "Промпт/режим під картинки" },
];

interface ComposerDockProps {
  theme: AppTheme;
  value: string;
  onChangeText: (text: string) => void;
  onSend: (mode: ComposerMode) => void;
  sending: boolean;
  models: string[];
  selectedModel: string;
  onSelectModel: (model: string) => void;
  onRefreshModels: () => void;
  loadingModels: boolean;
  maxTokens: number;
  onChangeMaxTokens: (tokens: number) => void;
  attachments?: Attachment[];
  onPickImage?: () => void;
  onRemoveAttachment?: (id: string) => void;
}

export function ComposerDock({
  theme,
  value,
  onChangeText,
  onSend,
  sending,
  models,
  selectedModel,
  onSelectModel,
  onRefreshModels,
  loadingModels,
  maxTokens,
  onChangeMaxTokens,
  attachments = [],
  onPickImage,
  onRemoveAttachment,
}: ComposerDockProps) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<ComposerMode>("chat");
  const [openMenu, setOpenMenu] = useState<"mode" | "model" | null>(null);
  const [customModel, setCustomModel] = useState("");
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeModeMeta = MODES.find((m) => m.id === mode) ?? MODES[0];
  const activeModelLabel = selectedModel || "default";
  const modelList = models.length > 0 ? models : [activeModelLabel];
  const canSend = !sending && (Boolean(value.trim()) || attachments.length > 0);
  const bottomSafePad = Math.max(insets.bottom, 12) + 12;

  useEffect(() => {
    return () => {
      if (openTimerRef.current) {
        clearTimeout(openTimerRef.current);
      }
    };
  }, []);

  function openMenuSafely(target: "mode" | "model") {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }

    if (Keyboard.isVisible()) {
      Keyboard.dismiss();
      openTimerRef.current = setTimeout(() => {
        setOpenMenu(target);
      }, 120);
      return;
    }

    setOpenMenu(target);
  }

  function closeMenuSafely() {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    Keyboard.dismiss();
    setOpenMenu(null);
  }

  function applyCustomModel() {
    const trimmed = customModel.trim();
    if (!trimmed) return;
    onSelectModel(trimmed);
    setCustomModel("");
    closeMenuSafely();
  }

  return (
    <>
      <View
        style={[
          styles.dock,
          {
            backgroundColor: theme.glassBg,
            borderColor: theme.glassBorder,
          },
        ]}
      >
        {attachments.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.attachmentsRow}
          >
            {attachments.map((att) => (
              <View
                key={att.id}
                style={[styles.thumbWrap, { borderColor: theme.glassBorder }]}
              >
                <Image source={{ uri: att.uri }} style={styles.thumb} />
                {onRemoveAttachment ? (
                  <TouchableOpacity
                    onPress={() => onRemoveAttachment(att.id)}
                    style={styles.removeBtn}
                  >
                    <Text style={styles.removeText}>×</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}
          </ScrollView>
        ) : null}

        <TextInput
          style={[styles.input, { color: theme.text }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={
            mode === "image"
              ? "Опиши картинку для генерації..."
              : "Напиши запит..."
          }
          placeholderTextColor={theme.textMuted}
          editable={!sending}
          multiline
          autoCorrect={false}
          spellCheck={false}
          textAlignVertical="top"
        />

        <View style={styles.bottomRow}>
          <View style={styles.leftGroup}>
            <TouchableOpacity
              onPress={() => openMenuSafely("mode")}
              style={[
                styles.pill,
                {
                  backgroundColor: theme.inputBg,
                  borderColor: theme.glassBorder,
                },
              ]}
            >
              <Text style={[styles.pillText, { color: theme.text }]}>
                {activeModeMeta.label} ▾
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => openMenuSafely("model")}
              style={[
                styles.pill,
                styles.modelPill,
                {
                  backgroundColor: theme.inputBg,
                  borderColor: theme.glassBorder,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[styles.pillText, { color: theme.text }]}
              >
                {activeModelLabel} ▾
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.rightGroup}>
            <TouchableOpacity
              onPress={onPickImage}
              disabled={!onPickImage || sending}
              style={[
                styles.miniBtn,
                {
                  backgroundColor: theme.inputBg,
                  borderColor: theme.glassBorder,
                },
                !onPickImage && { opacity: 0.5 },
              ]}
            >
              <Text style={[styles.miniBtnText, { color: theme.text }]}>+</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onSend(mode)}
              disabled={!canSend}
              style={[
                styles.sendBtn,
                { backgroundColor: theme.accent },
                !canSend && { opacity: 0.55 },
              ]}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.sendArrow}>↑</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <Modal
        visible={openMenu !== null}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closeMenuSafely}
      >
        <View style={styles.flex1}>
          <Pressable
            style={[styles.backdrop, { paddingBottom: bottomSafePad }]}
            onPress={closeMenuSafely}
          >
            <Pressable
              style={[
                styles.popover,
                {
                  backgroundColor: theme.bgGradient[0],
                  borderColor: theme.glassBorder,
                },
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              {openMenu === "mode" ? (
                <>
                  <Text style={[styles.popTitle, { color: theme.text }]}>
                    Режим роботи
                  </Text>
                  {MODES.map((item) => {
                    const active = item.id === mode;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => {
                          setMode(item.id);
                          closeMenuSafely();
                        }}
                        style={[
                          styles.popItem,
                          {
                            borderColor: active ? theme.accent : theme.glassBorder,
                            backgroundColor: active ? theme.inputBg : "transparent",
                          },
                        ]}
                      >
                        <View>
                          <Text style={[styles.popLabel, { color: theme.text }]}>
                            {item.label}
                          </Text>
                          <Text style={[styles.popHint, { color: theme.textMuted }]}>
                            {item.hint}
                          </Text>
                        </View>
                        {active ? (
                          <Text style={{ color: theme.accent, fontWeight: "700" }}>
                            ✓
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </>
              ) : (
                <>
                  <View style={styles.popHeader}>
                    <Text style={[styles.popTitle, { color: theme.text }]}>
                      Модель та ліміт
                    </Text>
                    <TouchableOpacity onPress={onRefreshModels}>
                      <Text style={{ color: theme.accent, fontWeight: "600" }}>
                        {loadingModels ? "Оновлення…" : "Оновити ↻"}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <ScrollView style={styles.popList} keyboardShouldPersistTaps="handled">
                    {modelList.map((m) => {
                      const active = m === activeModelLabel;
                      return (
                        <TouchableOpacity
                          key={m}
                          onPress={() => {
                            onSelectModel(m);
                            closeMenuSafely();
                          }}
                          style={[
                            styles.popItem,
                            {
                              borderColor: active ? theme.accent : theme.glassBorder,
                              backgroundColor: active ? theme.inputBg : "transparent",
                            },
                          ]}
                        >
                          <Text
                            numberOfLines={1}
                            style={[styles.popLabel, { color: theme.text }]}
                          >
                            {m}
                          </Text>
                          {active ? (
                            <Text style={{ color: theme.accent, fontWeight: "700" }}>
                              ✓
                            </Text>
                          ) : null}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <View style={styles.customRow}>
                    <TextInput
                      style={[
                        styles.customInput,
                        {
                          color: theme.text,
                          borderColor: theme.glassBorder,
                          backgroundColor: theme.inputBg,
                        },
                      ]}
                      value={customModel}
                      onChangeText={setCustomModel}
                      placeholder="Вписати назву моделі вручну…"
                      placeholderTextColor={theme.textMuted}
                      onSubmitEditing={applyCustomModel}
                    />
                    <TouchableOpacity
                      onPress={applyCustomModel}
                      style={[styles.applyBtn, { backgroundColor: theme.accent }]}
                    >
                      <Text style={styles.applyText}>OK</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.tokensRow}>
                    {[256, 512, 1024, 2048].map((t) => {
                      const active = maxTokens === t;
                      return (
                        <TouchableOpacity
                          key={t}
                          onPress={() => onChangeMaxTokens(t)}
                          style={[
                            styles.tokenChip,
                            {
                              borderColor: active ? theme.accent : theme.glassBorder,
                              backgroundColor: active ? theme.accent : theme.inputBg,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              color: active ? "#fff" : theme.text,
                              fontSize: 12,
                              fontWeight: "600",
                            }}
                          >
                            {t}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
            </Pressable>
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  dock: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 8,
    overflow: "hidden",
  },
  attachmentsRow: {
    gap: 8,
    paddingBottom: 2,
  },
  thumbWrap: {
    width: 54,
    height: 54,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
  },
  thumb: {
    width: "100%",
    height: "100%",
  },
  removeBtn: {
    position: "absolute",
    top: 2,
    right: 2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  removeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 14,
  },
  input: {
    fontSize: 15,
    lineHeight: 20,
    minHeight: 42,
    maxHeight: 120,
    padding: 0,
    includeFontPadding: false,
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  leftGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  rightGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  pill: {
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  modelPill: {
    maxWidth: 150,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "600",
  },
  miniBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  miniBtnText: {
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 20,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  sendArrow: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 20,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  popover: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    maxHeight: "78%",
  },
  popHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  popTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  popList: {
    maxHeight: 220,
  },
  popItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
  },
  popLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  popHint: {
    fontSize: 12,
    marginTop: 2,
  },
  customRow: {
    flexDirection: "row",
    gap: 8,
  },
  customInput: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  applyBtn: {
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  applyText: {
    color: "#fff",
    fontWeight: "700",
  },
  tokensRow: {
    flexDirection: "row",
    gap: 6,
  },
  tokenChip: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 7,
    alignItems: "center",
  },
});