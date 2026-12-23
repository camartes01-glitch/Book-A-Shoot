import React, { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ban, Flag, X } from "lucide-react-native";
import { colors } from "@/src/constants/theme";
import { blockUser, REPORT_REASONS, reportContent, type ReportReason } from "@/src/services/safetyApi";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** The person being reported or blocked */
  target: { userId: string; name: string };
  /** Set when a single message is being reported */
  message?: { id?: string | number; text: string };
  /** Called after the customer blocks this person */
  onBlocked?: () => void;
};

type Step = "menu" | "report" | "blockConfirm" | "reported";

/**
 * Report and block options for one person in a chat. Reporting sends a ticket to the team; blocking
 * hides the person at once and tells the team. Used for App Store guideline 1.2.
 */
export function SafetySheet({ visible, onClose, target, message, onBlocked }: Props) {
  const [step, setStep] = useState<Step>("menu");
  const [reason, setReason] = useState<ReportReason>(REPORT_REASONS[0].label);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (visible) {
      setStep("menu");
      setReason(REPORT_REASONS[0].label);
      setNote("");
      setError("");
      setBusy(false);
    }
  }, [visible]);

  const submitReport = async () => {
    setBusy(true);
    setError("");
    try {
      await reportContent({ userId: target.userId, name: target.name, reason, message, note });
      setStep("reported");
    } catch (e: any) {
      setError(e?.message || "Could not send your report. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const confirmBlock = async () => {
    setBusy(true);
    try {
      await blockUser({ userId: target.userId, name: target.name, reason });
      onClose();
      onBlocked?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>
              {step === "report"
                ? "Report"
                : step === "blockConfirm"
                  ? `Block ${target.name}?`
                  : step === "reported"
                    ? "Report sent"
                    : target.name}
            </Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
              <X size={20} color={colors.muted} />
            </Pressable>
          </View>

          {step === "menu" ? (
            <View style={{ gap: 10 }}>
              <Text style={styles.body}>
                We do not allow abusive, threatening or objectionable behaviour. Tell us if something is wrong.
              </Text>
              <Pressable style={styles.option} onPress={() => setStep("report")} accessibilityRole="button">
                <Flag size={18} color={colors.primaryDark} />
                <Text style={styles.optionText}>{message ? "Report this message" : "Report this conversation"}</Text>
              </Pressable>
              <Pressable style={styles.option} onPress={() => setStep("blockConfirm")} accessibilityRole="button">
                <Ban size={18} color={colors.primaryDark} />
                <Text style={styles.optionText}>Block {target.name}</Text>
              </Pressable>
              <Pressable style={styles.cancel} onPress={onClose} accessibilityRole="button">
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </View>
          ) : null}

          {step === "report" ? (
            <View style={{ gap: 10 }}>
              {message ? (
                <View style={styles.quote}>
                  <Text style={styles.quoteText} numberOfLines={3}>
                    {message.text}
                  </Text>
                </View>
              ) : null}
              <Text style={styles.label}>What is the problem?</Text>
              <View style={styles.pills}>
                {REPORT_REASONS.map(({ label }) => (
                  <Pressable
                    key={label}
                    style={[styles.pill, reason === label && styles.pillActive]}
                    onPress={() => setReason(label)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: reason === label }}
                  >
                    <Text style={[styles.pillText, reason === label && styles.pillTextActive]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                style={styles.input}
                placeholder="Add details (optional)"
                placeholderTextColor={colors.muted}
                value={note}
                onChangeText={setNote}
                multiline
                maxLength={500}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Pressable
                style={[styles.primaryBtn, busy && { opacity: 0.6 }]}
                onPress={() => void submitReport()}
                disabled={busy}
                accessibilityRole="button"
              >
                {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Send report</Text>}
              </Pressable>
            </View>
          ) : null}

          {step === "blockConfirm" ? (
            <View style={{ gap: 12 }}>
              <Text style={styles.body}>
                {target.name} will disappear from your messages straight away and you will not receive their
                messages. We will also be told so our team can review this account. You can unblock them later from
                the chat.
              </Text>
              <Pressable
                style={[styles.primaryBtn, busy && { opacity: 0.6 }]}
                onPress={() => void confirmBlock()}
                disabled={busy}
                accessibilityRole="button"
              >
                {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Block</Text>}
              </Pressable>
              <Pressable style={styles.cancel} onPress={() => setStep("menu")} accessibilityRole="button">
                <Text style={styles.cancelText}>Back</Text>
              </Pressable>
            </View>
          ) : null}

          {step === "reported" ? (
            <View style={{ gap: 12 }}>
              <Text style={styles.body}>
                Thank you. Our team reviews every report within 24 hours and will take action if this breaks our
                terms. You can also block {target.name} so they cannot message you.
              </Text>
              <Pressable style={styles.option} onPress={() => setStep("blockConfirm")} accessibilityRole="button">
                <Ban size={18} color={colors.primaryDark} />
                <Text style={styles.optionText}>Block {target.name}</Text>
              </Pressable>
              <Pressable style={styles.primaryBtn} onPress={onClose} accessibilityRole="button">
                <Text style={styles.primaryText}>Done</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(17,24,39,0.45)", justifyContent: "center", padding: 20 },
  sheet: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 18,
    gap: 12,
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  title: { flex: 1, fontSize: 17, fontWeight: "800", color: colors.text },
  body: { fontSize: 14, lineHeight: 20, color: colors.muted },
  label: { fontSize: 13, fontWeight: "700", color: colors.text },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.peachBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  optionText: { fontSize: 15, fontWeight: "600", color: colors.text },
  cancel: { alignItems: "center", paddingVertical: 10 },
  cancelText: { fontSize: 14, fontWeight: "700", color: colors.muted },
  quote: { backgroundColor: "#F3F4F6", borderRadius: 10, padding: 10 },
  quoteText: { fontSize: 13, color: colors.text },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    borderWidth: 1,
    borderColor: colors.peachBorder,
    backgroundColor: colors.cream,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { fontSize: 13, fontWeight: "600", color: colors.text },
  pillTextActive: { color: colors.white },
  input: {
    minHeight: 70,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: colors.text,
    textAlignVertical: "top",
  },
  error: { color: colors.danger, fontSize: 13, fontWeight: "600" },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.white, fontSize: 15, fontWeight: "800" },
});
