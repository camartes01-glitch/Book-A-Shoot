import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { usePathname } from "expo-router";
import { Button, Field } from "@/src/components/ui";
import { hasPhone, PhoneField } from "@/src/components/PhoneField";
import { colors, spacing } from "@/src/constants/theme";
import { useAppStore } from "@/src/state/AppProvider";

const DELAY_MS = 2 * 60 * 1000;
const SNOOZE_MS = 24 * 60 * 60 * 1000;
const SNOOZE_PREFIX = "bookashoot:contact_prompt_snoozed:";
/** Never interrupt sign-in or a booking; booking asks for the number itself. */
const QUIET_PATHS = ["/booking", "/login", "/complete-profile", "/forgot-password", "/auth", "/support"];

/**
 * A couple of minutes after sign-in, invites a customer without a number to add it.
 * Always optional: "Not now" closes it for a day.
 */
export function ContactDetailsPrompt() {
  const { profile, updateProfile } = useAppStore();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const signedInAt = useRef<number | null>(null);
  const shown = useRef(false);

  const customerId = profile?.customerId;
  const missing = Boolean(profile) && !hasPhone(profile?.mobile);
  const quiet = QUIET_PATHS.some((path) => pathname.startsWith(path));

  useEffect(() => {
    signedInAt.current = customerId ? Date.now() : null;
    shown.current = false;
    setVisible(false);
  }, [customerId]);

  useEffect(() => {
    if (!customerId || !missing || quiet || shown.current) return;
    const wait = Math.max(1500, (signedInAt.current ?? Date.now()) + DELAY_MS - Date.now());
    let cancelled = false;
    const timer = setTimeout(async () => {
      const snoozedAt = Number(await AsyncStorage.getItem(SNOOZE_PREFIX + customerId).catch(() => null)) || 0;
      if (cancelled || Date.now() - snoozedAt < SNOOZE_MS) return;
      shown.current = true;
      setShowForm(false);
      setError("");
      setVisible(true);
    }, wait);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [customerId, missing, quiet]);

  const onLater = () => {
    setVisible(false);
    if (customerId) void AsyncStorage.setItem(SNOOZE_PREFIX + customerId, String(Date.now())).catch(() => undefined);
  };

  const onAdd = () => {
    setName(profile?.name ?? "");
    setPhone("");
    setShowForm(true);
  };

  const onSave = async () => {
    setSaving(true);
    setError("");
    try {
      await updateProfile({ name: name.trim(), mobile: phone });
      setVisible(false);
    } catch {
      setError("Could not save your details. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onLater}>
      <KeyboardAvoidingView style={styles.backdrop} behavior="padding">
        <View style={styles.card}>
          <Text style={styles.title}>{showForm ? "Your contact details" : "Stay reachable"}</Text>
          {showForm ? (
            <>
              {profile?.email ? (
                <View style={styles.emailBox}>
                  <Text style={styles.emailLabel}>Email</Text>
                  <Text style={styles.email} numberOfLines={1}>
                    {profile.email}
                  </Text>
                </View>
              ) : null}
              <Field label="Full name" value={name} onChangeText={setName} placeholder="Your name" />
              <PhoneField value={phone} onChange={setPhone} />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Button
                label="Save"
                onPress={() => void onSave()}
                loading={saving}
                disabled={saving || !name.trim() || phone.length !== 10}
              />
            </>
          ) : (
            <>
              <Text style={styles.text}>
                Add your contact details so photography professionals can reach you to coordinate your shoot: timing, venue and arrival.
              </Text>
              <Button label="Add contact details" onPress={onAdd} />
            </>
          )}
          <Button label="Not now" variant="outline" onPress={onLater} disabled={saving} />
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
  title: { fontSize: 18, fontWeight: "700", color: colors.text },
  text: { fontSize: 14, lineHeight: 20, color: colors.muted },
  emailBox: { backgroundColor: colors.cream, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  emailLabel: { fontSize: 11.5, color: colors.muted },
  email: { fontSize: 14, fontWeight: "600", color: colors.text },
  error: { fontSize: 12.5, color: colors.danger },
});
