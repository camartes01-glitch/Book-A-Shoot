import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";
import { colors, radiusSm, spacing, touchTarget } from "@/src/constants/theme";

/** Shown wherever a number is asked, so the customer always knows why. */
export const PHONE_REASON = "Needed so your photography professional can contact you and coordinate your shoot.";

export function hasPhone(mobile: string | undefined | null): boolean {
  return (mobile || "").replace(/\D/g, "").length >= 10;
}

type Props = {
  value: string;
  onChange: (digits: string) => void;
  error?: string;
  note?: string;
  onFocus?: TextInputProps["onFocus"];
};

/** 10-digit Indian mobile number with a fixed +91. */
export function PhoneField({ value, onChange, error, note = PHONE_REASON, onFocus }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Mobile number</Text>
      <View style={[styles.row, error ? styles.rowError : null]}>
        <Text style={styles.prefix}>+91</Text>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={(text) => onChange(text.replace(/\D/g, "").slice(0, 10))}
          onFocus={onFocus}
          placeholder="10-digit number"
          placeholderTextColor={colors.muted}
          keyboardType="number-pad"
          maxLength={10}
          textContentType="telephoneNumber"
          accessibilityLabel="Mobile number"
        />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : <Text style={styles.note}>{note}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 13, fontWeight: "600", color: colors.text },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: touchTarget,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radiusSm,
    backgroundColor: colors.white,
  },
  rowError: { borderColor: colors.danger },
  prefix: {
    paddingHorizontal: spacing.md,
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  input: { flex: 1, minHeight: touchTarget, paddingHorizontal: spacing.md, fontSize: 15, color: colors.text },
  note: { fontSize: 12, lineHeight: 17, color: colors.muted },
  error: { fontSize: 12, color: colors.danger },
});
