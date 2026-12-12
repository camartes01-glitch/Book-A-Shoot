import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { ChevronRight, Flag, Send } from "lucide-react-native";
import { colors } from "@/src/constants/theme";
import { createSupportTicket, listSupportTickets, SupportTicket } from "@/src/services/supportApi";

const REPORT_TYPES = ["Photographer issue", "Booking problem", "App problem", "Other"] as const;

/** "Report something" box and the customer's past messages, shown under Customer Care. */
export function SupportBoxes({ refreshKey }: { refreshKey?: number }) {
  const [category, setCategory] = useState<(typeof REPORT_TYPES)[number]>("Photographer issue");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  const load = useCallback(() => {
    listSupportTickets().then(setTickets).catch(() => undefined);
  }, []);

  // Reload when the screen comes back, and when feedback is sent from the box below
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, refreshKey]),
  );

  const onSend = async () => {
    setSending(true);
    setError("");
    try {
      await createSupportTicket({ category: `Report - ${category}`, message: text });
      setText("");
      setSent(true);
      load();
    } catch (err: any) {
      setError(err?.message || "Could not send your report. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const disabled = !text.trim() || sending;

  return (
    <>
      <View style={styles.box}>
        <View style={styles.titleRow}>
          <Flag size={16} color={colors.primaryDark} />
          <Text style={styles.title}>Report something</Text>
        </View>
        <View style={styles.pills}>
          {REPORT_TYPES.map((type) => (
            <Pressable
              key={type}
              style={[styles.pill, category === type && styles.pillActive]}
              onPress={() => setCategory(type)}
              accessibilityRole="button"
              accessibilityLabel={`Report type ${type}`}
            >
              <Text style={[styles.pillText, category === type && styles.pillTextActive]}>{type}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setSent(false);
            setError("");
          }}
          placeholder="Tell us what happened..."
          placeholderTextColor={colors.muted}
          multiline
          textAlignVertical="top"
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {sent ? <Text style={styles.sent}>Sent. We will reply here and notify you.</Text> : null}
        <Pressable
          style={[styles.button, disabled && styles.buttonDisabled]}
          onPress={() => void onSend()}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Send report"
        >
          {sending ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <>
              <Send size={15} color={colors.white} />
              <Text style={styles.buttonText}>Send Report</Text>
            </>
          )}
        </Pressable>
      </View>

      {tickets.length > 0 ? (
        <View style={styles.box}>
          <Text style={styles.title}>Your messages & replies</Text>
          {tickets.slice(0, 10).map((ticket) => (
            <Pressable
              key={ticket.ticket_id}
              style={styles.ticket}
              onPress={() => router.push({ pathname: "/support/[ticketId]" as any, params: { ticketId: ticket.ticket_id } })}
              accessibilityRole="button"
              accessibilityLabel={`Open message ${ticket.subject}`}
            >
              <View style={styles.ticketBody}>
                <Text style={styles.ticketSubject} numberOfLines={1}>
                  {ticket.subject}
                </Text>
                <Text style={styles.ticketMeta} numberOfLines={1}>
                  {ticket.status === "Waiting For User" ? "Replied" : ticket.status} · {ticket.category}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 14.5, fontWeight: "600", color: colors.text },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillActive: { backgroundColor: colors.peach, borderColor: colors.primary },
  pillText: { fontSize: 12, fontWeight: "500", color: colors.muted },
  pillTextActive: { color: colors.primaryDark, fontWeight: "600" },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 13.5,
    color: colors.text,
    minHeight: 88,
  },
  error: { fontSize: 12, color: colors.danger },
  sent: { fontSize: 12, color: colors.primaryDark, fontWeight: "600" },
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
  buttonText: { fontSize: 13.5, fontWeight: "600", color: colors.white },
  ticket: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  ticketBody: { flex: 1, gap: 2 },
  ticketSubject: { fontSize: 13.5, fontWeight: "600", color: colors.text },
  ticketMeta: { fontSize: 12, color: colors.muted },
});
