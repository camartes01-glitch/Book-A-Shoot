import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react-native";
import { Pressable, StyleSheet, Text, TextInput, View, ActivityIndicator, type TextInputProps, type StyleProp, type ViewStyle, type TextStyle } from "react-native";
import { colors, elevation, fontWeights, radius, radiusSm, spacing, touchTarget } from "@/src/constants/theme";

export function Card({ children, accent = false, style }: { children: React.ReactNode; accent?: boolean; style?: object }) {
  return <View style={[styles.card, accent && styles.cardAccent, style]}>{children}</View>;
}

export function ScreenTitle({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.screenTitle, style]}>{children}</Text>;
}

export function Title({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function SectionTitle({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[styles.sectionTitle, style]}>{children}</Text>;
}

export function Muted({
  children,
  style,
  numberOfLines,
}: {
  children: React.ReactNode;
  style?: object;
  numberOfLines?: number;
}) {
  return (
    <Text style={[styles.muted, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled,
  loading,
  flex,
  compact,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "outline" | "ghost" | "danger";
  disabled?: boolean;
  loading?: boolean;
  flex?: number;
  compact?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const inactive = !!disabled || !!loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.btn,
        compact && styles.btnCompact,
        flex != null ? { flex } : null,
        variant === "primary" && styles.btnPrimary,
        variant === "outline" && styles.btnOutline,
        variant === "ghost" && styles.btnGhost,
        variant === "danger" && styles.btnDanger,
        variant === "primary" && inactive && styles.btnPrimaryDisabled,
        variant !== "primary" && inactive && styles.btnMutedDisabled,
        pressed && !inactive && styles.btnPressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" && !disabled ? colors.white : colors.primary} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {icon}
          <Text
            style={[
              styles.btnText,
              variant === "primary" && { color: colors.white },
              variant === "danger" && { color: colors.danger },
              (variant === "outline" || variant === "ghost") && { color: colors.primaryDark },
              variant === "primary" && inactive && { color: colors.disabledText },
            ]}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  error,
  nativeID,
  rightElement,
  ...props
}: TextInputProps & {
  label?: string;
  hint?: string;
  error?: string;
  rightElement?: React.ReactNode;
}) {
  const generatedId = useId();
  const inputId = nativeID ?? generatedId;
  const labelId = `${inputId}-label`;
  const isPassword = !!props.secureTextEntry;
  const [reveal, setReveal] = useState(false);

  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Text nativeID={labelId} style={styles.label} maxFontSizeMultiplier={1.35}>
          {label}
        </Text>
      ) : null}
      {isPassword ? (
        <View style={{ justifyContent: "center" }}>
          <TextInput
            nativeID={inputId}
            accessibilityLabel={label || props.accessibilityLabel}
            accessibilityLabelledBy={label ? labelId : undefined}
            placeholderTextColor={colors.muted}
            maxFontSizeMultiplier={1.35}
            style={[styles.input, { paddingRight: 52 }, error && { borderColor: colors.danger }, props.style]}
            {...props}
            secureTextEntry={!reveal}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={reveal ? "Hide password" : "Show password"}
            hitSlop={8}
            onPress={() => setReveal((v) => !v)}
            style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 48, alignItems: "center", justifyContent: "center" }}
          >
            {reveal ? <EyeOff size={20} color={colors.muted} /> : <Eye size={20} color={colors.muted} />}
          </Pressable>
        </View>
      ) : rightElement ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <TextInput
            nativeID={inputId}
            accessibilityLabel={label || props.accessibilityLabel}
            accessibilityLabelledBy={label ? labelId : undefined}
            placeholderTextColor={colors.muted}
            maxFontSizeMultiplier={1.35}
            style={[styles.input, { flex: 1 }, error && { borderColor: colors.danger }, props.style]}
            {...props}
          />
          {rightElement}
        </View>
      ) : (
        <TextInput
          nativeID={inputId}
          accessibilityLabel={label || props.accessibilityLabel}
          accessibilityLabelledBy={label ? labelId : undefined}
          placeholderTextColor={colors.muted}
          maxFontSizeMultiplier={1.35}
          style={[styles.input, error && { borderColor: colors.danger }, props.style]}
          {...props}
        />
      )}
      {hint ? <Muted>{hint}</Muted> : null}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function Badge({
  label,
  tone = "default",
}: {
  label: string;
  tone?: "default" | "peach" | "green" | "blue" | "violet" | "red" | "amber";
}) {
  const bg: Record<string, string> = {
    default: colors.primary,
    peach: colors.peach,
    green: colors.successBg,
    blue: colors.infoBg,
    violet: "#EDE9FE",
    red: colors.dangerBg,
    amber: colors.warningBg,
  };
  const fg: Record<string, string> = {
    default: colors.white,
    peach: colors.primaryDark,
    green: colors.success,
    blue: colors.info,
    violet: "#7C3AED",
    red: colors.danger,
    amber: colors.warning,
  };
  return (
    <View style={[styles.badge, { backgroundColor: bg[tone] }]}>
      <Text style={{ color: fg[tone], fontSize: 11, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function BrandMark({ size = 52 }: { size?: number }) {
  return (
    <View style={[styles.mark, { width: size, height: size, borderRadius: size * 0.3 }]}>
      <Text style={[styles.markC, { fontSize: size * 0.46 }]}>C</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius,
    padding: spacing.lg,
    gap: spacing.sm,
    ...elevation.card,
  },
  cardAccent: { borderColor: colors.primary, borderWidth: 1.5 },
  screenTitle: { fontSize: 24, fontWeight: fontWeights.heading, color: colors.ink, letterSpacing: -0.4 },
  title: { fontSize: 18, fontWeight: fontWeights.heading, color: colors.ink, letterSpacing: -0.2 },
  sectionTitle: { fontSize: 15, fontWeight: fontWeights.heading, color: colors.ink },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  label: { fontSize: 13, fontWeight: "700", color: colors.ink },
  errorText: { fontSize: 12, color: colors.danger, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    borderRadius: radiusSm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
    minHeight: touchTarget,
  },
  btn: {
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  btnCompact: { paddingVertical: 10, paddingHorizontal: 12, minHeight: 44 },
  btnPrimary: { backgroundColor: colors.primary },
  btnOutline: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.primary },
  btnGhost: { backgroundColor: colors.peach },
  btnDanger: { backgroundColor: colors.dangerBg },
  btnPrimaryDisabled: { backgroundColor: colors.disabled },
  btnMutedDisabled: { opacity: 0.45 },
  btnPressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  btnText: { fontSize: 15, fontWeight: "700" },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  mark: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  markC: { color: "#fff", fontWeight: "800" },
});
