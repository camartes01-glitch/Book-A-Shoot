import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AppNotification, Booking, EventDay, PackageTierId, ProviderLocationPreference } from "@/src/types/booking";
import type { CustomerProfile } from "@/src/types/booking";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
import * as authApi from "@/src/services/authApi";
import * as bookingApi from "@/src/services/bookingApi";
import { addNotification, getNotifications, markAllRead, deleteNotification as deleteNotificationStore, deleteNotifications as deleteNotificationsStore, clearAllNotifications as clearAllNotificationsStore, subscribeNotifications } from "@/src/services/notificationsStore";
import { runEngineTick, runReplacementTick } from "@/src/services/notificationEngine";
import { resolveNotificationRoute } from "@/src/domain/notificationRouting";
import { buildNotificationContent, categoryForType } from "@/src/domain/notificationContent";
import { getDraftResumeRoute, isLocalWizardBooking, selectActiveWizardDraft } from "@/src/domain/bookingRequest";
import { mergeEventDayPatch } from "@/src/domain/defaults";
import { isCompletedBooking } from "@/src/domain/bookingFilters";
import type { BudgetFeasibilityResult } from "@/src/engine/pricing";
import { router } from "expo-router";
import { InAppNotificationToast } from "@/src/components/InAppNotificationToast";
import { PostEventRatingModal } from "@/src/components/PostEventRatingModal";
import { getPendingReviewBooking } from "@/src/services/reviewApi";
import { pushNotificationService } from "@/src/services/pushNotificationService";
import { markNotificationRead } from "@/src/services/notificationsStore";
import { selectionFeedback } from "@/src/utils/haptics";
import { normalizeRouteParam } from "@/src/utils/routeParam";
import { makeId } from "@/src/utils/id";

const WELCOME_SHOWN_KEY_PREFIX = "camartes-customer:welcome_shown:";

/** Notification types delivered by a pre-scheduled OS notification. */
const OS_SCHEDULED_TYPES = new Set<string>(["draft_resume_nudge", "draft_followup_nudge", "event_reminder", "marketing_nudge"]);

/** Cheap change-detector for the bookings list (every save bumps updatedAt). */
function bookingListSignature(list: Booking[]): string {
  return list
    .map((b) => `${b.bookingId}|${b.updatedAt}|${b.status}|${b.remoteStatus ?? ""}|${b.assigned_photographers?.length ?? 0}`)
    .join(",");
}

async function maybeSendWelcomeNotification(profile: CustomerProfile): Promise<void> {
  const key = `${WELCOME_SHOWN_KEY_PREFIX}${profile.customerId}`;
  try {
    const already = await AsyncStorage.getItem(key);
    if (already) return;
    await AsyncStorage.setItem(key, "1");
  } catch {
    return;
  }
  const { title, body } = buildNotificationContent("welcome", { customerName: profile.name }, `welcome-${profile.customerId}`);
  await addNotification({
    id: makeId("ntf"),
    title,
    body,
    type: "welcome",
    category: categoryForType("welcome"),
    createdAt: new Date().toISOString(),
    read: false,
    userId: profile.customerId,
    data: { customerId: profile.customerId },
  });
}

