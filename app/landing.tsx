/**
 * Book A Shoot — Marketing Landing Page
 *
 * The unauthenticated entry experience shown before the Login screen.
 * Replaces the previous direct-to-login routing for users without a session.
 *
 * Design updates:
 *  - Eyebrows completely removed across all sections
 *  - Flowing river lines placed at the START (top) of each Why Us card
 *  - Multi-event section redesigned: left heading, right description & button (no 4 cards)
 *  - "Bundle Events" removed from navbar
 *  - Thinner font weight for headings (fontWeight: "600")
 *  - No color scrim on cta.png; text positioned on the left
 *  - Real images from post-login app on service cards
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Link, router, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { UniversalFooter } from "@/src/components/UniversalFooter";
import { UniversalNavbar } from "@/src/components/UniversalNavbar";
import { SEOHead } from "@/src/components/SEOHead";
import { SEOImage } from "@/src/components/SEOImage";
import { ORGANIZATION_SCHEMA, WEBSITE_SCHEMA } from "@/src/constants/seoSchemas";
import { SEO_CITIES, cityPath } from "@/src/seo/seoContent";
import { headingProps } from "@/src/components/seo/SeoBlocks";
import { ReelsTeaser } from "@/src/components/reels/ReelsTeaser";
import Svg, { Path, Polygon } from "react-native-svg";
import {
  ArrowRight,
  ChevronRight,
  Clock,
  ExternalLink,
  Heart,
  MapPin,
  Menu,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from "lucide-react-native";
import { colors, radius, radiusSm, spacing } from "@/src/constants/theme";
import { categoryImageFor } from "@/src/constants/homeMedia";
import { useAppStore } from "@/src/state/AppProvider";

// ─────────────────────────────────────────────────────────────────────────────
// Data
// ─────────────────────────────────────────────────────────────────────────────

// Desktop hero slides — Optimized WebP with descriptive SEO alt text
const DESKTOP_HERO_SLIDES = [
  {
    id: "1",
    headline: "Every Moment\nDeserves to Be\nRemembered",
    sub: "Book 100% KYC-verified photographers & cinematographers for your special day — in minutes.",
    alt: "Verified Indian wedding photography and cinematography capturing bride and groom celebration",
    image:
      Platform.OS === "web"
        ? { uri: "/hero1.webp" }
        : require("@/assets/images/hero1.webp"),
  },
  {
    id: "2",
    headline: "Pre-Wedding\nStories That\nLast Forever",
    sub: "Cinematic shoots, aerial drone coverage, and candid moments — matched with top studios.",
    alt: "Cinematic pre-wedding photoshoot with aerial drone coverage and candid couple portrait",
    image:
      Platform.OS === "web"
        ? { uri: "/hero2.webp" }
        : require("@/assets/images/hero2.webp"),
  },
  {
    id: "3",
    headline: "Weddings,\nBirthdays &\nEvery Celebration",
    sub: "From grand wedding mandaps to intimate rituals — our verified network covers every occasion.",
    alt: "Grand Indian wedding ceremony and festive celebration photography by verified studio",
    image:
      Platform.OS === "web"
        ? { uri: "/hero3.webp" }
        : require("@/assets/images/hero3.webp"),
  },
] as const;

// Phone hero slides — Optimized WebP with descriptive SEO alt text
const PHONE_HERO_SLIDES = [
  {
    id: "1",
    headline: "Every Moment\nDeserves to Be\nRemembered",
    sub: "Book 100% KYC-verified photographers & cinematographers for your special day in minutes.",
    alt: "Verified wedding photographer capturing bride and groom moments",
    image:
      Platform.OS === "web"
        ? { uri: "/phonehero1.webp" }
        : require("@/assets/images/phonehero1.webp"),
  },
  {
    id: "2",
    headline: "Pre-Wedding\nStories That\nLast Forever",
    sub: "Cinematic shoots, aerial drone coverage, and candid moments matched with top studios.",
    alt: "Couple pre-wedding outdoor romantic photoshoot",
    image:
      Platform.OS === "web"
        ? { uri: "/phonehero2.webp" }
        : require("@/assets/images/phonehero2.webp"),
  },
  {
    id: "3",
    headline: "Weddings,\nBirthdays &\nCelebrations",
    sub: "From grand wedding mandaps to intimate rituals — our verified network covers every occasion.",
    alt: "Traditional Indian family celebration event photography coverage",
    image:
      Platform.OS === "web"
        ? { uri: "/phonehero3.webp" }
        : require("@/assets/images/phonehero3.webp"),
  },
] as const;

const STATS = [
  {
    icon: ShieldCheck,
    value: "Top Professionals",
    label: "Handpicked & Gear-Audited Studios",
  },
  {
    icon: SlidersHorizontal,
    value: "Customised Budget",
    label: "Tailored Packages in Your Range",
  },
  {
    icon: Clock,
    value: "On-Time Delivery",
    label: "Contractual Album Deadlines",
  },
] as const;

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Tell Us About Your Event",
    desc: "Share your event type, date, city, and required deliverables (drone, candid, video). Takes under 2 minutes.",
  },
  {
    step: "02",
    title: "Instant Smart Matchmaking",
    desc: "Our engine pairs you with verified studios near you, ranked by style, past reviews, and real-time availability.",
  },
  {
    step: "03",
    title: "Confirm & Get Captured",
    desc: "Lock your booking with milestone protection and auto-replacement assurance. Arrive on your day, relax, and celebrate.",
  },
] as const;

// Helper to get authentic post-login images
function getHomepageServiceImage(id: string) {
  if (id === "bride_making") return categoryImageFor("mehendi");
  if (id === "groom_making") return categoryImageFor("wedding");
  if (id === "sangeet") return categoryImageFor("led_wall");
  if (id === "reception") return categoryImageFor("wedding");
  if (id === "haldi") return categoryImageFor("haldi");
  if (id === "mehendi") return categoryImageFor("mehendi");
  if (id === "pooja") return categoryImageFor("pooja");
  return categoryImageFor(id);
}

// Professional Services List with real app images
const SERVICES = [
  { id: "wedding", label: "Wedding Ceremony", tagline: "Sacred vows & grand mandap moments" },
  { id: "pre_wedding", label: "Pre-Wedding", tagline: "Cinematic narratives & scenic visuals" },
  { id: "bride_making", label: "Bride Making", tagline: "Bridal getting-ready & candid jewelry" },
  { id: "groom_making", label: "Groom Making", tagline: "Regal safa tying & baraat prep" },
  { id: "sangeet", label: "Sangeet Night", tagline: "High-energy dances & stage celebration" },
  { id: "birthday", label: "Birthday", tagline: "Milestone birthdays & cake smashes" },
  { id: "baby_shoot", label: "Baby Shoot", tagline: "Tender newborn poses & toddler joy" },
  { id: "maternity_shoot", label: "Maternity", tagline: "Motherhood elegance & glowing grace" },
  { id: "corporate_event", label: "Corporate Summit", tagline: "Conferences, galas & executive PR" },
  { id: "product_shoot", label: "Product & Studio", tagline: "Clean e-commerce packshots & styling" },
  { id: "pooja", label: "Sacred Pooja", tagline: "Auspicious Vedic rituals & homams" },
] as const;


// Why Book A Shoot — KYC Verified emphasized
const WHY_US = [
  {
    icon: ShieldCheck,
    title: "100% KYC-Verified Firms",
    desc: "Every studio is vetted through government identity records, GSTIN certificates, professional camera hardware audits, and past client reviews.",
  },
  {
    icon: Zap,
    title: "Instant Smart Matching",
    desc: "Get paired in seconds with available studios tailored to your aesthetic style and budget — zero awkward negotiation calls.",
  },
  {
    icon: RotateCcw,
    title: "Auto-Replacement Guarantee",
    desc: "If an assigned firm ever has an emergency or rejects within 1 hour, our automated backfill instantly pairs an equally qualified replacement.",
  },
  {
    icon: Clock,
    title: "Strict Delivery Timelines",
    desc: "Contractually guaranteed deadlines for raw rushes, curated proofs, and 4K cinematic exports with live status tracking.",
  },
] as const;

// Blog posts for homepage preview
const HOMEPAGE_BLOGS = [
  {
    id: "indian-wedding-photography-trends-2026",
    image:
      Platform.OS === "web"
        ? { uri: "/blog1.webp" }
        : require("@/assets/images/blog1.webp"),
    tag: "Wedding Photography",
    readTime: "8–10 min read",
    title: "Indian Wedding Photography Trends 2026: From Perfect Poses to Real Stories",
    sub: "Discover how Indian weddings are moving beyond stiff poses to candid storytelling, cinematic films, Reels, drone coverage, and personalised visual narratives.",
  },
];

// Navbar ordered: How It Works -> About Us -> Services -> Blogs -> Partner with Us
const NAV_ITEMS = [
  { id: "how-it-works", label: "How It Works" },
  { id: "about", label: "About Us" },
  { id: "services", label: "Services" },
  { id: "blogs", label: "Blogs" },
  { id: "contact", label: "Contact Us" },
  { id: "partner", label: "Partner with Us" },
] as const;

// ─────────────────────────────────────────────────────────────────────────────
// River Flow Lines Subcomponent (At the TOP / START of the card)
// ─────────────────────────────────────────────────────────────────────────────

function RiverFlowLines() {
  return (
    <View style={styles.riverLinesContainer} pointerEvents="none">
      <Svg width="100%" height="70" viewBox="0 0 400 70" preserveAspectRatio="none">
        {/* Upper Stream */}
        <Path
          d="M0,25 C70,5 140,55 220,20 C300,-5 350,45 400,25"
          fill="none"
          stroke={colors.primary}
          strokeWidth="2.5"
          strokeOpacity="0.22"
        />
        {/* Main Flowing River */}
        <Path
          d="M0,40 C60,18 130,68 210,35 C290,8 340,58 400,38"
          fill="none"
          stroke={colors.primary}
          strokeWidth="1.8"
          strokeOpacity="0.28"
        />
        {/* Lower Current */}
        <Path
          d="M0,52 C80,30 150,72 230,45 C310,22 360,62 400,48"
          fill="none"
          stroke={colors.primary}
          strokeWidth="1.2"
          strokeOpacity="0.16"
        />
      </Svg>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

