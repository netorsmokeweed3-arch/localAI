import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  FlatList,
  StyleSheet,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Clipboard,
  Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppTheme, PATTERNS, PatternId, THEMES, ThemeId } from "../theme/themes";
import { ChatThread } from "../types/chat";

interface SidebarDrawerProps {
  visible: boolean;
  onClose: () => void;
  theme: AppTheme;
  themeId: ThemeId;
  patternId: PatternId;
  onSelectTheme: (id: ThemeId) => void;
  onSelectPattern: (id: PatternId) => void;
  threads: ChatThread[];
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onCreateThread: () => void;
  onDeleteThread: (id: string) => void;
  onTogglePinThread: (id: string) => void;
  baseUrl: string;
  token: string;
  maxTokens: number;
  onChangeBaseUrl: (v: string) => void;
  onChangeToken: (v: string) => void;
  onChangeMaxTokens: (v: number) => void;
  onExportActiveThread: () => void;
}

const SCREEN_WIDTH = Dimensions.get("window").width;
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.82, 340);

const SURFACE_OVERRIDE: Record<
  ThemeId,
  {
    drawer: string;
    modal: string;
    scrim: string;
    chipBg: string;
    inputSurface: string;
    chipActiveText: string;
  }
> = {
  crimsonGlass: {
    drawer: "rgba(32, 10, 18, 0.84)",
    modal: "rgba(44, 14, 25, 0.88)",
    scrim: "rgba(0, 0, 0, 0.46)",
    chipBg: "rgba(255, 255, 255, 0.08)",
    inputSurface: "rgba(48, 12, 23, 0.72)",
    chipActiveText: "#FFF5F8",
  },
  obsidianViolet: {
    drawer: "rgba(20, 14, 38, 0.84)",
    modal: "rgba(29, 20, 54, 0.88)",
    scrim: "rgba(0, 0, 0, 0.46)",
    chipBg: "rgba(255, 255, 255, 0.08)",
    inputSurface: "rgba(18, 16, 42, 0.76)",
    chipActiveText: "#F5F3FF",
  },
  roseQuartz: {
    drawer: "rgba(232, 206, 194, 0.90)",
    modal: "rgba(239, 217, 206, 0.94)",
    scrim: "rgba(36, 18, 24, 0.28)",
    chipBg: "rgba(218, 184, 170, 0.46)",
    inputSurface: "rgba(214, 178, 164, 0.52)",
    chipActiveText: "#FFF7FA",
  },
  emeraldGold: {
    drawer: "rgba(15, 36, 28, 0.84)",
    modal: "rgba(22, 46, 35, 0.88)",
    scrim: "rgba(0, 0, 0, 0.44)",
    chipBg: "rgba(234, 179, 8, 0.12)",
    inputSurface: "rgba(234, 179, 8, 0.12)",
    chipActiveText: "#0B1912",
  },
  arcticCyan: {
    drawer: "rgba(13, 35, 50, 0.84)",
    modal: "rgba(19, 47, 66, 0.88)",
    scrim: "rgba(0, 0, 0, 0.44)",
    chipBg: "rgba(34, 211, 238, 0.12)",
    inputSurface: "rgba(34, 211, 238, 0.12)",
    chipActiveText: "#051924",
  },
  matrixRain: {
    drawer: "rgba(10, 26, 16, 0.85)",
    modal: "rgba(16, 37, 23, 0.89)",
    scrim: "rgba(0, 0, 0, 0.48)",
    chipBg: "rgba(34, 197, 94, 0.12)",
    inputSurface: "rgba(34, 197, 94, 0.12)",
    chipActiveText: "#05170B",
  },
  nocturneChampagne: {
    drawer: "rgba(26, 17, 36, 0.86)",
    modal: "rgba(38, 25, 50, 0.90)",
    scrim: "rgba(0, 0, 0, 0.48)",
    chipBg: "rgba(229, 184, 122, 0.13)",
    inputSurface: "rgba(229, 184, 122, 0.13)",
    chipActiveText: "#1A1124",
  },
  glacierDune: {
    drawer: "rgba(18, 28, 36, 0.86)",
    modal: "rgba(27, 39, 49, 0.90)",
    scrim: "rgba(0, 0, 0, 0.46)",
    chipBg: "rgba(226, 176, 107, 0.13)",
    inputSurface: "rgba(226, 176, 107, 0.13)",
    chipActiveText: "#0C1821",
  },
  bronzeCipher: {
    drawer: "rgba(26, 17, 11, 0.86)",
    modal: "rgba(38, 25, 16, 0.90)",
    scrim: "rgba(0, 0, 0, 0.50)",
    chipBg: "rgba(245, 158, 11, 0.14)",
    inputSurface: "rgba(245, 158, 11, 0.14)",
    chipActiveText: "#1A1008",
  },
};

