import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, View } from "react-native";
import { Button, Field } from "@/src/components/ui";
import { colors, spacing } from "@/src/constants/theme";
import { useAppStore } from "@/src/state/AppProvider";

/**
 * On iPhone and iPad the number is not asked at sign-in. It is asked here, when a booking request is
 * about to be sent, so the photographer who accepts it can contact the customer.
 */
export function needsPhoneForBooking(mobile: string | undefined): boolean {
  return Platform.OS === "ios" && (mobile || "").length < 10;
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
          <Text style={styles.title}>Contact number for this booking</Text>
          <Text style={styles.text}>
            The photographer who accepts your request calls this number to plan your shoot. It is used only for your
            bookings. After saving, tap send again.
          </Text>
          <Field
            label="Mobile number"
            placeholder="10-digit mobile number"
            keyboardType="phone-pad"
            maxLength={10}
            value={phone}
            onChangeText={(value) => setPhone(value.replace(/\D/g, "").slice(0, 10))}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label="Save number" onPress={() => void onSave()} loading={saving} disabled={saving || phone.length !== 10} />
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
  text: { fontSize: 13.5, lineHeight: 19, color: colors.muted },
  error: { fontSize: 12.5, color: colors.danger },
});
