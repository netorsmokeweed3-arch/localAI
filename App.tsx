import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Clipboard,
  Keyboard,
  Image,
  Alert,
} from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import { THEMES, ThemeId, PatternId } from "./src/theme/themes";
import { AmbientBackdrop } from "./src/components/AmbientBackdrop";
import { SidebarDrawer } from "./src/components/SidebarDrawer";
import { ComposerDock, ComposerMode } from "./src/components/ComposerDock";
import { GenerationSettingsModal } from "./src/components/GenerationSettingsModal";
import { DebateArenaView } from "./src/components/DebateArenaView";
import { createDefaultDebateConfig } from "./src/services/debateRunner";
import { useChatStore } from "./src/state/useChatStore";
import { Attachment } from "./src/types/chat";

const MODE_PREFIXES: Record<ComposerMode, string> = {
  chat: "",
  code: "[Режим: Code — відповідай лаконічно, фокус на код і точні деталі]\n",
  plan: "[Режим: Plan — спочатку дай короткий план кроків, потім деталі]\n",
  image: "[Режим: Image — сформуй детальний промпт/опис для генерації зображення]\n",
};

function ChatShell() {
  const {
    threads,
    activeThread,
    config,
    maxTokens,
    models,
    selectedModel,
    loadingModels,
    sending,
    error,
    createNewChat,
    selectChat,
    deleteChat,
    togglePinChat,
    updateConfig,
    updateThreadSettings,
    setDebateAgentModel,
    selectModel,
    refreshModels,
    setMaxTokens,
    sendMessage,
    runDebateStep,
    stopStreaming,
  } = useChatStore();

  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList>(null);
  const openDrawerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [themeId, setThemeId] = useState<ThemeId>("crimsonGlass");
  const [patternId, setPatternId] = useState<PatternId>("geometry");
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const theme = THEMES[themeId];
  const messages = activeThread?.messages ?? [];
  const isDebate = (activeThread?.mode ?? "chat") === "debate";
  const debateConfig = activeThread?.debate ?? createDefaultDebateConfig("");

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillChangeFrame" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const rawHeight = e.endCoordinates?.height ?? 0;
      const nextHeight =
        Platform.OS === "ios"
          ? Math.max(0, rawHeight - insets.bottom)
          : rawHeight;

      setKeyboardOpen(rawHeight > 0);
      setKeyboardHeight(nextHeight);
      requestAnimationFrame(() => {
        listRef.current?.scrollToEnd({ animated: false });
      });
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardOpen(false);
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [insets.bottom]);

  useEffect(() => {
    return () => {
      if (openDrawerTimerRef.current) clearTimeout(openDrawerTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      requestAnimationFrame(() => {
        listRef.current?.scrollToEnd({ animated: true });
      });
    }
  }, [messages.length, keyboardOpen]);

  function handleOpenDrawer() {
    if (openDrawerTimerRef.current) {
      clearTimeout(openDrawerTimerRef.current);
      openDrawerTimerRef.current = null;
    }
    if (keyboardOpen || keyboardHeight > 0 || Keyboard.isVisible()) {
      Keyboard.dismiss();
      openDrawerTimerRef.current = setTimeout(() => setDrawerOpen(true), 120);
      return;
    }
    setDrawerOpen(true);
  }

  function handleCloseDrawer() {
    if (openDrawerTimerRef.current) {
      clearTimeout(openDrawerTimerRef.current);
      openDrawerTimerRef.current = null;
    }
    Keyboard.dismiss();
    setDrawerOpen(false);
  }

  function handleSelectTheme(id: ThemeId) {
    setThemeId(id);
    setPatternId(THEMES[id].defaultPattern);
  }

  function handleExportActiveThread() {
    if (!activeThread) return;
    const md = activeThread.messages
      .map(
        (m) =>
          `**${m.role === "user" ? "User" : m.agentName || "Assistant"}:** ${m.content}`
      )
      .join("\n\n");
    Clipboard.setString(md || activeThread.title);
  }

  async function handlePickImage() {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Немає доступу", "Дозволь доступ до галереї, щоб прикріплювати фото.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        quality: 0.85,
      });
      if (result.canceled || !result.assets?.length) return;
      const nextItems: Attachment[] = result.assets.map((asset, idx) => ({
        id: `img_${Date.now()}_${idx}`,
        uri: asset.uri,
        mimeType: asset.mimeType ?? "image/jpeg",
        fileName: asset.fileName ?? `photo_${idx + 1}.jpg`,
      }));
      setAttachments((prev) => [...prev, ...nextItems]);
    } catch {
      Alert.alert("Помилка", "Не вдалося відкрити галерею.");
    }
  }

  function handleRemoveAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  async function handleSend(mode: ComposerMode = "chat") {
    const text = input.trim();
    if ((!text && attachments.length === 0) || sending) return;
    const currentAttachments = attachments;
    const baseText = text || "[Фото]";
    const payloadText =
      mode === "chat" && !text ? baseText : `${MODE_PREFIXES[mode]}${baseText}`;
    setInput("");
    setAttachments([]);
    await sendMessage(payloadText, currentAttachments);
  }

  async function handleToggleDebateAuto() {
    if (!activeThread) return;
    const nextAuto = !debateConfig.autoRun;
    await updateThreadSettings(activeThread.id, {
      debate: { ...debateConfig, autoRun: nextAuto },
    });
    if (nextAuto && !sending) {
      await runDebateStep();
    }
  }

  async function handleStopDebate() {
    stopStreaming();
    if (!activeThread) return;
    await updateThreadSettings(activeThread.id, {
      debate: { ...debateConfig, autoRun: false },
    });
  }

  const dockLift = Platform.OS === "android" ? 64 : 24;
  const stableBottomInset = Math.max(insets.bottom, 10);
  const composerBottomPadding = keyboardOpen
    ? keyboardHeight + dockLift
    : stableBottomInset + 8;

  return (
    <View style={[styles.root, { backgroundColor: theme.bgGradient[0] }]}>
      <StatusBar style={theme.isDark ? "light" : "dark"} />
      <AmbientBackdrop theme={theme} pattern={patternId} />

      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View
          style={[
            styles.topBar,
            { backgroundColor: theme.glassBg, borderColor: theme.glassBorder },
          ]}
        >
          <TouchableOpacity onPress={handleOpenDrawer} style={styles.iconBtn}>
            <Text style={[styles.iconText, { color: theme.text }]}>☰</Text>
          </TouchableOpacity>
          <Text numberOfLines={1} style={[styles.title, { color: theme.text }]}>
            {activeThread?.title ?? "Local AI"}
          </Text>
          <TouchableOpacity onPress={() => setSettingsOpen(true)} style={styles.iconBtn}>
            <Text style={[styles.iconText, { color: theme.text }]}>⚙</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={createNewChat}
            style={[styles.plusBtn, { backgroundColor: theme.accent }]}
          >
            <Text style={styles.plusText}>+</Text>
          </TouchableOpacity>
        </View>

        {isDebate ? (
          <DebateArenaView
            debate={debateConfig}
            sending={sending}
            models={models}
            fallbackModel={selectedModel || config.model || ""}
            onToggleAuto={handleToggleDebateAuto}
            onNextTurn={runDebateStep}
            onStop={handleStopDebate}
            onSelectAgentModel={(agentId, model) => {
              if (!activeThread) return;
              void setDebateAgentModel(activeThread.id, agentId, model);
            }}
          />
        ) : null}

        {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}

        <KeyboardAvoidingView
          style={styles.flex1}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            onContentSizeChange={() => {
              if (sending || keyboardOpen) {
                listRef.current?.scrollToEnd({ animated: false });
              }
            }}
            renderItem={({ item }) => {
              const isUser = item.role === "user";
              return (
                <View
                  style={[
                    styles.bubble,
                    {
                      alignSelf: isUser ? "flex-end" : "flex-start",
                      backgroundColor: isUser ? theme.userBubble : theme.aiBubble,
                      borderColor: theme.glassBorder,
                    },
                  ]}
                >
                  {item.agentName && !isUser ? (
                    <Text style={[styles.agentBadge, { color: theme.accent }]}>
                      {item.agentName}
                    </Text>
                  ) : null}

                  {item.attachments && item.attachments.length > 0 ? (
                    <View style={styles.msgImages}>
                      {item.attachments.map((att: Attachment) => (
                        <Image
                          key={att.id}
                          source={{ uri: att.uri }}
                          style={styles.msgImage}
                        />
                      ))}
                    </View>
                  ) : null}

                  <Text style={[styles.msgText, { color: theme.text }]}>{item.content}</Text>
                </View>
              );
            }}
          />

          <View style={{ paddingBottom: composerBottomPadding }}>
            <ComposerDock
              theme={theme}
              value={input}
              onChangeText={setInput}
              onSend={handleSend}
              sending={sending}
              models={models}
              selectedModel={selectedModel || config.model || ""}
              onSelectModel={selectModel}
              onRefreshModels={() => refreshModels()}
              loadingModels={loadingModels}
              maxTokens={maxTokens}
              onChangeMaxTokens={setMaxTokens}
              attachments={attachments}
              onPickImage={handlePickImage}
              onRemoveAttachment={handleRemoveAttachment}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <GenerationSettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        thread={activeThread}
        models={models}
        onSave={(patch) => {
          if (!activeThread) return;
          void updateThreadSettings(activeThread.id, patch);
        }}
      />

      <SidebarDrawer
        visible={drawerOpen}
        onClose={handleCloseDrawer}
        theme={theme}
        themeId={themeId}
        patternId={patternId}
        onSelectTheme={handleSelectTheme}
        onSelectPattern={setPatternId}
        threads={threads}
        activeThreadId={activeThread?.id ?? ""}
        onSelectThread={selectChat}
        onCreateThread={createNewChat}
        onDeleteThread={deleteChat}
        onTogglePinThread={togglePinChat}
        baseUrl={config.baseUrl}
        token={config.token}
        maxTokens={maxTokens}
        onChangeBaseUrl={(baseUrl) => updateConfig({ ...config, baseUrl })}
        onChangeToken={(token) => updateConfig({ ...config, token })}
        onChangeMaxTokens={setMaxTokens}
        onExportActiveThread={handleExportActiveThread}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ChatShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 12, paddingTop: 6, gap: 10 },
  flex1: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
    overflow: "hidden",
  },
  iconBtn: { paddingHorizontal: 4, paddingVertical: 2 },
  iconText: { fontSize: 20, fontWeight: "700" },
  title: { flex: 1, fontSize: 16, fontWeight: "700" },
  plusBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  plusText: { color: "#fff", fontSize: 19, fontWeight: "700", lineHeight: 21 },
  list: { paddingVertical: 8, gap: 10 },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderWidth: 1,
    maxWidth: "85%",
    gap: 6,
  },
  agentBadge: { fontSize: 11, fontWeight: "700" },
  msgImages: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  msgImage: { width: 150, height: 150, borderRadius: 12 },
  msgText: { fontSize: 15, lineHeight: 21 },
  error: { fontSize: 13, paddingHorizontal: 4 },
});