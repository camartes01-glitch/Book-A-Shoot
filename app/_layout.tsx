import { useEffect } from "react";
import { LogBox, Platform } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider, useAppStore } from "@/src/state/AppProvider";
import { colors } from "@/src/constants/theme";
import { prefetchAllAppImages } from "@/src/utils/imagePrefetcher";
import { AppBottomNav } from "@/src/components/AppBottomNav";
import { ContactDetailsPrompt } from "@/src/components/ContactDetailsPrompt";

// Suppress harmless React Native Web touch responder rejection notice
LogBox.ignoreLogs([
  "ScrollView doesn't take rejection well - scrolls anyway",
  "ScrollView doesn't take rejection well",
]);

if (Platform.OS === "web" && typeof window !== "undefined") {
  const origError = console.error;
  const origWarn = console.warn;
  console.error = (...args: any[]) => {
    if (
      typeof args[0] === "string" &&
      args[0].includes("ScrollView doesn't take rejection well")
    ) {
      return;
    }
    origError.apply(console, args);
  };
  console.warn = (...args: any[]) => {
    if (
      typeof args[0] === "string" &&
      args[0].includes("ScrollView doesn't take rejection well")
    ) {
      return;
    }
    origWarn.apply(console, args);
  };
}

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 400, fade: true });

function HideSplashWhenReady() {
  const { ready } = useAppStore();
  useEffect(() => {
    prefetchAllAppImages();
    if (ready) {
      void SplashScreen.hideAsync();
      return;
    }
    const timer = setTimeout(() => {
      void SplashScreen.hideAsync();
    }, 1500);
    return () => clearTimeout(timer);
  }, [ready]);
  return null;
}

export default function RootLayout() {
  useEffect(() => {
    prefetchAllAppImages();
  }, []);
  return (
    <SafeAreaProvider>
      <AppProvider>
        <HideSplashWhenReady />
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="landing" />
          <Stack.Screen name="about" />
          <Stack.Screen name="services" />
          <Stack.Screen name="blogs" />
          <Stack.Screen name="blog/indian-wedding-photography-trends-2026" />
          <Stack.Screen name="contact" />
          <Stack.Screen name="photographers/[service]/[city]" />
          <Stack.Screen name="cinematography/[service]/[city]" />
          <Stack.Screen name="terms" />
          <Stack.Screen name="privacy" />

          <Stack.Screen name="(auth)" />
          <Stack.Screen name="auth/callback" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="booking" />
          <Stack.Screen name="bookings" />
          <Stack.Screen name="chat" />
          <Stack.Screen name="events" />
          <Stack.Screen name="+not-found" />
        </Stack>
        <AppBottomNav />
        <ContactDetailsPrompt />
      </AppProvider>
    </SafeAreaProvider>
  );
}