export function SidebarDrawer({
  visible,
  onClose,
  theme,
  themeId,
  patternId,
  onSelectTheme,
  onSelectPattern,
  threads,
  activeThreadId,
  onSelectThread,
  onCreateThread,
  onDeleteThread,
  onTogglePinThread,
  baseUrl,
  token,
  maxTokens,
  onChangeBaseUrl,
  onChangeToken,
  onChangeMaxTokens,
  onExportActiveThread,
}: SidebarDrawerProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mounted, setMounted] = useState(visible);
  const [draftUrl, setDraftUrl] = useState(baseUrl);
  const [draftToken, setDraftToken] = useState(token);

  const searchInputRef = useRef<TextInput>(null);
  const urlInputRef = useRef<TextInput>(null);
  const tokenInputRef = useRef<TextInput>(null);
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;

  function dismissKeyboard() {
    searchInputRef.current?.blur();
    urlInputRef.current?.blur();
    tokenInputRef.current?.blur();
    Keyboard.dismiss();
  }

  function commitGatewayFields(nextUrl = draftUrl, nextToken = draftToken) {
    const cleanUrl = nextUrl.trim();
    const cleanToken = nextToken.trim();
    if (cleanUrl !== baseUrl) onChangeBaseUrl(cleanUrl);
    if (cleanToken !== token) onChangeToken(cleanToken);
  }

  function closeSettings() {
    commitGatewayFields();
    dismissKeyboard();
    setSettingsOpen(false);
  }

  function closeDrawer() {
    if (settingsOpen) {
      commitGatewayFields();
    }
    dismissKeyboard();
    setSettingsOpen(false);
    onClose();
  }

  useEffect(() => {
    if (settingsOpen) {
      setDraftUrl(baseUrl);
      setDraftToken(token);
    }
  }, [settingsOpen, baseUrl, token]);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: 210,
        useNativeDriver: true,
      }).start();
    } else {
      dismissKeyboard();
      Animated.timing(progress, {
        toValue: 0,
        duration: 170,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, progress]);

  const filteredThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...threads].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return b.updatedAt - a.updatedAt;
    });
    if (!q) return sorted;
    return sorted.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [threads, query]);

  if (!mounted) return null;

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-DRAWER_WIDTH, 0],
  });

  const surfaces = SURFACE_OVERRIDE[theme.id] ?? {
    drawer: theme.drawerSurface,
    modal: theme.modalSurface,
    scrim: theme.isDark ? "rgba(0, 0, 0, 0.46)" : "rgba(36, 18, 24, 0.26)",
    chipBg: theme.inputBg,
    inputSurface: theme.inputBg,
    chipActiveText: "#FFFFFF",
  };

  async function handlePasteUrl() {
    dismissKeyboard();
    try {
      const text = await Clipboard.getString();
      const raw = (text ?? "").trim();
      if (!raw) return;
      const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      setDraftUrl(normalized);
      onChangeBaseUrl(normalized);
    } catch {
      // ігноруємо помилку доступу до буфера
    }
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Затемнення фону поза сайдбаром */}
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity: progress }]}
        pointerEvents={visible ? "auto" : "none"}
      >
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: surfaces.scrim }]}
          onPress={closeDrawer}
        />
      </Animated.View>

      {/* Виїзне меню */}
      <Animated.View
        onTouchStart={(e) => {
          const target = e.target;
          if (
            target !== searchInputRef.current &&
            target !== urlInputRef.current &&
            target !== tokenInputRef.current
          ) {
            Keyboard.dismiss();
          }
        }}
        style={[
          styles.drawerWrap,
          {
            width: DRAWER_WIDTH,
            backgroundColor: surfaces.drawer,
            borderRightColor: theme.glassBorder,
            paddingTop: insets.top + 14,
            paddingBottom: insets.bottom + 14,
            transform: [{ translateX }],
          },
        ]}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.drawerTitle, { color: theme.text }]}>Чати</Text>
          <TouchableOpacity
            onPress={() => {
              dismissKeyboard();
              setSettingsOpen(true);
            }}
            style={[
              styles.gearBtn,
              {
                borderColor: theme.glassBorder,
                backgroundColor: surfaces.chipBg,
              },
            ]}
          >
            <Text style={[styles.gearText, { color: theme.text }]}>⚙</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => {
            dismissKeyboard();
            onCreateThread();
            closeDrawer();
          }}
          style={[styles.newChatBtn, { backgroundColor: theme.accent }]}
        >
          <Text
            style={[styles.newChatText, { color: surfaces.chipActiveText }]}
          >
            + Новий чат
          </Text>
        </TouchableOpacity>

        <TextInput
          ref={searchInputRef}
          value={query}
          onChangeText={setQuery}
          placeholder="Пошук в історії..."
          placeholderTextColor={theme.textMuted}
          style={[
            styles.searchInput,
            {
              color: theme.text,
              borderColor: theme.glassBorder,
              backgroundColor: surfaces.inputSurface,
            },
          ]}
        />

        <FlatList
          data={filteredThreads}
          keyExtractor={(item) => item.id}
          style={styles.threadList}
          contentContainerStyle={{ gap: 6 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onScrollBeginDrag={dismissKeyboard}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: theme.textMuted }]}>
              Чати не знайдено
            </Text>
          }
          renderItem={({ item }) => {
            const active = item.id === activeThreadId;
            return (
              <TouchableOpacity
                onPress={() => {
                  dismissKeyboard();
                  onSelectThread(item.id);
                  closeDrawer();
                }}
                style={[
                  styles.threadItem,
                  {
                    borderColor: active ? theme.accent : theme.glassBorder,
                    backgroundColor: active ? theme.userBubble : surfaces.chipBg,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={[styles.threadTitle, { color: theme.text }]}
                  >
                    {item.pinned ? "📌 " : ""}
                    {item.title || "Новий чат"}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.threadMeta, { color: theme.textMuted }]}
                  >
                    {item.messages.length} повідомлень
                  </Text>
                </View>

                <View style={styles.threadActions}>
                  <TouchableOpacity
                    onPress={() => {
                      dismissKeyboard();
                      onTogglePinThread(item.id);
                    }}
                    hitSlop={8}
                  >
                    <Text style={{ color: theme.textMuted, fontSize: 14 }}>
                      {item.pinned ? "★" : "☆"}
                    </Text>
                  </TouchableOpacity>
                  {threads.length > 1 && (
                    <TouchableOpacity
                      onPress={() => {
                        dismissKeyboard();
                        onDeleteThread(item.id);
                      }}
                      hitSlop={8}
                    >
                      <Text style={{ color: theme.danger, fontSize: 14 }}>
                        ✕
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      </Animated.View>

      {/* Модальне вікно налаштувань по шестерні */}
      <Modal
        visible={settingsOpen}
        transparent
        animationType="fade"
        onRequestClose={closeSettings}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={closeSettings} />
            <View
              onTouchStart={(e) => {
                const target = e.target;
                if (
                  target !== urlInputRef.current &&
                  target !== tokenInputRef.current
                ) {
                  Keyboard.dismiss();
                }
              }}
              style={[
                styles.settingsCard,
                {
                  backgroundColor: surfaces.modal,
                  borderColor: theme.glassBorder,
                },
              ]}
            >
              <View style={styles.headerRow}>
                <Text style={[styles.settingsTitle, { color: theme.text }]}>
                  Налаштування
                </Text>
                <TouchableOpacity onPress={closeSettings} hitSlop={10}>
                  <Text style={{ color: theme.textMuted, fontSize: 18 }}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                onScrollBeginDrag={dismissKeyboard}
                contentContainerStyle={{ gap: 14, paddingBottom: 18 }}
              >
                <View style={styles.section}>
                  <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
                    ШЛЮЗ І ТОКЕНИ
                  </Text>
                  <TextInput
                    ref={urlInputRef}
                    value={draftUrl}
                    onChangeText={setDraftUrl}
                    onBlur={() => commitGatewayFields(draftUrl, draftToken)}
                    onSubmitEditing={() => commitGatewayFields(draftUrl, draftToken)}
                    placeholder="Порожньо — вставте URL тунелю"
                    placeholderTextColor={theme.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.miniInput,
                      {
                        color: theme.text,
                        borderColor: theme.glassBorder,
                        backgroundColor: surfaces.inputSurface,
                      },
                    ]}
                  />
                  <View style={styles.quickRow}>
                    <TouchableOpacity
                      onPress={handlePasteUrl}
                      style={[
                        styles.quickBtn,
                        {
                          borderColor: theme.glassBorder,
                          backgroundColor: surfaces.chipBg,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: theme.text }]}>
                        Вставити лінк
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        dismissKeyboard();
                        setDraftUrl("");
                        onChangeBaseUrl("");
                      }}
                      style={[
                        styles.quickBtn,
                        {
                          borderColor: theme.glassBorder,
                          backgroundColor: surfaces.chipBg,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: theme.text }]}>
                        Очистити
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <TextInput
                    ref={tokenInputRef}
                    value={draftToken}
                    onChangeText={setDraftToken}
                    onBlur={() => commitGatewayFields(draftUrl, draftToken)}
                    onSubmitEditing={() => commitGatewayFields(draftUrl, draftToken)}
                    placeholder="Bearer token"
                    placeholderTextColor={theme.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry
                    style={[
                      styles.miniInput,
                      {
                        color: theme.text,
                        borderColor: theme.glassBorder,
                        backgroundColor: surfaces.inputSurface,
                      },
                    ]}
                  />
                  <View style={styles.wrapChips}>
                    {[256, 512, 1024].map((n) => {
                      const active = maxTokens === n;
                      return (
                        <TouchableOpacity
                          key={n}
                          onPress={() => {
                            dismissKeyboard();
                            onChangeMaxTokens(n);
                          }}
                          style={[
                            styles.chip,
                            {
                              borderColor: active
                                ? theme.accent
                                : theme.glassBorder,
                              backgroundColor: active
                                ? theme.accent
                                : surfaces.chipBg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              {
                                color: active
                                  ? surfaces.chipActiveText
                                  : theme.text,
                              },
                            ]}
                          >
                            {n} tok
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    dismissKeyboard();
                    onExportActiveThread();
                  }}
                  style={[
                    styles.exportBtn,
                    {
                      borderColor: theme.glassBorder,
                      backgroundColor: surfaces.chipBg,
                    },
                  ]}
                >
                  <Text style={[styles.chipText, { color: theme.text }]}>
                    Копіювати поточний чат (.md)
                  </Text>
                </TouchableOpacity>

                <View style={styles.section}>
                  <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
                    ТЕМА
                  </Text>
                  <View style={styles.wrapChips}>
                    {(Object.keys(THEMES) as ThemeId[]).map((id) => {
                      const active = id === themeId;
                      return (
                        <TouchableOpacity
                          key={id}
                          onPress={() => {
                            dismissKeyboard();
                            onSelectTheme(id);
                          }}
                          style={[
                            styles.chip,
                            {
                              borderColor: active
                                ? theme.accent
                                : theme.glassBorder,
                              backgroundColor: active
                                ? theme.accent
                                : surfaces.chipBg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              {
                                color: active
                                  ? surfaces.chipActiveText
                                  : theme.text,
                              },
                            ]}
                          >
                            {THEMES[id].label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.section}>
                  <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
                    ВІЗЕРУНОК ФОНУ
                  </Text>
                  <View style={styles.wrapChips}>
                    {PATTERNS.map((p) => {
                      const active = p.id === patternId;
                      return (
                        <TouchableOpacity
                          key={p.id}
                          onPress={() => {
                            dismissKeyboard();
                            onSelectPattern(p.id);
                          }}
                          style={[
                            styles.chip,
                            {
                              borderColor: active
                                ? theme.accent
                                : theme.glassBorder,
                              backgroundColor: active
                                ? theme.accent
                                : surfaces.chipBg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              {
                                color: active
                                  ? surfaces.chipActiveText
                                  : theme.text,
                              },
                            ]}
                          >
                            {p.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  drawerWrap: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRightWidth: 1,
    paddingHorizontal: 14,
    gap: 10,
    elevation: 24,
    zIndex: 40,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  drawerTitle: { fontSize: 20, fontWeight: "700" },
  gearBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  gearText: { fontSize: 19 },
  newChatBtn: {
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: "center",
  },
  newChatText: { fontWeight: "700", fontSize: 14 },
  searchInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  threadList: { flex: 1 },
  emptyText: { fontSize: 13, textAlign: "center", paddingVertical: 18 },
  threadItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 13,
    borderWidth: 1,
    gap: 8,
  },
  threadTitle: { fontSize: 14, fontWeight: "600" },
  threadMeta: { fontSize: 11, marginTop: 2 },
  threadActions: { flexDirection: "row", gap: 12, alignItems: "center" },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 18,
    backgroundColor: "rgba(0,0,0,0.34)",
  },
  settingsCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    maxHeight: "86%",
    gap: 12,
  },
  settingsTitle: { fontSize: 18, fontWeight: "700" },
  section: { gap: 8 },
  sectionLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.8 },
  quickRow: { flexDirection: "row", gap: 8 },
  quickBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 8,
    alignItems: "center",
  },
  wrapChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontWeight: "600" },
  miniInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  exportBtn: {
    borderWidth: 1,
    borderRadius: 13,
    paddingVertical: 11,
    alignItems: "center",
  },
});





