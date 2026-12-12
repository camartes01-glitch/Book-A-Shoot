import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import { Platform, StyleSheet } from "react-native";
import { radiusSm, touchTarget } from "@/src/constants/theme";

export type AppleCredential = {
  identityToken: string;
  nonce: string;
  authorizationCode?: string;
  fullName?: string;
};

/** Opens Apple's sign-in sheet. Returns null when the customer closes it. */
export async function signInWithApple(): Promise<AppleCredential | null> {
  // Apple signs the hash of this value; our server checks it against the original
  const nonce = `${Crypto.randomUUID()}${Crypto.randomUUID()}`.replace(/-/g, "");
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  try {
    const result = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!result.identityToken) throw new Error("Apple did not complete the sign-in. Please try again.");
    return {
      identityToken: result.identityToken,
      nonce,
      authorizationCode: result.authorizationCode ?? undefined,
      // Apple sends the name only the first time
      fullName: [result.fullName?.givenName, result.fullName?.familyName].filter(Boolean).join(" ") || undefined,
    };
  } catch (e: any) {
    if (e?.code === "ERR_REQUEST_CANCELED") return null;
    throw new Error("Apple sign-in failed. Please try again or use another sign-in option.");
  }
}

/** Apple's own button, shown on iPhone and iPad only. */
export function AppleSignInButton({ onPress }: { onPress: () => void }) {
  if (Platform.OS !== "ios") return null;
  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={radiusSm}
      style={styles.button}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  button: { width: "100%", height: touchTarget },
});
