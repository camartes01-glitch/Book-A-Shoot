import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Send } from "lucide-react-native";
import { ScreenContainer } from "@/src/components/ScreenContainer";
import { colors, spacing } from "@/src/constants/theme";
import { getSupportTicket, sendSupportMessage, SupportMessage, SupportTicket } from "@/src/services/supportApi";

/** One report / feedback with the team's replies. */
export default function SupportTicketScreen() {
  const { ticketId } = useLocalSearchParams<{ ticketId: string }>();
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!ticketId) return;
    try {
      const data = await getSupportTicket(ticketId);
      setTicket(data.ticket);
      setMessages(data.messages || []);
      setError("");
    } catch (err: any) {
      setError(err?.message || "Could not load this message.");
    }
  }, [ticketId]);

  // Check for new replies while the screen is open
  useFocusEffect(
    useCallback(() => {
      void load();
      const timer = setInterval(() => void load(), 15000);
      return () => clearInterval(timer);
    }, [load]),
  );

  const onSend = async () => {
    if (!ticketId || !reply.trim()) return;
    setSending(true);
    try {
      await sendSupportMessage(ticketId, reply);
      setReply("");
      await load();
    } catch (err: any) {
      setError(err?.message || "Could not send. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/profile"));

  return (
    <ScreenContainer keyboardAvoiding includeBottomSafeArea contentStyle={styles.container}>
      <Pressable style={styles.back} onPress={goBack} accessibilityRole="button" accessibilityLabel="Go back">
        <ArrowLeft size={20} color={colors.text} />
        <Text style={styles.heading}>Support</Text>
      </Pressable>

      {!ticket && !error ? <ActivityIndicator color={colors.primary} /> : null}

      {ticket ? (
        <>
          <Text style={styles.meta}>{ticket.category}</Text>
          <View style={[styles.bubble, styles.mine]}>
            <Text style={styles.text}>{ticket.description}</Text>
          </View>
          {messages.map((message) => (
            <View
              key={message.message_id}
              style={[styles.bubble, message.sender_type === "admin" ? styles.team : styles.mine]}
            >
              {message.sender_type === "admin" ? <Text style={styles.from}>Book A Shoot Support</Text> : null}
              <Text style={styles.text}>{message.message}</Text>
            </View>
          ))}
          <TextInput
            style={styles.input}
            value={reply}
            onChangeText={setReply}
            placeholder="Write a reply..."
            placeholderTextColor={colors.muted}
            multiline
            textAlignVertical="top"
          />
          <Pressable
            style={[styles.button, (!reply.trim() || sending) && styles.buttonDisabled]}
            onPress={() => void onSend()}
            disabled={!reply.trim() || sending}
            accessibilityRole="button"
            accessibilityLabel="Send reply"
          >
            {sending ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <>
                <Send size={15} color={colors.white} />
                <Text style={styles.buttonText}>Send</Text>
              </>
            )}
          </Pressable>
        </>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md, paddingBottom: 40 },
  back: { flexDirection: "row", alignItems: "center", gap: 10, alignSelf: "flex-start" },
  heading: { fontSize: 18, fontWeight: "600", color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
  bubble: { maxWidth: "88%", padding: 12, borderRadius: 14, borderWidth: 1, gap: 4 },
  mine: { alignSelf: "flex-end", backgroundColor: colors.peach, borderColor: colors.peachBorder },
  team: { alignSelf: "flex-start", backgroundColor: colors.white, borderColor: colors.border },
  from: { fontSize: 11.5, fontWeight: "600", color: colors.primaryDark },
  text: { fontSize: 14, lineHeight: 20, color: colors.text },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: colors.text,
    minHeight: 80,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { fontSize: 14, fontWeight: "600", color: colors.white },
  error: { fontSize: 12.5, color: colors.danger },
});