type AppContextValue = {
  ready: boolean;
  profile: CustomerProfile | null;
  login: (emailOrPhone: string, password: string) => Promise<void>;
  signup: (input: { name: string; email: string; phone: string; password: string }) => Promise<void>;
  loginWithGoogle: (idToken: string, nonce?: string) => Promise<CustomerProfile>;
  loginWithApple: (credential: Parameters<typeof authApi.loginWithApple>[0]) => Promise<CustomerProfile>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateProfile: (patch: Partial<CustomerProfile>) => Promise<void>;

  bookings: Booking[];
  refreshBookings: () => Promise<void>;

  activeDraft: Booking | null;
  startNewBooking: () => Promise<Booking>;
  loadDraft: (bookingId: string) => Promise<Booking | null>;
  clearActiveDraft: () => void;
  addDay: () => Promise<Booking>;
  duplicateLastDay: () => Promise<void>;
  duplicateEventDay: (dayId: string) => Promise<void>;
  updateDay: (dayId: string | string[], patch: Partial<EventDay>) => Promise<void>;
  deleteDay: (dayId: string) => Promise<void>;
  reorderDays: (orderedDayIds: string[]) => Promise<void>;
  updateDeliverables: (patch: Partial<Booking["deliverables"]>) => Promise<void>;
  updateExpectedDelivery: (date: string) => Promise<void>;
  submitBudget: (budget: number) => Promise<BudgetFeasibilityResult>;
  selectPackage: (tier: PackageTierId) => Promise<void>;
  setProviderLocationPreference: (pref: ProviderLocationPreference) => Promise<void>;
  loadVendorMatches: () => Promise<void>;
  selectVendor: (vendorId: string) => Promise<void>;
  submitVendorRequest: () => Promise<Booking>;
  /** Saves edits to an already-sent request (same id; its photographers are notified). */
  updateSentRequest: () => Promise<{ booking: Booking; updated: boolean; notifiedCount: number }>;
  respondToCounterOffer: (action: "accept" | "decline") => Promise<void>;
  confirmBooking: () => Promise<void>;
  confirmPhotographer: (bookingId: string, providerId: string) => Promise<Booking>;
  markPaymentComplete: () => Promise<void>;
  cancelBooking: (bookingId: string) => Promise<void>;
  deleteBooking: (bookingId: string) => Promise<void>;
  deleteDraft: (bookingId: string) => Promise<void>;
  reopenForMatching: (bookingId: string) => Promise<void>;
  searchAgainBooking: (booking: Booking) => Promise<Booking>;

  notifications: AppNotification[];
  refreshNotifications: () => Promise<void>;
  markNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  deleteNotifications: (ids: string[]) => Promise<void>;
  clearAllNotifications: () => Promise<void>;
};

