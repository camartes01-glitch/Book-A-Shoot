import { useState } from "react";
import { KeyboardAvoidingView, Modal, StyleSheet, Text, View } from "react-native";
import { Button } from "@/src/components/ui";
import { hasPhone, PhoneField } from "@/src/components/PhoneField";
import { colors, spacing } from "@/src/constants/theme";
import { useAppStore } from "@/src/state/AppProvider";

/**
 * Safety net at send time: the number is normally collected after the location step, but a resumed
 * draft, or someone who signed in at the last step, can reach "send" without one.
 */
export function needsPhoneForBooking(mobile: string | undefined): boolean {
  return !hasPhone(mobile);
}

export function PhoneNeededModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { updateProfile } = useAppStore();
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const onSave = async () => {
    setSaving(true);
    setError("");
    try {
      await updateProfile({ mobile: phone });
      onClose();
    } catch {
      setError("Could not save your number. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior="padding">
        <View style={styles.card}>
          <Text style={styles.title}>Add your mobile number</Text>
          <PhoneField value={phone} onChange={setPhone} error={error} />
          <Text style={styles.text}>It is saved to your account. After saving, tap send again.</Text>
          <Button label="Save" onPress={() => void onSave()} loading={saving} disabled={saving || phone.length !== 10} />
          <Button label="Not now" variant="outline" onPress={onClose} disabled={saving} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "center", padding: spacing.lg, backgroundColor: "rgba(0,0,0,0.45)" },
  card: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: { fontSize: 17, fontWeight: "700", color: colors.text },
  text: { fontSize: 12.5, lineHeight: 18, color: colors.muted },
});