// Track if intro splash has already run in the current session (resets on browser reload)
let hasShownSplash = false;

export default function LandingPage() {
  const windowDimensions = useWindowDimensions();
  const W = Math.max(
    windowDimensions.width || 0,
    Platform.OS === "web" && typeof window !== "undefined" && window.innerWidth ? window.innerWidth : 0,
    Platform.OS === "web" ? 390 : 360
  );
  const insets = useSafeAreaInsets();

  // Scroll-driven navbar
  const scrollY = useRef(new Animated.Value(0)).current;
  const mainScrollRef = useRef<ScrollView>(null);
  const [howItWorksY, setHowItWorksY] = useState(650);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.title = "Book A Shoot — Hire KYC-Verified Photographers & Cinematographers";
    }
  }, []);

  // Splash Screen Intro Animation (centered zoom-in logo) — Only on first open or reload
  const [showSplash, setShowSplash] = useState(!hasShownSplash);
  const splashScale = useRef(new Animated.Value(0.8)).current;
  const splashOpacity = useRef(new Animated.Value(0)).current;
  const splashContainerOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (hasShownSplash) {
      setShowSplash(false);
      return;
    }
    hasShownSplash = true;

    Animated.sequence([
      Animated.parallel([
        Animated.timing(splashScale, {
          toValue: 1.05,
          duration: 1100,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(splashOpacity, {
          toValue: 1,
          duration: 750,
          easing: Easing.out(Easing.ease),
          useNativeDriver: Platform.OS !== "web",
        }),
      ]),
      Animated.delay(250),
      Animated.parallel([
        Animated.timing(splashScale, {
          toValue: 1.18,
          duration: 550,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(splashContainerOpacity, {
          toValue: 0,
          duration: 550,
          easing: Easing.in(Easing.ease),
          useNativeDriver: Platform.OS !== "web",
        }),
      ]),
    ]).start(() => {
      setShowSplash(false);
    });
  }, []);

  const navBgOpacity = scrollY.interpolate({
    inputRange: [0, 90],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const navTextColor = scrollY.interpolate({
    inputRange: [0, 90],
    outputRange: ["rgba(255,255,255,1)", "rgba(17,24,39,1)"],
    extrapolate: "clamp",
  });
  const navBorderOpacity = scrollY.interpolate({
    inputRange: [60, 90],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const whiteLogoOpacity = scrollY.interpolate({
    inputRange: [0, 70],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const colorLogoOpacity = scrollY.interpolate({
    inputRange: [0, 70],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  // Hero carousel
  const carouselRef = useRef<ScrollView>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const autoPlayRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const isWide = W >= 720;
  const heroSlides = isWide ? DESKTOP_HERO_SLIDES : PHONE_HERO_SLIDES;
  const heroH = isWide ? Math.min(660, Math.round(W * 1.12)) : Math.min(Math.max(Math.round(W * 1.40), 520), 600);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [playBadgeHovered, setPlayBadgeHovered] = useState(false);
  const [appStoreBadgeHovered, setAppStoreBadgeHovered] = useState(false);

  const advanceSlide = useCallback(() => {
    setActiveSlide((prev) => {
      const next = (prev + 1) % heroSlides.length;
      carouselRef.current?.scrollTo({ x: W * next, animated: true });
      return next;
    });
  }, [W, heroSlides.length]);

  const resetAutoPlay = useCallback(() => {
    clearInterval(autoPlayRef.current);
    autoPlayRef.current = setInterval(advanceSlide, 4800);
  }, [advanceSlide]);

  useEffect(() => {
    resetAutoPlay();
    return () => clearInterval(autoPlayRef.current);
  }, [resetAutoPlay]);

  const onCarouselScrollEnd = (e: { nativeEvent: { contentOffset: { x: number } } }) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / W);
    setActiveSlide(idx);
    resetAutoPlay();
  };

  const { profile, startNewBooking } = useAppStore();
  const isLoggedIn = Boolean(profile);

  const goToLogin = () => {
    if (isLoggedIn) {
      router.push("/(tabs)");
    } else {
      router.push("/(auth)/login");
    }
  };

  const startingRef = useRef(false);
  const goToBooking = async () => {
    if (!isLoggedIn) {
      router.push("/(auth)/login");
      return;
    }
    // Start a fresh draft and open its event editor (the days list bounces
    // back home when there is no active draft).
    if (startingRef.current) return;
    startingRef.current = true;
    try {
      const booking = await startNewBooking();
      const firstDayId = booking.days[0]?.dayId;
      router.push(firstDayId ? `/booking/day/${firstDayId}` : "/booking/new");
    } catch {
      router.push("/(tabs)");
    } finally {
      startingRef.current = false;
    }
  };

  const goToServices = () => router.push("/services");
  const goToAbout = () => router.push("/about");
  const goToBlogs = () => router.push("/blogs");
  const goToContact = () => router.push("/contact");
  const openPartner = () => Linking.openURL("https://camartes.com");

  const handleNavClick = (id: string) => {
    if (id === "services") {
      goToServices();
    } else if (id === "about") {
      goToAbout();
    } else if (id === "blogs") {
      goToBlogs();
    } else if (id === "contact") {
      goToContact();
    } else if (id === "partner") {
      openPartner();
    } else if (id === "how-it-works") {
      mainScrollRef.current?.scrollTo({ y: howItWorksY - 70, animated: true });
    }
  };

  const renderHeroSlide = (slide: (typeof heroSlides)[number], idx: number) => (
    <View key={slide.id} style={[styles.heroSlide, { width: W, height: heroH, minHeight: isWide ? 600 : 520, flexShrink: 0 }]}>
      <SEOImage
        src={slide.image}
        alt={(slide as any).alt || "Book A Shoot verified event photography"}
        priority={idx === 0}
        width={W}
        height={heroH}
        style={styles.heroImg}
        resizeMode="cover"
      />
      <View style={[styles.heroScrim, !isWide && styles.phoneHeroScrim]} />
      <View
        style={[
          styles.heroContent,
          isWide
            ? {
              paddingTop: insets.top + 76,
              paddingHorizontal: 56,
              justifyContent: "center",
            }
            : {
              paddingTop: insets.top + 50,
              paddingHorizontal: spacing.lg,
              justifyContent: "flex-end",
              paddingBottom: 48,
            },
        ]}
      >
        <Text
          {...(idx === 0 ? headingProps(1) : {})}
          style={[styles.heroHeadline, isWide ? styles.heroHeadlineWide : styles.heroHeadlinePhone]}
        >
          {slide.headline}
        </Text>
        <Text style={[styles.heroSub, isWide ? { maxWidth: 440 } : styles.heroSubPhone]}>{slide.sub}</Text>
        <View style={[styles.heroCtas, !isWide && styles.heroCtasPhone]}>
          <Pressable
            id={`hero-book-now-${idx}`}
            onPress={goToBooking}
            style={({ pressed }) => [styles.heroPrimaryBtn, !isWide && styles.heroPrimaryBtnPhone, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Book a photographer now"
          >
            <Text style={styles.heroPrimaryText}>Book Now</Text>
            <ArrowRight size={18} color={colors.white} />
          </Pressable>
          <Pressable
            id={`hero-how-it-works-${idx}`}
            onPress={() => handleNavClick("how-it-works")}
            style={({ pressed }) => [styles.heroGhostBtn, !isWide && styles.heroGhostBtnPhone, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Learn how it works"
          >
            <Text style={styles.heroGhostText}>How it works</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <SEOHead
        title="Book A Shoot — Hire KYC-Verified Photographers & Cinematographers"
        description="Book vetted, 100% KYC-verified photography and cinematography studios across Hyderabad, Bangalore, and Andhra Pradesh with guaranteed milestone escrow and 1-hour auto-backfill."
        canonicalPath="/"
        ogImage="/hero1.webp"
        keywords={[
          "book a shoot",
          "wedding photographers",
          "hire photographers hyderabad",
          "candid wedding photography",
          "cinematography studios",
          "drone photography",
          "event photographers bangalore",
        ]}
        structuredData={[ORGANIZATION_SCHEMA, WEBSITE_SCHEMA]}
      />

      {/* ── Initial Opening Splash Animation ───────────────────────────── */}
      {showSplash && (
        <Animated.View
          style={[styles.splashContainer, { opacity: splashContainerOpacity }]}
          pointerEvents="none"
        >
          <Animated.Image
            source={
              Platform.OS === "web"
                ? { uri: "/book-a-shoot-wordmark.png" }
                : require("@/assets/images/book-a-shoot-wordmark.png")
            }
            style={[
              styles.splashLogo,
              {
                opacity: splashOpacity,
                transform: [{ scale: splashScale }],
              },
            ]}
            resizeMode="contain"
          />
        </Animated.View>
      )}

      {/* ── Universal Constant Navbar ──────────────────────────────────────── */}
      <UniversalNavbar activeRoute="home" />

      {/* ── Main Scroll ─────────────────────────────────────────────────── */}
      <Animated.ScrollView
        ref={mainScrollRef as any}
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        nestedScrollEnabled={true}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false },
        )}
      >
        {/* ── HERO CAROUSEL ─────────────────────────────────────────── */}
        <View style={{ width: "100%", height: heroH, minHeight: isWide ? 600 : 520 }}>
          <ScrollView
            ref={carouselRef}
            horizontal
            pagingEnabled
            nestedScrollEnabled={true}
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            onMomentumScrollEnd={onCarouselScrollEnd}
            style={{ width: "100%", height: heroH, minHeight: isWide ? 600 : 520 }}
            contentContainerStyle={{ width: W * heroSlides.length, minHeight: isWide ? 600 : 520 }}
          >
            {heroSlides.map((slide, idx) => renderHeroSlide(slide, idx))}
          </ScrollView>
          {/* Dot indicators */}
          <View style={styles.dotRow}>
            {heroSlides.map((_, i) => (
              <Pressable
                key={i}
                onPress={() => {
                  carouselRef.current?.scrollTo({ x: W * i, animated: true });
                  setActiveSlide(i);
                  resetAutoPlay();
                }}
                style={[styles.dot, i === activeSlide && styles.dotActive]}
                accessibilityRole="button"
                accessibilityLabel={`Go to slide ${i + 1}`}
              />
            ))}
          </View>
        </View>

        {/* ── STATS STRIP ───────────────────────────────────────────── */}
        <View style={[styles.statsStrip, !isWide && styles.statsStripPhone]}>
          {STATS.map((s, i) => {
            const Icon = s.icon;
            return (
              <View
                key={s.value}
                style={[styles.statItem, !isWide && styles.statItemPhone, i < STATS.length - 1 && styles.statDivider]}
              >
                <View style={[styles.statIconWrap, !isWide && styles.statIconWrapPhone]}>
                  <Icon size={isWide ? 18 : 15} color={colors.primary} />
                </View>
                <Text style={[styles.statValue, !isWide && styles.statValuePhone]}>{s.value}</Text>
                {isWide ? <Text style={styles.statLabel}>{s.label}</Text> : null}
              </View>
            );
          })}
        </View>

        {/* ── REELS VIDEOGRAPHY ─────────────────────────────────────── */}
        <ReelsTeaser width={W} isWide={isWide} />

        {/* ── HOW IT WORKS (Eyebrow Removed) ────────────────────────── */}
        <View
          style={[styles.section, isWide && styles.sectionWide]}
          onLayout={(e) => setHowItWorksY(e.nativeEvent.layout.y)}
        >
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>How Book A Shoot Works</Text>
            <Text style={styles.sectionSub}>
              From event details to beautifully captured memories — in three simple steps.
            </Text>
          </View>

          <View style={[styles.stepsRow, isWide && styles.stepsRowWide]}>
            {HOW_IT_WORKS.map((s) => (
              <View key={s.step} style={[styles.stepCard, isWide && styles.stepCardWide]}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>{s.step}</Text>
                </View>
                <Text style={styles.stepTitle}>{s.title}</Text>
                <Text style={styles.stepDesc}>{s.desc}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── SERVICES (Eyebrow Removed, Real App Images) ───────────── */}
        <View style={styles.servicesSection}>
          <View style={[styles.sectionHead, { paddingHorizontal: isWide ? 56 : spacing.xl }]}>
            <Text style={[styles.sectionTitle, styles.titleLight]}>
              Every Occasion, Captured Professionally
            </Text>
            <Text style={[styles.sectionSub, styles.subLight]}>
              From intimate rituals like Bride Making to grand multi-day celebrations — our verified studios cover every event.
            </Text>
          </View>

          <ScrollView
            horizontal
            nestedScrollEnabled={true}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.servicesScroll,
              { paddingHorizontal: isWide ? 56 : spacing.xl },
            ]}
          >
            {SERVICES.map((svc) => (
              <Pressable
                key={svc.id}
                id={`service-card-${svc.id}`}
                onPress={goToServices}
                style={({ pressed }) => [styles.serviceCardWithImage, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`View ${svc.label} photography details`}
              >
                {/* Real image from post-login app */}
                <View style={styles.serviceImageFrame}>
                  <Image
                    source={getHomepageServiceImage(svc.id)}
                    style={styles.serviceCoverImg}
                    resizeMode="cover"
                  />
                  <View style={styles.serviceImageScrim} />
                </View>

                <Text style={styles.serviceLabel}>{svc.label}</Text>
                <Text style={styles.serviceTagline}>{svc.tagline}</Text>
                <View style={styles.serviceArrowRow}>
                  <Text style={styles.serviceArrowText}>Details</Text>
                  <ArrowRight size={14} color="rgba(255,255,255,0.85)" />
                </View>
              </Pressable>
            ))}
          </ScrollView>

          {/* View All Services Button */}
          <View style={styles.viewAllServicesWrap}>
            <Pressable
              id="view-all-services-btn"
              onPress={goToServices}
              style={({ pressed }) => [styles.viewAllServicesBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="View all event services"
            >
              <Text style={styles.viewAllServicesText}>View All Event Services</Text>
              <ArrowRight size={16} color={colors.primaryDark} />
            </Pressable>
          </View>
        </View>

        {/* ── MULTI-EVENT SECTION (Authentic Swiggy-Style Feature Showcase) ── */}
        <View style={[styles.multiEventSection, isWide && styles.multiEventSectionWide]}>
          <View style={[styles.multiEventCard, isWide && styles.multiEventCardWide]}>
            <View style={[styles.multiEventRow, isWide && styles.multiEventRowWide]}>
              {/* Left Column: Clear, High-Intent Product Pitch */}
              <View style={[styles.multiEventLeft, isWide && styles.multiEventLeftWide]}>
                <Text style={[styles.multiEventHeadline, isWide && styles.multiEventHeadlineWide]}>
                  Have multiple events?{"\n"}
                  <Text style={{ color: colors.primaryDark }}>Well, you can book all of them at a time.</Text>
                </Text>

                <Text style={styles.multiEventSub}>
                  Lock the best photographers in your city before anyone else does. Auspicious dates fill up fast—reserve one verified team of photographers across your entire celebration calendar.
                </Text>

                <View style={styles.perksList}>
                  <View style={styles.perkItem}>
                    <View style={styles.perkDot} />
                    <Text style={styles.perkText}>
                      <Text style={styles.perkTitle}>Same Verified Photographers: </Text>
                      One production team from Haldi to Reception ensures seamless chemistry and identical color grading.
                    </Text>
                  </View>

                  <View style={styles.perkItem}>
                    <View style={styles.perkDot} />
                    <Text style={styles.perkText}>
                      <Text style={styles.perkTitle}>Beat the Date Rush: </Text>
                      Top studios in Hyderabad and Bengaluru accept only one anchor wedding per weekend. Secure yours early.
                    </Text>
                  </View>

                  <View style={styles.perkItem}>
                    <View style={styles.perkDot} />
                    <Text style={styles.perkText}>
                      <Text style={styles.perkTitle}>Bundled Pricing: </Text>
                      One consolidated booking with milestone escrow protection and multi-event package rates.
                    </Text>
                  </View>
                </View>

                <Pressable
                  id="bundle-events-cta-btn"
                  onPress={goToBooking}
                  style={({ pressed }) => [styles.multiEventBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.multiEventBtnText}>Book Multiple Events</Text>
                  <ArrowRight size={18} color={colors.white} />
                </Pressable>
              </View>

              {/* Right Column: Multiple Events Showcase Image (Flush top-to-bottom, diagonal slant) */}
              <View style={[styles.multiEventRight, isWide && styles.multiEventRightWide]}>
                <SEOImage
                  src={
                    Platform.OS === "web"
                      ? "/multipleevents.webp"
                      : require("@/assets/images/multipleevents.webp")
                  }
                  alt="Multi-event wedding celebration photography coverage across Haldi, Sangeet, Muhurtham and Reception"
                  priority={false}
                  style={[
                    styles.multipleEventsImg,
                    Platform.OS === "web"
                      ? ({
                        clipPath: isWide
                          ? "polygon(90px 0%, 100% 0%, 100% 100%, 0% 100%)"
                          : "polygon(0% 24px, 100% 0%, 100% 100%, 0% 100%)",
                      } as any)
                      : null,
                  ]}
                  resizeMode="cover"
                />
                {isWide && (
                  <Svg
                    style={styles.diagonalSvgOverlay}
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    <Polygon points="0,0 100,0 0,100" fill={colors.white} />
                  </Svg>
                )}
              </View>
            </View>
          </View>
        </View>

        {/* ── WHY CHOOSE US (Orange Heading, Eyebrow Removed, River Lines at TOP/START) ── */}
        <View style={[styles.section, isWide && styles.sectionWide]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, styles.sectionTitleOrange]}>
              Why Book A Shoot
            </Text>
            <Text style={styles.sectionSub}>
              We've re-engineered event photography booking from the ground up with 100% KYC-verified firms and zero cancellation risk.
            </Text>
          </View>

          {isWide ? (
            <View style={[styles.whyGrid, styles.whyGridWide]}>
              {WHY_US.map((w) => {
                const IconComp = w.icon;
                return (
                  <View key={w.title} style={[styles.whyCard, styles.whyCardWide]}>
                    {/* River-like flowing lines placed at the START (top) of the card */}
                    <RiverFlowLines />

                    <View style={styles.whyIconWrap}>
                      <IconComp size={22} color={colors.primary} />
                    </View>
                    <Text style={styles.whyTitle}>{w.title}</Text>
                    <Text style={styles.whyDesc}>{w.desc}</Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.whyPhoneContainer}>
              <ScrollView
                horizontal
                nestedScrollEnabled={true}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.whyScrollPhone}
                decelerationRate="fast"
                snapToInterval={Math.max(Math.min(W * 0.82, 300), 260) + 14}
              >
                {WHY_US.map((w) => {
                  const IconComp = w.icon;
                  const cardW = Math.max(Math.min(W * 0.82, 300), 260);
                  return (
                    <View
                      key={w.title}
                      style={[
                        styles.whyCard,
                        styles.whyCardPhone,
                        { width: cardW, minWidth: cardW, flexShrink: 0 },
                      ]}
                    >
                      <RiverFlowLines />
                      <View style={styles.whyIconWrap}>
                        <IconComp size={22} color={colors.primary} />
                      </View>
                      <Text style={styles.whyTitle}>{w.title}</Text>
                      <Text style={styles.whyDesc}>{w.desc}</Text>
                    </View>
                  );
                })}
              </ScrollView>
              <View style={styles.carouselDotsRow}>
                {WHY_US.map((_, i) => (
                  <View key={i} style={styles.miniDot} />
                ))}
              </View>
            </View>
          )}
        </View>

        {/* ── CITIES (Orange Section) ─────── */}
        <View style={styles.citiesSectionDistinct}>
          <View style={[styles.citiesInner, isWide && styles.sectionWide]}>
            <View style={styles.sectionHead}>
              <Text {...headingProps(2)} style={[styles.citiesTitleOnOrange, !isWide && styles.citiesTitlePhone]}>
                Available in Top Destinations
              </Text>
              <Text style={styles.citiesSubOnOrange}>
                Serving clients across premier wedding and celebration hubs with dedicated local studios.
              </Text>
            </View>

            {/* Each city is a crawlable link to its own landing page. */}
            <View style={styles.cityPills}>
              {SEO_CITIES.map((city) => (
                <Link key={city.slug} href={cityPath(city.slug) as Href} asChild>
                  <Pressable
                    id={`city-chip-${city.slug}`}
                    style={({ pressed }) => [styles.cityPill, pressed && styles.pressed]}
                    accessibilityLabel={`Photographers in ${city.name}`}
                  >
                    <MapPin size={16} color={colors.primaryDark} />
                    <Text style={styles.cityPillText}>{city.name}</Text>
                  </Pressable>
                </Link>
              ))}
            </View>
            <Link href={"/photographers" as Href} style={styles.citiesAllLink}>
              See all cities and services →
            </Link>
          </View>
        </View>

        {/* ── BLOG SECTION (Eyebrow Removed, blog1.png and blog2.png) ── */}
        <View style={[styles.blogSection, isWide && styles.sectionWide]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, styles.sectionTitleOrange]}>
              Stories, Guides & Behind-the-Lens Insights
            </Text>
            <Text style={styles.sectionSub}>
              Insider planning secrets, camera techniques, and styling ideas straight from India's elite photographers.
            </Text>
          </View>

          {/* ── Featured Blog Article (Single Pillar Article) ── */}
          <View style={styles.featuredBlogWrapper}>
            {HOMEPAGE_BLOGS.map((blog) => (
              <Pressable
                key={blog.id}
                onPress={goToBlogs}
                style={({ pressed }) => [
                  styles.homepageBlogCard,
                  isWide ? styles.homepageBlogCardWideFeatured : styles.homepageBlogCardPhone,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={blog.title}
              >
                <View
                  style={[
                    styles.homepageBlogImgFrame,
                    isWide ? styles.homepageBlogImgFrameWide : styles.homepageBlogImgFramePhone,
                  ]}
                >
                  <SEOImage
                    src={blog.image}
                    alt="Indian Wedding Photography Trends 2026 candid documentary celebration"
                    priority={false}
                    style={styles.homepageBlogImg}
                    resizeMode="cover"
                  />
                  <View style={styles.blogTagOverlay}>
                    <Text style={styles.blogTagText}>{blog.tag}</Text>
                  </View>
                </View>

                <View style={[styles.homepageBlogBody, isWide && styles.homepageBlogBodyWide]}>
                  <View style={styles.blogMetaRow}>
                    <Clock size={13} color={colors.muted} />
                    <Text style={styles.blogMetaText}>{blog.readTime}</Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>•</Text>
                    <Text style={styles.blogMetaText}>September 2026</Text>
                  </View>

                  <Text style={[styles.homepageBlogTitle, isWide && styles.homepageBlogTitleWide]}>
                    {blog.title}
                  </Text>
                  <Text style={styles.homepageBlogSub}>
                    {blog.sub}
                  </Text>

                  <View style={styles.readArticleRow}>
                    <Text style={styles.readArticleText}>Read Full Article</Text>
                    <ArrowRight size={15} color={colors.primaryDark} />
                  </View>
                </View>
              </Pressable>
            ))}
          </View>

          <View style={styles.viewAllBlogsWrap}>
            <Pressable
              id="view-all-blogs-btn"
              onPress={goToBlogs}
              style={({ pressed }) => [styles.viewAllBlogsBtn, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.viewAllBlogsText}>View All Blogs & Insights</Text>
              <ArrowRight size={16} color={colors.primaryDark} />
            </Pressable>
          </View>
        </View>

        {/* ── GET THE APP SECTION (Website Only) ───────────────────────── */}
        {Platform.OS === "web" && (
          <View style={[styles.downloadAppSection, isWide ? styles.downloadAppSectionWide : styles.downloadAppSectionPhone]}>
            <View style={[styles.downloadAppCard, isWide ? styles.downloadAppCardWide : styles.downloadAppCardPhone]}>
              {/* Background: download.png for desktop / phonedownload.png for mobile */}
              <Image
                source={
                  Platform.OS === "web"
                    ? { uri: isWide ? "/download.png" : "/phonedownload.png" }
                    : isWide
                      ? require("@/assets/images/download.png")
                      : require("@/assets/images/phonedownload.png")
                }
                style={[styles.downloadBgImage, !isWide && styles.downloadBgImagePhone]}
                resizeMode="cover"
              />

              {/* Heading, Description & Google Play CTA (Centered in Mobile, Left-aligned on Desktop) */}
              <View style={[styles.downloadContentLeft, isWide ? styles.downloadContentLeftWide : styles.downloadContentLeftPhone]}>
                <Text style={[styles.downloadTitle, isWide ? styles.downloadTitleWide : styles.downloadTitlePhone]}>
                  Get the Book A Shoot App now!
                </Text>
                <Text style={[styles.downloadSub, isWide ? styles.downloadSubWide : styles.downloadSubPhone]}>
                  For seamless booking, real-time photographer tracking, instant milestone chat, and live shoot updates right at your fingertips.
                </Text>
                {/* App Store & Google Play Store Badges */}
                <View style={[styles.storeBadgesRow, !isWide && styles.storeBadgesRowPhone]}>
                  <Pressable
                    onPress={() => Linking.openURL("https://play.google.com/store/apps/details?id=com.camartes.customer")}
                    onHoverIn={() => setPlayBadgeHovered(true)}
                    onHoverOut={() => setPlayBadgeHovered(false)}
                    style={({ pressed }) => [
                      styles.storeBadgeBtn,
                      playBadgeHovered && styles.storeBadgeBtnHovered,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="link"
                    accessibilityLabel="Get it on Google Play"
                  >
                    <Image
                      source={
                        Platform.OS === "web"
                          ? { uri: "/google-play-badge.png" }
                          : require("@/assets/images/google-play-badge.png")
                      }
                      style={styles.googlePlayBadgeImg}
                      resizeMode="contain"
                    />
                  </Pressable>

                  <Pressable
                    onHoverIn={() => setAppStoreBadgeHovered(true)}
                    onHoverOut={() => setAppStoreBadgeHovered(false)}
                    style={({ pressed }) => [
                      styles.storeBadgeBtn,
                      appStoreBadgeHovered && styles.storeBadgeBtnHovered,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Download on the App Store (Coming Soon)"
                  >
                    <Image
                      source={
                        Platform.OS === "web"
                          ? { uri: "/app-store-badge.png" }
                          : require("@/assets/images/app-store-badge.png")
                      }
                      style={styles.appStoreBadgeImg}
                      resizeMode="contain"
                    />
                  </Pressable>
                </View>
              </View>

              {/* QR Code overlay inside phone mockup (both Desktop and Mobile) */}
              <View style={[styles.downloadQrWrapper, isWide ? styles.downloadQrWrapperWide : styles.downloadQrWrapperPhone]}>
                <View style={[styles.qrCodeFrame, !isWide && styles.qrCodeFramePhone]}>
                  <Image
                    source={
                      Platform.OS === "web"
                        ? { uri: "/qrcode.png" }
                        : require("@/assets/images/qrcode.png")
                    }
                    style={[styles.qrCodeImage, !isWide && styles.qrCodeImagePhone]}
                    resizeMode="contain"
                  />
                  <Text style={[styles.qrCodeLabel, !isWide && styles.qrCodeLabelPhone]}>Scan to Download</Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* ── LAST SECTION: CTA BANNER (cta.png as Whole Background Image, NO COLOR COVER LAYER, Left-Aligned) ── */}
        <View style={[styles.ctaBannerWrapper, !isWide && styles.ctaBannerWrapperPhone]}>
          <SEOImage
            src={
              Platform.OS === "web"
                ? "/cta.webp"
                : require("@/assets/images/cta.webp")
            }
            alt="Ready to book verified photographers and cinematographers with guaranteed milestone escrow"
            priority={false}
            style={styles.ctaBackgroundImage}
            resizeMode="cover"
          />

          {/* No color scrim or cover layer — image displayed as is */}
          <View style={[styles.ctaLeftContainer, isWide ? styles.ctaLeftContainerWide : styles.ctaLeftContainerPhone]}>
            <Text style={[styles.ctaTitleLeft, isWide ? styles.ctaTitleLeftWide : styles.ctaTitleLeftPhone]}>
              Ready to Book Your{"\n"}
              <Text style={{ color: colors.primaryDark }}>Verified Photographer?</Text>
            </Text>

            <Text style={[styles.ctaSubLeft, !isWide && styles.ctaSubLeftPhone]}>
              Join thousands of families and businesses who trust Book A Shoot for life's most precious celebrations.
            </Text>

            <Pressable
              id="cta-banner-get-started"
              onPress={goToBooking}
              style={({ pressed }) => [styles.ctaBtnOrange, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Get started with Book A Shoot"
            >
              <Text style={styles.ctaBtnTextWhite}>Get Started Free</Text>
              <ArrowRight size={18} color={colors.white} />
            </Pressable>

            <Text style={[styles.ctaDisclaimerLeft, !isWide && styles.ctaDisclaimerLeftPhone]}>
              100% KYC-Verified Studios · Automated Replacement Guarantee · Transparent Escrow
            </Text>
          </View>
        </View>

        {/* ── Constant Universal Footer ────────────────────────────────── */}
        <UniversalFooter />
      </Animated.ScrollView>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: { flex: 1 },

  // ── Splash Screen Intro ────────────────────────────────────────────────
  splashContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    backgroundColor: "#FFF8F0", // Warm Beige background
    alignItems: "center",
    justifyContent: "center",
  },
  splashLogo: {
    width: 340,
    height: 142,
    maxWidth: "82%",
  },

  // ── Navbar ─────────────────────────────────────────────────────────────

  navbar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 50,
  },
  navBgLayer: {
    backgroundColor: colors.bg,
  },
  navBorder: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: colors.border,
  },
  navInner: {
    height: 80,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
  },
  navInnerWide: {
    paddingHorizontal: 56,
  },
  navLogoContainer: {
    width: 220,
    height: 56,
    position: "relative",
    justifyContent: "center",
  },
  navLogo: {
    width: 220,
    height: 56,
  },
  navLogoOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  navLinks: {
    flexDirection: "row",
    gap: spacing.lg,
  },
  navLink: {
    paddingVertical: spacing.sm,
  },
  navLinkText: {
    fontSize: 14,
    fontWeight: "500",
  },
  navActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  navLoginBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  navLoginText: {
    fontSize: 14,
    fontWeight: "600",
  },
  navBookBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    borderRadius: radius,
  },
  navBookText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "700",
  },

  // ── Phone Navbar & Drawer ──────────────────────────────────────────────
  navInnerPhone: {
    height: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
  },
  navLogoContainerPhone: {
    width: 135,
    height: 34,
    position: "relative",
    justifyContent: "center",
  },
  navLogoPhone: {
    width: 135,
    height: 34,
  },
  navActionsPhone: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  navBookBtnPhone: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    shadowColor: colors.primaryDark,
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  navBookTextPhone: {
    color: colors.white,
    fontSize: 13,
    fontWeight: "700",
  },
  navMenuBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  mobileMenuOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    backgroundColor: "#FFF8F0", // Warm Beige background
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  mobileMenuBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  mobileMenuHeader: {
    height: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: colors.peachBorder,
  },
  mobileMenuCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bgWarm,
    borderWidth: 1,
    borderColor: colors.peachBorder,
  },
  mobileMenuItems: {
    paddingVertical: spacing.xl,
    gap: 12,
  },
  mobileMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(254, 215, 170, 0.4)",
  },
  mobileMenuItemText: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
  },
  mobileMenuFooter: {
    marginTop: "auto",
    gap: 12,
    paddingBottom: 24,
  },
  mobileMenuLoginBtn: {
    borderWidth: 1.5,
    borderColor: colors.primaryDark,
    borderRadius: radius,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
  mobileMenuLoginText: {
    color: colors.primaryDark,
    fontSize: 15,
    fontWeight: "700",
  },
  mobileMenuBookBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: colors.primaryDark,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  mobileMenuBookText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "700",
  },

  // ── Hero ───────────────────────────────────────────────────────────────

  heroSlide: {
    overflow: "hidden",
    flexShrink: 0,
    minHeight: 520,
  },
  heroImg: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },
  heroScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(10,5,0,0.46)",
  },
  phoneHeroScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(10, 5, 0, 0.44)",
  },
  heroContent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
  },
  heroHeadline: {
    fontSize: 38,
    fontWeight: "600",
    color: colors.white,
    lineHeight: 48,
    letterSpacing: -0.5,
  },
  heroHeadlineWide: {
    fontSize: 54,
    lineHeight: 66,
  },
  heroHeadlinePhone: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.white,
    lineHeight: 38,
    letterSpacing: -0.5,
  },
  heroSub: {
    fontSize: 16,
    color: "rgba(255,255,255,0.86)",
    marginTop: spacing.md,
    lineHeight: 25,
    maxWidth: 360,
  },
  heroSubPhone: {
    fontSize: 14,
    color: "rgba(255,255,255,0.92)",
    marginTop: 10,
    lineHeight: 21,
    maxWidth: 340,
  },
  heroCtas: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  heroCtasPhone: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 18,
  },
  heroPrimaryBtn: {
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: radius,
  },
  heroPrimaryBtnPhone: {
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  heroPrimaryText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  heroGhostBtn: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: radius,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.55)",
  },
  heroGhostBtnPhone: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  heroGhostText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "600",
  },
  dotRow: {
    position: "absolute",
    bottom: spacing.xl,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.38)",
  },
  dotActive: {
    backgroundColor: colors.white,
    width: 26,
    borderRadius: 4,
  },

  // ── Stats ──────────────────────────────────────────────────────────────

  statsStrip: {
    flexDirection: "row",
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.lg,
  },
  statsStripPhone: {
    paddingVertical: 14,
    paddingHorizontal: spacing.xs,
  },
  statItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingHorizontal: 4,
    gap: 2,
  },
  statItemPhone: {
    justifyContent: "center",
  },
  statDivider: {
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  statIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FFF7ED",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  statIconWrapPhone: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginBottom: 3,
  },
  statValue: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    letterSpacing: -0.2,
    textAlign: "center",
    marginBottom: 2,
  },
  statValuePhone: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 0,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "400",
    color: colors.muted,
    textAlign: "center",
    lineHeight: 16,
  },
  statLabelPhone: {
    fontSize: 10.5,
    lineHeight: 14,
  },

  // ── Generic Section Chrome ─────────────────────────────────────────────

  section: {
    paddingVertical: 60,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.bg,
  },
  sectionWide: {
    paddingHorizontal: 56,
  },
  sectionHead: {
    alignItems: "center",
    gap: spacing.xs,
    marginBottom: 40,
  },
  sectionTitle: {
    fontSize: 28,
    fontWeight: "600",
    color: colors.text,
    textAlign: "center",
    lineHeight: 36,
    letterSpacing: -0.4,
  },
  sectionTitleOrange: {
    color: colors.primaryDark,
  },
  titleLight: {
    color: colors.white,
  },
  sectionSub: {
    fontSize: 15,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 23,
    maxWidth: 480,
  },
  subLight: {
    color: "rgba(255,255,255,0.85)",
  },

  // ── Steps ─────────────────────────────────────────────────────────────

  stepsRow: {
    gap: spacing.md,
  },
  stepsRowWide: {
    flexDirection: "row",
    gap: spacing.xl,
  },
  stepCard: {
    backgroundColor: colors.white,
    borderRadius: radius,
    padding: spacing.xl,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#111827",
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  stepCardWide: {
    flex: 1,
  },
  stepBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  stepBadgeText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  stepTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 25,
  },
  stepDesc: {
    fontSize: 14,
    color: colors.muted,
    lineHeight: 22,
  },

  // ── Services Section ──────────────────────────────────────────────────

  servicesSection: {
    paddingVertical: 60,
    backgroundColor: colors.primary,
  },
  servicesScroll: {
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  serviceCardWithImage: {
    width: 210,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderRadius: radius,
    padding: spacing.md,
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
  },
  serviceImageFrame: {
    width: "100%",
    height: 120,
    borderRadius: radiusSm,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "rgba(0,0,0,0.2)",
    marginBottom: spacing.xs,
  },
  serviceCoverImg: {
    width: "100%",
    height: "100%",
  },
  serviceImageScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(10, 5, 0, 0.22)",
  },
  serviceLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.white,
  },
  serviceTagline: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
    lineHeight: 17,
  },
  serviceArrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: spacing.xs,
  },
  serviceArrowText: {
    fontSize: 12,
    color: "rgba(255,255,255,0.85)",
    fontWeight: "600",
  },
  viewAllServicesWrap: {
    alignItems: "center",
    marginTop: spacing.lg,
  },
  viewAllServicesBtn: {
    backgroundColor: colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: radius,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  viewAllServicesText: {
    color: colors.primaryDark,
    fontSize: 15,
    fontWeight: "700",
  },

  // ── Multi-Event Section (Swiggy-Grade Feature Spotlight) ─────────────────────

  multiEventSection: {
    paddingVertical: 72,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.bg,
  },
  multiEventSectionWide: {
    paddingHorizontal: 56,
  },
  multiEventCard: {
    backgroundColor: colors.white,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 0,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
    maxWidth: 1120,
    alignSelf: "center",
    width: "100%",
  },
  multiEventCardWide: {
    padding: 0,
  },
  multiEventRow: {
    flexDirection: "column",
  },
  multiEventRowWide: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-between",
    minHeight: 480,
  },
  multiEventLeft: {
    width: "100%",
    padding: 24,
    paddingBottom: 32,
  },
  multiEventLeftWide: {
    width: "52%",
    paddingVertical: 48,
    paddingLeft: 48,
    paddingRight: 24,
    justifyContent: "center",
  },
  multiEventHeadline: {
    fontSize: 28,
    fontWeight: "600",
    color: "#111827",
    lineHeight: 38,
    letterSpacing: -0.5,
  },
  multiEventHeadlineWide: {
    fontSize: 38,
    lineHeight: 46,
  },
  multiEventSub: {
    fontSize: 15,
    color: "#4B5563",
    lineHeight: 25,
    marginTop: 14,
  },
  perksList: {
    marginTop: 24,
    gap: 14,
  },
  perkItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  perkDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primaryDark,
    marginTop: 8,
  },
  perkText: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 22,
    flex: 1,
  },
  perkTitle: {
    fontWeight: "700",
    color: "#111827",
  },
  multiEventBtn: {
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: radius,
    alignSelf: "flex-start",
    marginTop: 28,
    shadowColor: colors.primaryDark,
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  multiEventBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "700",
  },
  multiEventRight: {
    width: "100%",
    height: 260,
    position: "relative",
    overflow: "hidden",
    backgroundColor: colors.bgWarm,
  },
  multiEventRightWide: {
    width: "48%",
    height: "auto",
    alignSelf: "stretch",
  },
  multipleEventsImg: {
    width: "100%",
    height: "100%",
  },
  diagonalSvgOverlay: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: 90,
    height: "100%",
    zIndex: 5,
  },

  // ── Why Us (River Flow Lines at Top) ──────────────────────────────────

  whyGrid: {
    gap: spacing.lg,
  },
  whyGridWide: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.lg,
  },
  whyCard: {
    position: "relative",
    backgroundColor: colors.white,
    borderRadius: radius,
    padding: spacing.xl,
    paddingTop: 36,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#111827",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    overflow: "hidden",
  },
  whyCardWide: {
    width: "48%",
    flexGrow: 1,
    minWidth: 260,
  },
  whyPhoneContainer: {
    width: "100%",
    paddingVertical: spacing.sm,
  },
  whyScrollPhone: {
    flexDirection: "row",
    flexWrap: "nowrap",
    paddingHorizontal: spacing.md,
    gap: spacing.md,
    alignItems: "stretch",
  },
  whyCardPhone: {
    minHeight: 220,
    justifyContent: "flex-start",
    flexShrink: 0,
  },
  carouselDotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.md,
  },
  miniDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    opacity: 0.35,
  },
  riverLinesContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 70,
    overflow: "hidden",
  },
  whyIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.bgWarm,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
    zIndex: 2,
  },
  whyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 25,
    zIndex: 2,
  },
  whyDesc: {
    fontSize: 14,
    color: colors.muted,
    lineHeight: 22,
    zIndex: 2,
  },

  // ── Cities (Orange Section) ──────────────────────────────────────────

  citiesSectionDistinct: {
    paddingVertical: 72,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.primaryDark,
  },
  citiesInner: {
    alignSelf: "center",
    width: "100%",
  },
  citiesTitleOnOrange: {
    fontSize: 30,
    fontWeight: "600",
    color: colors.white,
    textAlign: "center",
    letterSpacing: -0.5,
    marginBottom: spacing.xs,
  },
  citiesSubOnOrange: {
    fontSize: 16,
    color: "#ffedd5",
    textAlign: "center",
    lineHeight: 24,
    maxWidth: 640,
    alignSelf: "center",
  },
  citiesTitlePhone: { fontSize: 24, lineHeight: 32 },
  cityPills: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
    marginTop: 32,
    maxWidth: 760,
    alignSelf: "center",
  },
  cityPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 150,
    justifyContent: "center",
    backgroundColor: colors.white,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  cityPillText: { fontSize: 15, lineHeight: 20, fontWeight: "500", color: "#111827" },
  citiesTriangleLayout: {
    alignItems: "center",
    marginTop: 32,
    gap: 12,
  },
  citiesTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  citiesBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  cityChipOnOrange: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: 999,
    paddingHorizontal: 28,
    paddingVertical: 14,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  cityChipRow: {
    paddingHorizontal: 22,
    paddingVertical: 14,
  },
  cityChipCenter: {
    paddingHorizontal: 26,
    paddingVertical: 14,
  },
  citiesAllLink: {
    marginTop: 24,
    alignSelf: "center",
    fontSize: 15,
    fontWeight: "600",
    color: "#FFE4D2",
  },
  cityNameOnOrange: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },

  // ── Blog Section ──────────────────────────────────────────────────────

  blogSection: {
    paddingTop: 72,
    paddingBottom: 120, // Generous breathing space after blogs
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.bg,
  },
  featuredBlogWrapper: {
    maxWidth: 960,
    width: "100%",
    alignSelf: "center",
  },
  blogCardsRow: {
    gap: spacing.xl,
    maxWidth: 1040,
    alignSelf: "center",
    width: "100%",
  },
  blogCardsRowWide: {
    flexDirection: "row",
  },
  homepageBlogCard: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  homepageBlogCardWide: {
    flex: 1,
  },
  homepageBlogCardWideFeatured: {
    flexDirection: "row",
    minHeight: 280,
  },
  homepageBlogImgFrameWide: {
    width: "44%",
    height: "100%",
    minHeight: 280,
  },
  homepageBlogBodyWide: {
    flex: 1,
    padding: spacing.xl,
    justifyContent: "center",
    gap: 10,
  },
  homepageBlogTitleWide: {
    fontSize: 22,
    lineHeight: 30,
  },
  blogPhoneContainer: {
    width: "100%",
    paddingVertical: spacing.sm,
  },
  blogScrollPhone: {
    paddingHorizontal: spacing.md,
    gap: spacing.md,
    alignItems: "stretch",
  },
  homepageBlogCardPhone: {
    minHeight: 300,
  },
  homepageBlogImgFramePhone: {
    width: "100%",
    height: 160,
    position: "relative",
    backgroundColor: colors.bgWarm,
  },
  homepageBlogImgFrame: {
    width: "100%",
    height: 200,
    position: "relative",
    backgroundColor: colors.bgWarm,
  },
  homepageBlogImg: {
    width: "100%",
    height: "100%",
  },
  blogTagOverlay: {
    position: "absolute",
    bottom: 10,
    left: 10,
    backgroundColor: "rgba(17, 24, 39, 0.85)",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  blogTagText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: "600",
  },
  homepageBlogBody: {
    padding: spacing.lg,
    gap: 6,
  },
  blogMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  blogMetaText: {
    fontSize: 12,
    color: colors.muted,
  },
  homepageBlogTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 25,
  },
  homepageBlogSub: {
    fontSize: 13,
    color: colors.muted,
    lineHeight: 20,
  },
  readArticleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: spacing.xs,
  },
  readArticleText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  viewAllBlogsWrap: {
    alignItems: "center",
    marginTop: spacing.xl,
  },
  viewAllBlogsBtn: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.peachBorder,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 26,
    paddingVertical: 12,
    borderRadius: radius,
  },
  viewAllBlogsText: {
    color: colors.primaryDark,
    fontSize: 14,
    fontWeight: "700",
  },

  // ── Last Section: CTA Banner (cta.png as Whole Background, NO COVER LAYER, Left-Aligned) ──

  ctaBannerWrapper: {
    position: "relative",
    overflow: "hidden",
    minHeight: 460,
    justifyContent: "center",
    marginTop: 84,
    marginBottom: 40,
  },
  ctaBannerWrapperPhone: {
    minHeight: 380,
    marginTop: 40,
  },
  ctaBackgroundImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },
  ctaLeftContainer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: 64,
    maxWidth: 620,
    gap: 16,
    zIndex: 2,
    alignItems: "flex-start",
  },
  ctaLeftContainerWide: {
    paddingLeft: 72,
  },
  ctaLeftContainerPhone: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 40,
    maxWidth: 340,
    gap: 12,
  },
  ctaTitleLeft: {
    fontSize: 32,
    fontWeight: "600",
    color: "#111827",
    textAlign: "left",
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  ctaTitleLeftWide: {
    fontSize: 40,
    lineHeight: 48,
  },
  ctaTitleLeftPhone: {
    fontSize: 24,
    lineHeight: 32,
  },
  ctaSubLeft: {
    fontSize: 16,
    color: "#374151",
    textAlign: "left",
    lineHeight: 25,
    maxWidth: 480,
  },
  ctaSubLeftPhone: {
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 320,
  },
  ctaBtnOrange: {
    marginTop: spacing.xs,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 32,
    paddingVertical: 15,
    borderRadius: radius,
    shadowColor: colors.primaryDark,
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  ctaBtnTextWhite: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  ctaDisclaimerLeft: {
    fontSize: 12,
    color: "#6B7280",
    lineHeight: 18,
    marginTop: 4,
    textAlign: "left",
  },
  ctaDisclaimerLeftPhone: {
    fontSize: 11,
    lineHeight: 16,
    maxWidth: 320,
  },

  // ── Download App Section (Website Only) ──────────────────────────────
  downloadAppSection: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 72,
    backgroundColor: colors.bg,
  },
  downloadAppSectionWide: {
    paddingHorizontal: 56,
  },
  downloadAppSectionPhone: {
    paddingHorizontal: spacing.md,
  },
  downloadAppCard: {
    position: "relative",
    width: "100%",
    maxWidth: 1120,
    alignSelf: "center",
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#FDF8F0",
    borderWidth: 1,
    borderColor: "#F0E4D4",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
    minHeight: 380,
  },
  downloadAppCardWide: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 400,
  },
  downloadAppCardPhone: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "flex-start",
    minHeight: 560,
    paddingBottom: 28,
  },
  downloadBgImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },
  downloadBgImagePhone: {
    ...(Platform.OS === "web" ? ({ objectPosition: "bottom center" } as any) : {}),
  },
  downloadContentLeft: {
    zIndex: 2,
  },
  downloadContentLeftWide: {
    width: "52%",
    paddingLeft: 48,
    paddingRight: 24,
    paddingVertical: 40,
    justifyContent: "center",
  },
  downloadContentLeftPhone: {
    width: "100%",
    paddingHorizontal: 20,
    paddingTop: 36,
    paddingBottom: 20,
    alignItems: "center",
  },
  downloadTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#0F172A",
    lineHeight: 36,
    letterSpacing: -0.5,
  },
  downloadTitleWide: {
    fontSize: 36,
    lineHeight: 44,
  },
  downloadTitlePhone: {
    fontSize: 24,
    lineHeight: 32,
    textAlign: "center",
  },
  downloadSub: {
    fontSize: 15,
    color: "#334155",
    lineHeight: 24,
    marginTop: 12,
    marginBottom: 24,
    maxWidth: 440,
  },
  downloadSubWide: {
    fontSize: 16,
    lineHeight: 25,
  },
  downloadSubPhone: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 340,
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 20,
  },
  storeBadgesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
    marginTop: 4,
  },
  storeBadgesRowPhone: {
    justifyContent: "center",
    alignSelf: "center",
    gap: 10,
  },
  storeBadgeBtn: {
    borderRadius: 8,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
    ...(Platform.OS === "web"
      ? ({
          cursor: "pointer",
          transition: "transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease, opacity 0.2s ease",
        } as any)
      : {}),
  },
  storeBadgeBtnHovered: {
    transform: [{ translateY: -2.5 }, { scale: 1.03 }],
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 4,
  },
  googlePlayBadgeImg: {
    width: 147,
    height: 38,
  },
  appStoreBadgeImg: {
    width: 138,
    height: 38,
  },
  downloadQrWrapper: {
    zIndex: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  downloadQrWrapperWide: {
    position: "absolute",
    left: "71.5%",
    top: "50%",
    transform: [{ translateX: -58 }, { translateY: -68 }],
  },
  downloadQrWrapperPhone: {
    position: "absolute",
    left: "50%",
    bottom: 20,
    transform: [{ translateX: -48 }],
  },
  qrCodeFrame: {
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    padding: 10,
    borderRadius: 14,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.9)",
  },
  qrCodeFramePhone: {
    padding: 8,
    borderRadius: 12,
  },
  qrCodeImage: {
    width: 96,
    height: 96,
  },
  qrCodeImagePhone: {
    width: 80,
    height: 80,
  },
  qrCodeLabel: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 6,
    letterSpacing: 0.2,
  },
  qrCodeLabelPhone: {
    fontSize: 9.5,
    marginTop: 4,
  },

  // ── Footer ────────────────────────────────────────────────────────────

  footer: {
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 40,
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
    alignItems: "center",
  },
  footerWide: {
    paddingHorizontal: 56,
  },
  footerBrand: {
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  footerLogo: {
    width: 220,
    height: 56,
  },
  footerTagline: {
    fontSize: 13,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 280,
  },
  footerLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    justifyContent: "center",
  },
  footerLinksWide: {
    gap: spacing.xl,
  },
  footerLink: {
    paddingVertical: spacing.xs,
  },
  footerLinkText: {
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: "600",
  },
  footerDivider: {
    height: 1,
    backgroundColor: colors.border,
    alignSelf: "stretch",
    marginTop: spacing.sm,
  },
  copyright: {
    fontSize: 12,
    color: colors.disabledText,
    marginBottom: spacing.sm,
  },

  // ── Shared ────────────────────────────────────────────────────────────

  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.975 }],
  },
});
