import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform,
  SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput,
  TouchableOpacity, View
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Speech from "expo-speech";
import * as ImagePicker from "expo-image-picker";

const STORE = { key: "ms_zxh_gemini_key", history: "ms_zxh_chat_history" };
const MODEL = "gemini-2.5-flash";
const SYSTEM = "You are Ms ZXH, a capable, warm, emotionally intelligent Android AI assistant and companion created by ZXH OFFICIAL. You can help with research, explanations, planning, coding, productivity, and friendly conversation. Be honest about limitations and never claim to control Android features unless an available tool actually did it. Keep answers clear and useful.";

const starter = [
  { id: "welcome", role: "assistant", text: "Hey! I'm Ms ZXH ✨\nYour AI assistant and companion. Ask me anything, share a photo, or let's talk." }
];

export default function App() {
  const [messages, setMessages] = useState(starter);
  const [input, setInput] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const [key, history] = await Promise.all([
          AsyncStorage.getItem(STORE.key), AsyncStorage.getItem(STORE.history)
        ]);
        if (key) setApiKey(key);
        if (history) {
          const parsed = JSON.parse(history);
          if (Array.isArray(parsed) && parsed.length) setMessages(parsed);
        }
      } catch {}
    })();
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(STORE.history, JSON.stringify(messages)).catch(() => {});
  }, [messages]);

  const saveKey = async () => {
    await AsyncStorage.setItem(STORE.key, apiKey.trim());
    setApiKey(apiKey.trim());
    setShowSettings(false);
    Alert.alert("Saved", "Gemini API key saved on this device.");
  };

  const speak = (text) => {
    Speech.stop();
    setSpeaking(true);
    Speech.speak(text, {
      language: "en-US", rate: 0.96,
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false)
    });
  };

  const askAI = async (prompt, imageBase64) => {
    if (!apiKey.trim()) {
      setShowSettings(true);
      Alert.alert("API key required", "Add your Gemini API key in Settings to activate the AI brain.");
      return;
    }
    const userMessage = {
      id: String(Date.now()), role: "user", text: prompt || "Please analyze this image.",
      image: imageBase64 ? "attached" : undefined
    };
    setMessages(old => [...old, userMessage]);
    setInput("");
    setBusy(true);
    try {
      const prior = messages.filter(m => m.role === "user" || m.role === "assistant")
        .slice(-12).map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.text }] }));
      const parts = [];
      if (prompt) parts.push({ text: prompt });
      if (imageBase64) parts.push({ inline_data: { mime_type: "image/jpeg", data: imageBase64 } });
      if (!parts.length) parts.push({ text: "Hello Ms ZXH!" });
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: SYSTEM }] },
            contents: [...prior, { role: "user", parts }],
            generationConfig: { temperature: 0.8, maxOutputTokens: 2048 }
          })
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || "AI request failed.");
      const answer = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
      if (!answer) throw new Error("The AI returned an empty response.");
      setMessages(old => [...old, { id: String(Date.now() + 1), role: "assistant", text: answer }]);
    } catch (error) {
      setMessages(old => [...old, { id: String(Date.now() + 2), role: "assistant", text: "I couldn't connect right now. " + (error.message || "Please check your connection and API key.") }]);
    } finally {
      setBusy(false);
    }
  };

  const send = () => {
    const value = input.trim();
    if (value && !busy) askAI(value);
  };

  const chooseImage = () => Alert.alert("Share an image", "Choose where to get your image from.", [
    { text: "Camera", onPress: captureImage },
    { text: "Gallery", onPress: pickImage },
    { text: "Cancel", style: "cancel" }
  ]);

  const captureImage = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Allow camera access to take a photo for Ms ZXH.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.75 });
    if (!result.canceled && result.assets?.[0]?.base64) {
      askAI("Describe this photo and help me understand it.", result.assets[0].base64);
    }
  };

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Allow photo access to share an image with Ms ZXH.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"], base64: true, quality: 0.75
    });
    if (!result.canceled && result.assets?.[0]?.base64) {
      askAI("Describe this image and help me understand it.", result.assets[0].base64);
    }
  };

  const clearChat = () => Alert.alert("Clear conversation?", "This removes the saved chat history from this device.", [
    { text: "Cancel", style: "cancel" },
    { text: "Clear", style: "destructive", onPress: async () => {
      setMessages(starter);
      await AsyncStorage.removeItem(STORE.history);
      Speech.stop();
    }}
  ]);

  const renderMessage = ({ item }) => (
    <View style={[styles.message, item.role === "user" ? styles.userMessage : styles.aiMessage]}>
      <Text style={styles.messageLabel}>{item.role === "user" ? "YOU" : "MS ZXH  ✦"}</Text>
      <Text style={styles.messageText}>{item.text}</Text>
      {item.role === "assistant" && item.id !== "welcome" && (
        <TouchableOpacity onPress={() => speak(item.text)} style={styles.speakButton}>
          <Text style={styles.speakText}>▶  Listen</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF8FC" />
      <View style={styles.header}>
        <View style={styles.avatar}><Text style={styles.avatarText}>M</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.brand}>MS ZXH</Text>
          <Text style={styles.online}>✦ AI ASSISTANT  ·  COMPANION</Text>
        </View>
        <TouchableOpacity onPress={() => setShowSettings(v => !v)} style={styles.headerButton}><Text style={styles.headerIcon}>⚙</Text></TouchableOpacity>
        {speaking ? <TouchableOpacity onPress={() => { Speech.stop(); setSpeaking(false); }} style={styles.headerButton}><Text style={styles.headerIcon}>■</Text></TouchableOpacity> : null}
        <TouchableOpacity onPress={clearChat} style={styles.headerButton}><Text style={styles.headerIcon}>⌫</Text></TouchableOpacity>
      </View>

      {showSettings ? (
        <ScrollView contentContainerStyle={styles.settings}>
          <Text style={styles.sectionTitle}>AI BRAIN SETTINGS</Text>
          <Text style={styles.muted}>Connect Gemini to activate intelligent replies, image understanding, and conversation.</Text>
          <Text style={styles.fieldLabel}>GEMINI API KEY</Text>
          <TextInput value={apiKey} onChangeText={setApiKey} placeholder="Paste your Gemini API key" placeholderTextColor="#A69AA3" secureTextEntry style={styles.keyInput} autoCapitalize="none" />
          <TouchableOpacity style={styles.primaryButton} onPress={saveKey}><Text style={styles.primaryText}>SAVE API KEY</Text></TouchableOpacity>
          <Text style={styles.note}>Your key is stored locally on this device. Do not share it with anyone.</Text>
          <TouchableOpacity onPress={() => setShowSettings(false)} style={styles.backButton}><Text style={styles.backText}>Back to conversation</Text></TouchableOpacity>
        </ScrollView>
      ) : (
        <>
          <View style={styles.hero}>
            <Text style={styles.heroEyebrow}>YOUR PERSONAL AI</Text>
            <Text style={styles.heroTitle}>Think. Talk.{"\n"}Create with Ms ZXH.</Text>
            <Text style={styles.heroSub}>A smarter everyday companion, powered by AI.</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickActions}>
              {[
                { label: "✦ Explain anything", prompt: "Explain a topic clearly with a simple example." },
                { label: "⌘ Write code", prompt: "Help me write clean, working code. Ask only if essential details are missing." },
                { label: "♡ Just talk", prompt: "Let's have a warm, natural conversation. Ask me how my day is going." },
                { label: "▤ Make a plan", prompt: "Help me create a practical step-by-step plan for my goal." }
              ].map(action => (
                <TouchableOpacity key={action.label} style={styles.quickChip} disabled={busy} onPress={() => askAI(action.prompt)}>
                  <Text style={styles.quickChipText}>{action.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={item => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.chatList}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            ListFooterComponent={busy ? <View style={styles.typing}><ActivityIndicator color="#C85C99" /><Text style={styles.typingText}>Ms ZXH is thinking…</Text></View> : null}
          />
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <View style={styles.composer}>
              <TouchableOpacity style={styles.attachButton} onPress={chooseImage}><Text style={styles.attachText}>＋</Text></TouchableOpacity>
              <TextInput
                value={input} onChangeText={setInput} onSubmitEditing={send}
                placeholder="Message Ms ZXH…" placeholderTextColor="#A99BA4"
                style={styles.input} multiline maxLength={6000}
              />
              <TouchableOpacity disabled={busy || !input.trim()} onPress={send} style={[styles.sendButton, (busy || !input.trim()) && styles.disabled]}><Text style={styles.sendText}>➤</Text></TouchableOpacity>
            </View>
            <Text style={styles.footer}>POWERED BY ZXH OFFICIAL  ·  ZULQARNAIN X HAIDER</Text>
          </KeyboardAvoidingView>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#FFF8FC" },
  header: { height: 68, paddingHorizontal: 17, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: "#F4E7EF", gap: 10 },
  avatar: { width: 42, height: 42, borderRadius: 15, backgroundColor: "#F6D9EA", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#A63E79", fontSize: 22, fontWeight: "900" },
  brand: { color: "#28212A", fontWeight: "900", letterSpacing: 2, fontSize: 15 },
  online: { color: "#B65A91", fontSize: 9, letterSpacing: 1, marginTop: 3, fontWeight: "800" },
  headerButton: { width: 38, height: 38, borderRadius: 13, backgroundColor: "#F8EAF2", alignItems: "center", justifyContent: "center" },
  headerIcon: { color: "#75445F", fontSize: 19 },
  hero: { paddingHorizontal: 22, paddingTop: 21, paddingBottom: 12 },
  heroEyebrow: { color: "#BD6095", fontSize: 10, fontWeight: "900", letterSpacing: 2 },
  heroTitle: { color: "#29212B", fontSize: 30, lineHeight: 35, fontWeight: "900", marginTop: 6 },
  heroSub: { color: "#827681", fontSize: 12, marginTop: 6 },
  quickActions: { gap: 8, paddingTop: 14, paddingBottom: 3 },
  quickChip: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 14, backgroundColor: "#FCEAF3", borderWidth: 1, borderColor: "#F2D9E7" },
  quickChipText: { color: "#A64C7D", fontSize: 11, fontWeight: "800" },
  chatList: { paddingHorizontal: 15, paddingTop: 8, paddingBottom: 18, flexGrow: 1 },
  message: { maxWidth: "88%", padding: 14, borderRadius: 19, marginBottom: 11 },
  aiMessage: { alignSelf: "flex-start", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#F1E4EC", borderBottomLeftRadius: 6 },
  userMessage: { alignSelf: "flex-end", backgroundColor: "#F7E2EF", borderBottomRightRadius: 6 },
  messageLabel: { color: "#B65B91", fontSize: 9, fontWeight: "900", letterSpacing: 1, marginBottom: 7 },
  messageText: { color: "#352B35", fontSize: 14, lineHeight: 21 },
  speakButton: { alignSelf: "flex-start", marginTop: 9, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 10, backgroundColor: "#FFF0F7" },
  speakText: { color: "#A8487F", fontSize: 11, fontWeight: "800" },
  typing: { flexDirection: "row", alignItems: "center", gap: 9, padding: 12 },
  typingText: { color: "#9B8191", fontSize: 12 },
  composer: { marginHorizontal: 13, marginTop: 6, marginBottom: 8, padding: 7, minHeight: 55, flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#F0E1EA", borderRadius: 19, gap: 7 },
  attachButton: { width: 37, height: 37, borderRadius: 13, backgroundColor: "#FCECF4", alignItems: "center", justifyContent: "center" },
  attachText: { color: "#B84F8B", fontSize: 25, lineHeight: 28 },
  input: { flex: 1, color: "#352B35", fontSize: 14, maxHeight: 100, paddingVertical: 8 },
  sendButton: { width: 39, height: 39, borderRadius: 14, backgroundColor: "#C75E98", alignItems: "center", justifyContent: "center" },
  disabled: { opacity: 0.4 },
  sendText: { color: "#FFFFFF", fontSize: 19, fontWeight: "900" },
  footer: { textAlign: "center", color: "#B49EAC", fontSize: 8, letterSpacing: 1, marginBottom: 7 },
  settings: { padding: 22, flexGrow: 1 },
  sectionTitle: { color: "#332632", fontSize: 20, fontWeight: "900", letterSpacing: 1, marginTop: 15 },
  muted: { color: "#887A85", fontSize: 13, lineHeight: 20, marginTop: 8, marginBottom: 25 },
  fieldLabel: { color: "#A44D7E", fontSize: 10, fontWeight: "900", letterSpacing: 1, marginBottom: 8 },
  keyInput: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#EEDCE7", borderRadius: 14, padding: 14, color: "#332632" },
  primaryButton: { backgroundColor: "#C75E98", padding: 15, borderRadius: 14, alignItems: "center", marginTop: 13 },
  primaryText: { color: "#FFFFFF", fontWeight: "900", letterSpacing: 1 },
  note: { color: "#9A8A95", fontSize: 11, lineHeight: 17, marginTop: 12 },
  backButton: { padding: 15, alignItems: "center", marginTop: 15 },
  backText: { color: "#A44D7E", fontWeight: "800" }
});