const Ctx = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activeDraft, setActiveDraft] = useState<Booking | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activeToastNotification, setActiveToastNotification] = useState<AppNotification | null>(null);
  const [pendingReviewBooking, setPendingReviewBooking] = useState<Booking | null>(null);
  /** Bookings whose rating prompt was already shown in this app session: never shown twice per session. */
  const promptedReviewIdsRef = useRef<Set<string>>(new Set());
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const initialLoadDoneRef = useRef(false);
  const activeDraftRef = useRef<Booking | null>(null);
  /** Monotonic counter so only the latest day save publishes its result. */
  const daySaveSeqRef = useRef(0);
  const bookingsRef = useRef<Booking[]>(bookings);
  const profileRef = useRef<CustomerProfile | null>(profile);
  useEffect(() => {
    activeDraftRef.current = activeDraft;
  }, [activeDraft]);
  useEffect(() => {
    bookingsRef.current = bookings;
  }, [bookings]);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const upsertLocalBooking = useCallback((updated: Booking) => {
    setActiveDraft((prev) => {
      if (!prev || prev.bookingId === updated.bookingId) return updated;
      return prev;
    });
    setBookings((list) => {
      const idx = list.findIndex((b) => b.bookingId === updated.bookingId);
      if (idx === -1) return [updated, ...list];
      const next = [...list];
      next[idx] = updated;
      return next;
    });
  }, []);

  const refreshBookings = useCallback(async () => {
    const current = await authApi.getStoredProfile();
    if (!current) return;
    const list = await bookingApi.listBookings(current.customerId);
    // Skip the state update (and a full re-render of every booking screen)
    // when nothing actually changed since the last poll.
    setBookings((prev) => (bookingListSignature(prev) === bookingListSignature(list) ? prev : list));
    setActiveDraft((prev) => {
      if (prev) {
        const updated = list.find(
          (b) => b.bookingId === prev.bookingId || (prev.remoteBookingId != null && b.remoteBookingId === prev.remoteBookingId),
        );
        if (updated) {
          if (prev.updatedAt > updated.updatedAt) return prev;
          return updated;
        }
        if (isLocalWizardBooking(prev) && !prev.remoteBookingId) return prev;
      }
      return selectActiveWizardDraft(list);
    });
  }, []);

  const refreshNotifications = useCallback(async () => {
    setNotifications(await getNotifications());
  }, []);

  const adoptAuthenticatedBookings = useCallback(async (customerId: string) => {
    try {
      const allStored = await bookingApi.readAllBookings();
      const local = allStored.filter((b) => b.customerId === customerId);
      if (local.length > 0) {
        setBookings((prev) => (prev.length === 0 ? local : prev));
      }
      const list = await bookingApi.listBookings(customerId);
      setBookings(list);
      setActiveDraft((prev) => {
        if (prev && isLocalWizardBooking(prev) && !prev.remoteBookingId) {
          return list.find((b) => b.bookingId === prev.bookingId) ?? prev;
        }
        if (prev) {
          const updated = list.find(
            (b) => b.bookingId === prev.bookingId || (prev.remoteBookingId != null && b.remoteBookingId === prev.remoteBookingId),
          );
          if (updated) {
            if (prev.updatedAt > updated.updatedAt) return prev;
            return updated;
          }
          if (isLocalWizardBooking(prev) && !prev.remoteBookingId) return prev;
        }
        return selectActiveWizardDraft(list);
      });
    } catch {
      /* Auth already succeeded. Booking list/KYC errors must not unwind the session. */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fallbackTimer = setTimeout(() => {
      if (!cancelled) setReady(true);
    }, 1500);

    (async () => {
      try {
        // 1. Instant local hydration (0ms) so bookings & profile never start at 0/empty
        const cachedProfile = await authApi.getStoredProfile();
        if (cachedProfile && !cancelled) {
          setProfile(cachedProfile);
          const allStored = await bookingApi.readAllBookings();
          const local = allStored.filter((b) => b.customerId === cachedProfile.customerId);
          if (local.length > 0 && !cancelled) {
            setBookings(local);
            setActiveDraft(selectActiveWizardDraft(local));
          }
        }

        const stored = await Promise.race([
          authApi.restoreSession(),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
        ]);
        if (cancelled) return;
        // A slow network must not sign the customer out: keep the cached
        // profile when session restore times out.
        const effective = stored ?? cachedProfile ?? null;
        setProfile(effective);
        if (effective) {
          await adoptAuthenticatedBookings(effective.customerId);
        }
        if (!cancelled) setNotifications(await getNotifications());
      } catch {
        /* Ignore network startup errors so app boots cleanly */
      } finally {
        clearTimeout(fallbackTimer);
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(fallbackTimer);
    };
  }, [adoptAuthenticatedBookings]);

  useEffect(() => subscribeNotifications(() => void refreshNotifications()), [refreshNotifications]);

  // Tapping a draft reminder (OS banner or in-app toast) must open THAT draft,
  // not whichever draft happens to be active.
  const openDraftFromNotification = useCallback(async (notif: AppNotification): Promise<boolean> => {
    if (notif.type !== "draft_resume_nudge" && notif.type !== "draft_followup_nudge") return false;
    const bookingId = notif.bookingId || (notif.data?.booking_id as string | undefined);
    if (!bookingId) return false;
    const draft = await bookingApi.getBooking(bookingId);
    if (!draft || !isLocalWizardBooking(draft)) {
      router.push({ pathname: "/bookings/[bookingId]", params: { bookingId } });
      return true;
    }
    activeDraftRef.current = draft;
    setActiveDraft(draft);
    router.push(getDraftResumeRoute(draft) as any);
    return true;
  }, []);

  useEffect(() => {
    pushNotificationService.setTapHandler(openDraftFromNotification);
    return () => pushNotificationService.setTapHandler(null);
  }, [openDraftFromNotification]);

  // Push notifications initialization
  useEffect(() => {
    pushNotificationService.init(profile?.customerId).catch(() => {});
  }, [profile?.customerId]);

  // Periodic polling for notifications every 12 seconds (foreground only — the
  // OS push channel covers the background; polling there just drains battery
  // and loads the backend). Overlapping polls are skipped, never stacked.
  useEffect(() => {
    let inFlight = false;
    const poll = async () => {
      if (inFlight || AppState.currentState !== "active") return;
      inFlight = true;
      try {
        if (profileRef.current) {
          await refreshBookings();
          await runEngineTick(bookingsRef.current, profileRef.current);
        }

        const fresh = await getNotifications();
        setNotifications(fresh);

        if (!initialLoadDoneRef.current) {
          fresh.forEach((n) => seenNotifIdsRef.current.add(n.id));
          initialLoadDoneRef.current = true;
          return;
        }

        const brandNew = fresh.filter((n) => !n.read && !seenNotifIdsRef.current.has(n.id));
        if (brandNew.length > 0) {
          const newest = brandNew[0];
          brandNew.forEach((n) => seenNotifIdsRef.current.add(n.id));
          setActiveToastNotification(newest);
          selectionFeedback().catch(() => {});

          // System banner for live updates. Reminder types are delivered by
          // their own OS schedule (they fire even with the app closed), so
          // presenting them again here would show the customer a duplicate.
          if (!newest.type || !OS_SCHEDULED_TYPES.has(newest.type)) {
            void pushNotificationService.presentLocalNotification(newest.title, newest.body, {
              sender_id: newest.userId || newest.firmId,
              sender_name: newest.firmName,
              booking_id: newest.bookingId,
              type: newest.type,
            });
          }
        }
      } catch {
        // Ignore network poll errors
      } finally {
        inFlight = false;
      }
    };

    const timer = setInterval(() => void poll(), 12000);
    return () => clearInterval(timer);
  }, []);

  // Separate, slower-cadence tick for automatic firm-replacement dispatch —
  // it makes its own per-booking network calls (wave-aware refresh + vendor
  // matching), so it runs far less often than the lightweight notification
  // poll above to avoid unnecessary calls.
  useEffect(() => {
    const tick = async () => {
      if (!profileRef.current) return;
      try {
        await runReplacementTick(bookingsRef.current, profileRef.current);
      } catch {
        // Non-fatal — retried next cycle.
      }
    };
    const timer = setInterval(() => void tick(), 60000);
    return () => clearInterval(timer);
  }, []);

  // Post-event rating slider check: when app is ready or bookings update,
  // check if any completed shoot has not been rated yet.
  useEffect(() => {
    if (!ready || bookings.length === 0) return;
    let cancelled = false;
    const checkReviews = async () => {
      try {
        const candidate = await getPendingReviewBooking(bookings);
        const candidateId = candidate ? candidate.remoteBookingId || candidate.bookingId : "";
        // Ask at most once each time the app is opened, so rating one shoot never opens the next
        if (!cancelled && candidate && candidateId && promptedReviewIdsRef.current.size === 0) {
          // Subtle delay so screen transition finishes before slider appears
          setTimeout(() => {
            if (cancelled || promptedReviewIdsRef.current.size > 0) return;
            promptedReviewIdsRef.current.add(candidateId);
            setPendingReviewBooking(candidate);
          }, 1200);
        }
      } catch {
        // best effort
      }
    };
    void checkReviews();
    return () => {
      cancelled = true;
    };
  }, [ready, bookings]);

  const handleToastPress = useCallback((notif: AppNotification) => {
    setActiveToastNotification(null);
    if (notif.id) {
      void markNotificationRead(notif.id);
    }
    if (notif.type === "draft_resume_nudge" || notif.type === "draft_followup_nudge") {
      void openDraftFromNotification(notif);
      return;
    }
    const route = resolveNotificationRoute(notif, bookingsRef.current);
    router.push(route.params ? { pathname: route.pathname as any, params: route.params } : (route.pathname as any));
  }, [openDraftFromNotification]);

  const login = useCallback(
    async (emailOrPhone: string, password: string) => {
      const result = await authApi.login(emailOrPhone, password);
      setProfile(result);
      await adoptAuthenticatedBookings(result.customerId);
      void maybeSendWelcomeNotification(result);
    },
    [adoptAuthenticatedBookings],
  );

  const signup = useCallback(
    async (input: { name: string; email: string; phone: string; password: string }) => {
      const result = await authApi.signup(input);
      setProfile(result);
      await adoptAuthenticatedBookings(result.customerId);
      void maybeSendWelcomeNotification(result);
    },
    [adoptAuthenticatedBookings],
  );

  const loginWithGoogle = useCallback(
    async (idToken: string, nonce?: string) => {
      const result = await authApi.loginWithGoogle(idToken, nonce);
      setProfile(result);
      await adoptAuthenticatedBookings(result.customerId);
      void maybeSendWelcomeNotification(result);
      return result;
    },
    [adoptAuthenticatedBookings],
  );

  const loginWithApple = useCallback(
    async (credential: Parameters<typeof authApi.loginWithApple>[0]) => {
      const result = await authApi.loginWithApple(credential);
      setProfile(result);
      await adoptAuthenticatedBookings(result.customerId);
      void maybeSendWelcomeNotification(result);
      return result;
    },
    [adoptAuthenticatedBookings],
  );

  const logout = useCallback(async () => {
    setProfile(null);
    setBookings([]);
    setActiveDraft(null);
    await authApi.logout();
  }, []);

  const deleteAccount = useCallback(async () => {
    await authApi.deleteAccount();
    setProfile(null);
    setBookings([]);
    setActiveDraft(null);
    setNotifications([]);
  }, []);

  const updateProfileFn = useCallback(async (patch: Partial<CustomerProfile>) => {
    const next = await authApi.updateProfile(patch);
    setProfile(next);
  }, []);

  const startNewBooking = useCallback(async () => {
    if (!profile) throw new Error("Sign in first.");
    const booking = await bookingApi.startFreshBooking(profile.customerId);
    setActiveDraft(booking);
    setBookings((list) => {
      const idx = list.findIndex((b) => b.bookingId === booking.bookingId);
      if (idx === -1) return [booking, ...list];
      const next = [...list];
      next[idx] = booking;
      return next;
    });
    return booking;
  }, [profile]);

  const loadDraft = useCallback(async (bookingId: string) => {
    let booking = await bookingApi.getBooking(bookingId);
    if (!booking) {
      booking = bookingsRef.current.find((b) => b.bookingId === bookingId || b.remoteBookingId === bookingId) ?? null;
      if (booking) {
        await bookingApi.saveBooking(booking);
      }
    }
    if (booking) {
      activeDraftRef.current = booking;
      setActiveDraft(booking);
      return booking;
    }
    // If not found, do not wipe an existing active draft with the same id
    if (activeDraftRef.current?.bookingId === bookingId || activeDraftRef.current?.remoteBookingId === bookingId) {
      return activeDraftRef.current;
    }
    setActiveDraft(null);
    return null;
  }, []);

  const clearActiveDraft = useCallback(() => setActiveDraft(null), []);

  const withDraft = useCallback(
    async (fn: (bookingId: string) => Promise<Booking>) => {
      const current = activeDraftRef.current;
      if (!current) throw new Error("No active booking draft.");
      const updated = await fn(current.bookingId);
      // Guard against race conditions where the draft was deleted while fn was processing
      if (activeDraftRef.current?.bookingId !== current.bookingId) {
        return updated;
      }
      upsertLocalBooking(updated);
      return updated;
    },
    [upsertLocalBooking],
  );

  const addDay = useCallback(async () => {
    return withDraft((id) => bookingApi.addDay(id));
  }, [withDraft]);

  const duplicateLastDay = useCallback(async () => {
    await withDraft((id) => bookingApi.duplicateLastDay(id));
  }, [withDraft]);

  const duplicateEventDay = useCallback(
    async (dayId: string) => {
      await withDraft((id) => bookingApi.duplicateExistingDay(id, dayId));
    },
    [withDraft],
  );

  const updateDay = useCallback(
    async (dayId: string | string[], patch: Partial<EventDay>) => {
      const resolved = normalizeRouteParam(dayId);
      const { dayId: _ignoredId, order: _ignoredOrder, ...safePatch } = patch;
      const seq = ++daySaveSeqRef.current;

      // 1. Optimistic in-memory update so the UI reflects the change instantly.
      //    updatedAt is bumped so a background refresh that started earlier can
      //    never replace this newer draft with its older snapshot.
      const cur = activeDraftRef.current;
      const targetDay = cur
        ? resolved
          ? cur.days.find((d) => d.dayId === resolved) ?? null
          : cur.days.length === 1
            ? cur.days[0]
            : null
        : null;
      if (cur && targetDay) {
        const merged = mergeEventDayPatch(targetDay, safePatch);
        const optimistic: Booking = {
          ...cur,
          days: cur.days.map((d) => (d.dayId === targetDay.dayId ? merged : d)),
          updatedAt: new Date().toISOString(),
        };
        activeDraftRef.current = optimistic;
        setActiveDraft(optimistic);
      }

      // 2. One atomic, serialized persist. The pre-patch draft is passed as a
      //    seed so the save self-heals if storage lost the booking.
      const bookingId = cur?.bookingId ?? (resolved ? (await bookingApi.getBookingContainingDay(resolved))?.bookingId : null);
      if (!bookingId) throw new Error("No active booking draft.");
      // Seed only when the day really belongs to the active draft.
      const saved = await bookingApi.updateDay(bookingId, resolved || targetDay?.dayId || "", safePatch, targetDay ? cur : null);
      // A newer edit started while this one was saving: its own save will
      // publish the final state — don't flash this intermediate one.
      if (seq !== daySaveSeqRef.current) return;
      if (activeDraftRef.current?.bookingId === saved.bookingId) activeDraftRef.current = saved;
      upsertLocalBooking(saved);
    },
    [upsertLocalBooking],
  );

  const deleteDay = useCallback(
    async (dayId: string) => {
      await withDraft((id) => bookingApi.deleteDay(id, dayId));
    },
    [withDraft],
  );

  const reorderDays = useCallback(
    async (orderedDayIds: string[]) => {
      await withDraft((id) => bookingApi.reorderDays(id, orderedDayIds));
    },
    [withDraft],
  );

  const updateDeliverables = useCallback(
    async (patch: Partial<Booking["deliverables"]>) => {
      await withDraft((id) => bookingApi.updateDeliverables(id, patch));
    },
    [withDraft],
  );

  const updateExpectedDelivery = useCallback(
    async (date: string) => {
      await withDraft((id) => bookingApi.updateExpectedDelivery(id, date));
    },
    [withDraft],
  );

  const submitBudget = useCallback(
    async (budget: number) => {
      const current = activeDraftRef.current;
      if (!current) throw new Error("No active booking draft.");
      const { booking, feasibility } = await bookingApi.submitBudget(current.bookingId, budget);
      upsertLocalBooking(booking);
      return feasibility;
    },
    [upsertLocalBooking],
  );

  const selectPackage = useCallback(
    async (tier: PackageTierId) => {
      await withDraft((id) => bookingApi.selectPackage(id, tier));
    },
    [withDraft],
  );

  const setProviderLocationPreference = useCallback(
    async (pref: ProviderLocationPreference) => {
      await withDraft((id) => bookingApi.updateProviderLocationPreference(id, pref));
    },
    [withDraft],
  );

  const loadVendorMatches = useCallback(async () => {
    await withDraft((id) => bookingApi.getVendorMatches(id));
  }, [withDraft]);

  const selectVendor = useCallback(
    async (vendorId: string) => {
      await withDraft((id) => bookingApi.selectVendor(id, vendorId));
    },
    [withDraft],
  );

  const submitVendorRequest = useCallback(async () => {
    return withDraft((id) => bookingApi.submitVendorRequest(id));
  }, [withDraft]);

  const updateSentRequest = useCallback(async () => {
    const current = activeDraftRef.current;
    if (!current) throw new Error("No active booking draft.");
    const result = await bookingApi.updateSentRequest(current.bookingId);
    upsertLocalBooking(result.booking);
    void refreshBookings();
    return result;
  }, [upsertLocalBooking, refreshBookings]);

  const respondToCounterOffer = useCallback(
    async (action: "accept" | "decline") => {
      await withDraft((id) => bookingApi.respondToCounterOffer(id, action));
    },
    [withDraft],
  );

  const confirmBooking = useCallback(async () => {
    await withDraft((id) => bookingApi.confirmBooking(id));
  }, [withDraft]);

  const confirmPhotographer = useCallback(
    async (bookingId: string, providerId: string) => {
      // 1. Instant optimistic update across all bookings in store (0ms);
      //    rolled back below if the server refuses.
      const previous = bookingsRef.current.find((b) => b.bookingId === bookingId || b.remoteBookingId === bookingId);
      setBookings((list) =>
        list.map((b) => {
          if (b.bookingId !== bookingId && b.remoteBookingId !== bookingId) return b;
          const updatedPhotographers = (b.assigned_photographers || []).map((firm) => {
            const isThisFirm = firm.provider_id === providerId || firm.id === providerId;
            return {
              ...firm,
              is_confirmed: isThisFirm,
              can_confirm: false,
              has_accepted: isThisFirm ? true : firm.has_accepted,
              contact_unlocked: isThisFirm ? true : firm.contact_unlocked,
            };
          });
          const selectedFirm = (b.assigned_photographers || []).find(
            (f) => f.provider_id === providerId || f.id === providerId,
          );
          return {
            ...b,
            status: "CONFIRMED",
            remoteStatus: "confirmed",
            confirmed_provider_id: providerId,
            selectedVendorId: providerId,
            assigned_photographers: updatedPhotographers,
            contactMasked: false,
            acceptedVendorContact: selectedFirm
              ? {
                  phone: selectedFirm.contact_phone,
                  email: selectedFirm.contact_email,
                  studioName: selectedFirm.name,
                }
              : b.acceptedVendorContact,
            firms_status_message: "Photography partner confirmed",
            updatedAt: new Date().toISOString(),
          };
        }),
      );

      // 2. Confirm on the server, then persist locally
      let updated: Booking;
      try {
        updated = await bookingApi.confirmPhotographer(bookingId, providerId);
      } catch (err) {
        if (previous) upsertLocalBooking(previous);
        throw err;
      }
      upsertLocalBooking(updated);

      // 3. Non-blocking background refresh so UI never blocks
      void refreshBookings();
      return updated;
    },
    [upsertLocalBooking, refreshBookings],
  );

  const markPaymentComplete = useCallback(async () => {
    await withDraft((id) => bookingApi.markPaymentComplete(id));
  }, [withDraft]);

  const cancelBooking = useCallback(
    async (bookingId: string) => {
      await bookingApi.cancelBooking(bookingId);
      await refreshBookings();
      if (activeDraft?.bookingId === bookingId) setActiveDraft(null);
    },
    [refreshBookings, activeDraft],
  );

  const deleteBooking = useCallback(
    async (bookingId: string) => {
      const target =
        bookings.find((b) => b.bookingId === bookingId || b.remoteBookingId === bookingId) ??
        (activeDraftRef.current?.bookingId === bookingId ? activeDraftRef.current : null);

      if (target && isCompletedBooking(target)) {
        throw new Error("Already finished bookings cannot be deleted.");
      }

      // 1. Instant optimistic removal from in-memory bookings (0ms!)
      setBookings((prev) =>
        prev.filter(
          (b) =>
            b.bookingId !== bookingId &&
            b.remoteBookingId !== bookingId &&
            (target ? b.bookingId !== target.bookingId && b.remoteBookingId !== target.remoteBookingId : true),
        ),
      );

      if (
        activeDraftRef.current?.bookingId === bookingId ||
        (target && activeDraftRef.current?.bookingId === target.bookingId)
      ) {
        activeDraftRef.current = null;
        setActiveDraft(null);
      }

      // 2. Perform backend/storage delete (permanently deletes drafts and cancelled requests)
      await bookingApi.deleteBooking(target?.bookingId || bookingId);

      // 3. Non-blocking background sync
      void refreshBookings();
    },
    [bookings, refreshBookings],
  );

  const reopenForMatching = useCallback(
    async (bookingId: string) => {
      const updated = await bookingApi.reopenForMatching(bookingId);
      setActiveDraft(updated);
      await refreshBookings();
    },
    [refreshBookings],
  );

  const searchAgainBooking = useCallback(
    async (booking: Booking) => {
      // Expired / finished searches restart on the SAME request (fresh 24 hours).
      if (bookingApi.canRestartSearchRemotely(booking)) {
        const { booking: restarted } = await bookingApi.restartSearch(booking.bookingId);
        upsertLocalBooking(restarted);
        void refreshBookings();
        return restarted;
      }
      const draft = await bookingApi.cloneBookingForSearchAgain(booking);
      setActiveDraft(draft);
      await refreshBookings();
      return draft;
    },
    [refreshBookings, upsertLocalBooking],
  );

  const markNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await markAllRead();
  }, []);

  const deleteNotification = useCallback(async (id: string) => {
    setNotifications((prev) => prev.filter((n) => String(n.id) !== String(id)));
    await deleteNotificationStore(id);
  }, []);

  const deleteNotifications = useCallback(async (ids: string[]) => {
    const targetIdSet = new Set(ids.map((id) => String(id)));
    setNotifications((prev) => prev.filter((n) => !targetIdSet.has(String(n.id))));
    await deleteNotificationsStore(ids);
  }, []);

  const clearAllNotifications = useCallback(async () => {
    setNotifications([]);
    await clearAllNotificationsStore();
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      profile,
      login,
      signup,
      loginWithGoogle,
      loginWithApple,
      logout,
      deleteAccount,
      updateProfile: updateProfileFn,
      bookings,
      refreshBookings,
      activeDraft,
      startNewBooking,
      loadDraft,
      clearActiveDraft,
      addDay,
      duplicateLastDay,
      duplicateEventDay,
      updateDay,
      deleteDay,
      reorderDays,
      updateDeliverables,
      updateExpectedDelivery,
      submitBudget,
      selectPackage,
      setProviderLocationPreference,
      loadVendorMatches,
      selectVendor,
      submitVendorRequest,
      updateSentRequest,
      respondToCounterOffer,
      confirmBooking,
      confirmPhotographer,
      markPaymentComplete,
      cancelBooking,
      deleteBooking,
      deleteDraft: deleteBooking,
      reopenForMatching,
      searchAgainBooking,
      notifications,
      refreshNotifications,
      markNotificationsRead,
      deleteNotification,
      deleteNotifications,
      clearAllNotifications,
    }),
    [
      ready,
      profile,
      login,
      signup,
      loginWithGoogle,
      loginWithApple,
      logout,
      deleteAccount,
      updateProfileFn,
      bookings,
      refreshBookings,
      activeDraft,
      startNewBooking,
      loadDraft,
      clearActiveDraft,
      addDay,
      duplicateLastDay,
      duplicateEventDay,
      updateDay,
      deleteDay,
      reorderDays,
      updateDeliverables,
      updateExpectedDelivery,
      submitBudget,
      selectPackage,
      setProviderLocationPreference,
      loadVendorMatches,
      selectVendor,
      submitVendorRequest,
      updateSentRequest,
      respondToCounterOffer,
      confirmBooking,
      confirmPhotographer,
      markPaymentComplete,
      cancelBooking,
      deleteBooking,
      reopenForMatching,
      searchAgainBooking,
      notifications,
      refreshNotifications,
      markNotificationsRead,
      deleteNotification,
      deleteNotifications,
      clearAllNotifications,
    ],
  );

  return (
    <Ctx.Provider value={value}>
      <InAppNotificationToast
        notification={activeToastNotification}
        onPress={handleToastPress}
        onDismiss={() => setActiveToastNotification(null)}
      />
      <PostEventRatingModal
        visible={Boolean(pendingReviewBooking)}
        booking={pendingReviewBooking}
        customerName={profile?.name || "Customer"}
        onClose={() => setPendingReviewBooking(null)}
        onSubmitSuccess={() => {
          setPendingReviewBooking(null);
          void refreshBookings();
        }}
      />
      {children}
    </Ctx.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAppStore must be used within AppProvider");
  return ctx;
}
