/**
 * Booking service layer.
 *
 * Wizard drafts stay on-device (Camartes has no draft-booking API).
 * Provider matching reads the live catalog. Submitting a request calls
 * `POST /api/bookings`. Status after that comes from Camartes, never from
 * a client-side accept/reject simulator.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AssignedPhotographer, Booking, BookingStatus, CounterOffer, CustomerProfile, EventDay, PackageTierId, ProviderLocationPreference } from "@/src/types/booking";
import { createEmptyBooking, createEmptyDay, duplicateDay, mergeEventDayPatch } from "@/src/domain/defaults";
import { DEFAULT_EVENT_CATEGORIES } from "@/src/constants/eventCategories";
import { normalizeRouteParam } from "@/src/utils/routeParam";
import {
  applyRemoteSnapshot,
  catalogServiceTypes,
  isLocalWizardBooking,
  isSentRequest,
  parseRemoteBookingList,
  parseRemoteBookingRow,
  remoteBookingIdOf,
  remoteStatusOf,
  selectActiveWizardDraft,
  toCamartesBookingRequest,
  mapCamartesBookingStatus,
} from "@/src/domain/bookingRequest";
import { getBookingEventTitle, getEffectiveBookingStatus, isCompletedBooking, TERMINAL_STATUSES } from "@/src/domain/bookingFilters";
import { buildNotificationContent, categoryForType } from "@/src/domain/notificationContent";
import { checkBudgetFeasibility, generatePackageOptions } from "@/src/engine/pricing";
import { matchVendors, vendorServesCity } from "@/src/engine/matching";
import { resolveProviderSearchTarget } from "@/src/domain/cityResolution";
import { defaultExpectedDeliveryDate, validateBooking, validateBudget } from "@/src/engine/validation";
import { cacheVendorProfile, fetchVendorById, fetchVendorCatalog, getCachedVendorProfile } from "@/src/services/vendorApi";
import { camartesFetch, CamartesApiError, getAuthToken } from "@/src/services/camartesClient";
import { getStoredProfile } from "@/src/services/authApi";
import { makeId } from "@/src/utils/id";
import { addNotification } from "@/src/services/notificationsStore";
import { isDemoAuthMode } from "@/src/config/authMode";
import {
  migrateBookingsToCustomer as migrateStoredBookings,
  mutateBookings,
  readAllBookings as readStoredBookings,
} from "@/src/services/bookingStore";

/**
 * A "Search Again" retry (booking.replacedBookingId set) dispatches to freshly
 * found firms, which reads differently from a first-time request — same trigger
 * point, different copy/type per docs/VENDOR_APP_BACKEND_CHANGES.md's contract.
 */
function buildDispatchNotification(
  booking: Booking,
  assignedProviderIds: string[],
  profile: CustomerProfile,
): { type: "request_sent" | "new_search_dispatched"; title: string; body: string } {
  const firmNames = assignedProviderIds
    .map((id) => booking.matches?.find((m) => m.vendorId === id)?.studioName)
    .filter((n): n is string => Boolean(n));
  const type: "request_sent" | "new_search_dispatched" = booking.replacedBookingId ? "new_search_dispatched" : "request_sent";
  const { title, body } = buildNotificationContent(type, {
    customerName: profile.name,
    eventName: getBookingEventTitle(booking),
    firmCount: assignedProviderIds.length,
    firmNames,
  });
  return { type, title, body };
}

export function readAllBookings(): Promise<Booking[]> {
  return readStoredBookings();
}

/**
 * Re-key local bookings from one customerId to another.
 * Called when email-based profile reconciliation detects a customerId change
 * (e.g., user previously signed in with Google → now signs in with email/password,
 * or vice versa, with the same email address).
 */
export function migrateBookingsToCustomer(oldCustomerId: string, newCustomerId: string): Promise<void> {
  return migrateStoredBookings(oldCustomerId, newCustomerId);
}

function sameBooking(a: Booking, b: Pick<Booking, "bookingId" | "remoteBookingId">): boolean {
  return a.bookingId === b.bookingId || Boolean(b.remoteBookingId && a.remoteBookingId === b.remoteBookingId);
}

/** Pure upsert used inside storage mutators. */
function upsertInto(all: Booking[], next: Booking): Booking[] {
  const idx = all.findIndex((b) => sameBooking(b, next));
  if (idx === -1) return [next, ...all];
  const copy = [...all];
  copy[idx] = next;
  return copy;
}

function stampForSave(booking: Booking): Booking {
  return touch({ ...booking, draftCompletionPct: computeCompletionPct(booking) });
}

function touch(booking: Booking): Booking {
  return { ...booking, updatedAt: new Date().toISOString() };
}

function computeCompletionPct(booking: Booking): number {
  const steps = [
    booking.days.some((d) => d.eventDate && d.eventTypeIds.length && d.location.formattedAddress && d.startTime && d.endTime),
    booking.days.some((d) => d.photography.traditional || d.photography.candid || d.videography.traditional || d.videography.candid),
    !!booking.expectedDeliveryDate,
    booking.budget != null && booking.budget > 0,
    !!booking.selectedPackage,
    !!booking.selectedVendorId,
  ];
  return Math.round((steps.filter(Boolean).length / steps.length) * 100);
}

function sortBookings(bookings: Booking[]): Booking[] {
  return [...bookings].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export function saveBooking(booking: Booking): Promise<Booking> {
  const next = stampForSave(booking);
  return mutateBookings((all) => ({ next: upsertInto(all, next), result: next }));
}

/** Persist `booking` and drop the given superseded ids in one atomic write
 * (used when a local draft id is replaced by the server's booking id). */
function replaceBooking(booking: Booking, supersededIds: Array<string | null | undefined>): Promise<Booking> {
  const next = stampForSave(booking);
  const drop = new Set(supersededIds.filter((id): id is string => Boolean(id)));
  return mutateBookings((all) => {
    const remaining = all.filter(
      (b) => !sameBooking(b, next) && !drop.has(b.bookingId) && !(b.remoteBookingId && drop.has(b.remoteBookingId)),
    );
    return { next: [next, ...remaining], result: next };
  });
}

function bookingLooksLike(local: Booking, remoteId: string): boolean {
  if (!remoteId) return false;
  return (
    local.bookingId === remoteId ||
    local.remoteBookingId === remoteId ||
    local.bookingId?.toLowerCase() === remoteId.toLowerCase() ||
    local.remoteBookingId?.toLowerCase() === remoteId.toLowerCase()
  );
}

function remoteOnlyBooking(customerId: string, remote: ReturnType<typeof parseRemoteBookingList>[number]): Booking {
  const mapped = mapCamartesBookingStatus(remote.status);
  const now = new Date().toISOString();
  const day = createEmptyDay(1);
  if (remote.eventDate) day.eventDate = remote.eventDate;
  if (remote.eventTime) {
    day.startTime = remote.eventTime;
    if (!day.endTime) {
      day.endTime = "18:00";
    }
  }
  if (remote.city && day.location) day.location.city = remote.city;
  if (remote.venueAddress && day.location) day.location.formattedAddress = remote.venueAddress;
  if (remote.eventType) {
    const cat = DEFAULT_EVENT_CATEGORIES.find(
      (c) => c.id.toLowerCase() === remote.eventType!.toLowerCase() || c.label.toLowerCase() === remote.eventType!.toLowerCase()
    );
    day.eventTypeIds = [cat ? cat.id : remote.eventType];
  }
  if (!day.photography.traditional && !day.photography.candid && !day.videography.traditional && !day.videography.candid) {
    day.photography.traditional = true;
    day.photography.traditionalCount = 1;
  }
  if (remote.services?.length) {
    const sLower = remote.services.map((s) => s.toLowerCase());
    if (sLower.some((s) => s.includes("candid photo"))) day.photography.candid = true;
    if (sLower.some((s) => s.includes("trad") && s.includes("photo"))) day.photography.traditional = true;
    if (sLower.some((s) => s.includes("cinemat") || s.includes("candid video"))) day.videography.candid = true;
    if (sLower.some((s) => s.includes("trad") && s.includes("video"))) day.videography.traditional = true;
  }
  if (remote.addOns?.length) {
    const aLower = remote.addOns.map((a) => a.toLowerCase());
    if (aLower.some((a) => a.includes("drone") || a.includes("aerial"))) {
      day.aerial.drones = 1;
    }
  }

  const deliverables = createEmptyBooking(customerId).deliverables;
  if (remote.deliverables?.length) {
    for (const d of remote.deliverables) {
      const dl = d.toLowerCase();
      if (dl.includes("album")) {
        deliverables.photo.album = true;
        const pageMatch = d.match(/(\d+)\s*pages?/i);
        if (pageMatch) {
          deliverables.photo.albumPagesOption = pageMatch[1] as any;
          deliverables.photo.albumPagesCustomCount = parseInt(pageMatch[1], 10);
        }
      }
      if (dl.includes("raw photo")) deliverables.photo.rawPhotos = true;
      if (dl.includes("edited photo")) {
        const edMatch = d.match(/(\d+)/);
        if (edMatch) {
          deliverables.photo.editedPhotosOption = edMatch[1] as any;
          deliverables.photo.editedPhotosCustomCount = parseInt(edMatch[1], 10);
        }
      }
      if (dl.includes("raw video")) deliverables.video.rawVideo = true;
      if (dl.includes("traditional video")) {
        const tvMatch = d.match(/(\d+)/);
        deliverables.video.editedTraditionalVideoCount = tvMatch ? parseInt(tvMatch[1], 10) : 1;
      }
      if (dl.includes("cinematic video")) {
        const cvMatch = d.match(/(\d+)/);
        deliverables.video.editedCinematicVideoCount = cvMatch ? parseInt(cvMatch[1], 10) : 1;
      }
      if (dl.includes("teaser")) {
        deliverables.video.teaserCinematicEnabled = true;
      }
    }
  }

  const rawPkg = remote.packageTier?.toLowerCase();
  const pkgTier: PackageTierId | null =
    rawPkg === "essential" || rawPkg === "signature" || rawPkg === "elite"
      ? (rawPkg as PackageTierId)
      : null;

  const budget = remote.budget && !Number.isNaN(Number(remote.budget)) ? Number(remote.budget) : null;
  const expectedDeliveryDate = remote.expectedDeliveryDate || defaultExpectedDeliveryDate([day]);

  return {
    bookingId: remote.id,
    customerId,
    status: mapped ?? "REQUEST_SENT",
    createdAt: now,
    updatedAt: now,
    days: [day],
    deliverables,
    expectedDeliveryDate,
    budget,
    selectedPackage: pkgTier,
    packageOptions: null,
    providerLocationPreference: null,
    matches: null,
    selectedVendorId: remote.confirmedProviderId || remote.providerId,
    estimatedAmount: null,
    counterOffer: null,
    draftCompletionPct: 100,
    remoteBookingId: remote.id,
    remoteStatus: remote.status,
    firms_status_message: remote.firmsStatusMessage ?? null,
    assigned_count: remote.assignedCount,
    confirmed_provider_id: remote.confirmedProviderId ?? null,
    assigned_photographers: remote.assignedPhotographers,
    eventType: remote.eventType,
    eventName: remote.eventType,
    reviewSubmitted: remote.reviewSubmitted,
  };
}

/** True when `remoteId` is a replacement-wave id already folded into some
 * local booking (see `dispatchReplacementFirms`) — such a row must never be
 * adopted as its own separate booking card. */
function isKnownWaveId(local: Booking[], remoteId: string): boolean {
  return local.some((b) => b.replacementWaveIds?.includes(remoteId));
}

const DELETED_BOOKING_IDS_KEY = "camartes-customer:deleted-booking-ids:v1";

export async function getDeletedBookingIds(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(DELETED_BOOKING_IDS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export async function markBookingAsDeleted(bookingId: string, remoteBookingId?: string | null): Promise<void> {
  try {
    const deleted = await getDeletedBookingIds();
    if (bookingId) deleted.add(bookingId);
    if (remoteBookingId) deleted.add(remoteBookingId);
    await AsyncStorage.setItem(DELETED_BOOKING_IDS_KEY, JSON.stringify(Array.from(deleted)));
  } catch {
    // Non-blocking
  }
}

export function mergeLocalWithRemote(
  local: Booking[],
  remotePayload: unknown,
  customerId: string,
  deletedIds?: Set<string>,
): Booking[] {
  const remote = parseRemoteBookingList(remotePayload);
  const used = new Set<string>();
  const merged: Booking[] = [];
  const seenKeys = new Set<string>();

  for (const booking of local) {
    if (deletedIds && (deletedIds.has(booking.bookingId) || (booking.remoteBookingId && deletedIds.has(booking.remoteBookingId)))) {
      continue;
    }
    const match = remote.find((row) => bookingLooksLike(booking, row.id));
    let processed = booking;
    if (match) {
      if (deletedIds && deletedIds.has(match.id)) continue;
      processed = applyRemoteSnapshot(booking, match);
      used.add(match.id);
    } else if (booking.remoteBookingId && !isLocalWizardBooking(booking) && !TERMINAL_STATUSES.has(booking.status)) {
      // Remote booking was deleted or removed from server - mark terminal so background loops cease
      processed = {
        ...booking,
        status: "CUSTOMER_CANCELLED",
        remoteStatus: "deleted",
        firms_status_message: "Booking request no longer exists.",
      };
    }

    const primaryKey = processed.bookingId || processed.remoteBookingId;
    if (primaryKey && !seenKeys.has(primaryKey)) {
      seenKeys.add(primaryKey);
      if (processed.remoteBookingId) seenKeys.add(processed.remoteBookingId);
      if (processed.bookingId) seenKeys.add(processed.bookingId);
      merged.push(processed);
    }
  }

  for (const row of remote) {
    if (deletedIds && deletedIds.has(row.id)) continue;
    if (used.has(row.id) || seenKeys.has(row.id) || isKnownWaveId(local, row.id)) continue;
    seenKeys.add(row.id);
    merged.push(remoteOnlyBooking(customerId, row));
  }

  return sortBookings(merged);
}

function invalidateMatches(booking: Booking): Pick<Booking, "matches" | "selectedVendorId" | "estimatedAmount"> {
  return {
    matches: null,
    selectedVendorId: null,
    estimatedAmount: null,
  };
}

function invalidateStalePackageAndMatches(
  booking: Booking,
): Pick<Booking, "matches" | "selectedVendorId" | "estimatedAmount" | "selectedPackage" | "packageOptions"> {
  return {
    ...invalidateMatches(booking),
    selectedPackage: null,
    packageOptions: null,
  };
}

/** Local drafts plus Camartes `GET /api/bookings/my-bookings` when signed in. */
export async function listBookings(customerId: string): Promise<Booking[]> {
  const isDeleted = (b: Booking, deletedIds: Set<string>) =>
    deletedIds.has(b.bookingId) || Boolean(b.remoteBookingId && deletedIds.has(b.remoteBookingId));
  const localFor = (all: Booking[], deletedIds: Set<string>) =>
    all.filter((b) => b.customerId === customerId && !isDeleted(b, deletedIds));

  // 1. Network first, OUTSIDE the storage lock — this can take many seconds on
  //    a cold backend and must never hold up (or overwrite) wizard saves.
  let remote: unknown;
  try {
    remote = await camartesFetch<unknown>("/api/bookings/my-bookings", {}, { requireAuth: true });
  } catch {
    const [allStored, deletedIds] = await Promise.all([readAllBookings(), getDeletedBookingIds()]);
    return sortBookings(localFor(allStored, deletedIds));
  }

  // 2. Merge against the LATEST stored bookings (read inside the lock), so a
  //    draft created or edited while the request was in flight is preserved.
  const deletedIds = await getDeletedBookingIds();
  const remoteList = parseRemoteBookingList(remote);
  return mutateBookings((allStored) => {
    const combinedLocal = localFor(allStored, deletedIds);
    for (const b of allStored) {
      if (isDeleted(b, deletedIds)) continue;
      if (!combinedLocal.some((cl) => cl.bookingId === b.bookingId) && remoteList.some((r) => bookingLooksLike(b, r.id))) {
        combinedLocal.push({ ...b, customerId });
      }
    }
    const merged = mergeLocalWithRemote(combinedLocal, remote, customerId, deletedIds);
    const others = allStored.filter(
      (b) => b.customerId !== customerId && !isDeleted(b, deletedIds) && !merged.some((m) => bookingLooksLike(b, m.bookingId)),
    );
    return { next: [...others, ...merged], result: merged };
  });
}

export async function getBookingContainingDay(dayId: string | string[]): Promise<Booking | null> {
  const resolved = normalizeRouteParam(dayId);
  if (!resolved) return null;
  const all = await readAllBookings();
  return all.find((b) => b.days.some((d) => d.dayId === resolved)) ?? null;
}

export async function getBooking(bookingId: string): Promise<Booking | null> {
  const all = await readAllBookings();
  return all.find((b) => b.bookingId === bookingId || b.remoteBookingId === bookingId) ?? null;
}

const TERMINAL_WAVE_STATUSES = new Set(["rejected", "declined", "vendor_rejected", "expired", "cancelled", "vendor_cancelled"]);

/** Once a wave's own remote status goes terminal, every firm in it that never
 * individually accepted is effectively dead — the customer just never hears
 * "accepted" from them. Firms that DID accept are untouched. */
function markDeadIfWaveTerminal(firms: AssignedPhotographer[], remoteStatus: string): AssignedPhotographer[] {
  if (!TERMINAL_WAVE_STATUSES.has(remoteStatus)) return firms;
  return firms.map((f) => (f.has_accepted ? f : { ...f, has_rejected: true }));
}

/** Fetches one *replacement wave's* remote booking row (see
 * `dispatchReplacementFirms`) and returns just its firms, dead-marked if the
 * wave itself has gone terminal. Deliberately minimal — unlike the primary
 * fetch in `refreshRemoteBookingStatus`, a wave never owns package/budget/
 * deliverables state, only a slice of `assigned_photographers`. */
async function fetchWaveFirms(remoteId: string): Promise<AssignedPhotographer[]> {
  try {
    const res = await camartesFetch<any>(`/api/bookings/${encodeURIComponent(remoteId)}`, {}, { auth: true, requireAuth: false });
    if (!res) return [];
    const bData = res.booking || res;
    const snap = parseRemoteBookingRow(res) || parseRemoteBookingRow(bData);
    const firms: AssignedPhotographer[] = snap?.assignedPhotographers || res.assigned_photographers || bData.assigned_photographers || [];
    const remoteStatus = String(bData.status || res.status || "pending").toLowerCase();
    return markDeadIfWaveTerminal(firms, remoteStatus);
  } catch {
    return [];
  }
}

/** Merges every replacement wave's firms into the primary's, by provider id
 * (a firm only ever belongs to one wave, so this is a plain union, not a
 * conflict resolution). No-op when there are no waves — every booking today. */
async function mergeReplacementWaves(booking: Booking, primaryFirms: AssignedPhotographer[]): Promise<AssignedPhotographer[]> {
  if (!booking.replacementWaveIds?.length) return primaryFirms;
  const waveResults = await Promise.all(booking.replacementWaveIds.map(fetchWaveFirms));
  const byId = new Map<string, AssignedPhotographer>();
  for (const f of primaryFirms) {
    const id = f.provider_id || f.id;
    if (id) byId.set(id, f);
  }
  for (const waveFirms of waveResults) {
    for (const f of waveFirms) {
      const id = f.provider_id || f.id;
      if (id) byId.set(id, f);
    }
  }
  return Array.from(byId.values());
}

export async function refreshRemoteBookingStatus(bookingId: string): Promise<Booking | null> {
  let booking = await getBooking(bookingId);
  const targetId = booking?.remoteBookingId || bookingId;
  if (!targetId) return booking;

  // 1. Direct fetch from GET /api/bookings/{id}
  let directNotFound = false;
  try {
    const res = await camartesFetch<any>(
      `/api/bookings/${encodeURIComponent(targetId)}`,
      {},
      { auth: true, requireAuth: false },
    );
    if (res?.booking || res?.id || res?.booking_id) {
      const bData = res.booking || res;
      const snap = parseRemoteBookingRow(res) || parseRemoteBookingRow(bData);
      if (!booking) {
        const profile = await getStoredProfile();
        booking = remoteOnlyBooking(profile?.customerId || "cust", snap || {
          id: targetId,
          status: "pending",
          providerId: null,
          eventDate: null,
          eventTime: null,
          serviceType: null,
          budget: null,
        });
      }
      let assignedPhotographers: AssignedPhotographer[] =
        snap?.assignedPhotographers ||
        res.assigned_photographers ||
        bData.assigned_photographers ||
        [];
      const remoteStatus = String(bData.status || res.status || "pending").toLowerCase();
      assignedPhotographers = markDeadIfWaveTerminal(assignedPhotographers, remoteStatus);
      const hasAccepted =
        assignedPhotographers.some((f) => f.has_accepted) ||
        remoteStatus === "accepted" ||
        (bData.accepted_provider_ids && bData.accepted_provider_ids.length > 0);
      const isConfirmed = Boolean(
        bData.confirmed_provider_id ||
        remoteStatus === "confirmed" ||
        booking.confirmed_provider_id ||
        booking.status === "CONFIRMED",
      );

      let mappedStatus = booking.status;
      if (isConfirmed) {
        mappedStatus = "CONFIRMED";
      } else if (hasAccepted) {
        mappedStatus = "VENDOR_ACCEPTED";
      }

      const rawPkg = (snap?.packageTier || bData.package_tier || bData.package || bData.selected_package)?.toLowerCase();
      const resolvedPkg: PackageTierId | null =
        booking.selectedPackage ||
        (rawPkg === "essential" || rawPkg === "signature" || rawPkg === "elite" ? (rawPkg as PackageTierId) : null);

      const resolvedDelivery =
        booking.expectedDeliveryDate ||
        snap?.expectedDeliveryDate ||
        bData.expected_delivery_date ||
        bData.delivery_date ||
        defaultExpectedDeliveryDate(booking.days);

      const resolvedBudget =
        booking.budget ??
        (snap?.budget ? Number(snap.budget) : (bData.budget ? Number(bData.budget) : null));

      let deliverables = booking.deliverables;
      if (
        (!deliverables?.photo?.album && !deliverables?.photo?.rawPhotos && !deliverables?.video?.rawVideo) &&
        snap?.deliverables?.length
      ) {
        deliverables = { ...deliverables };
        for (const d of snap.deliverables) {
          const dl = d.toLowerCase();
          if (dl.includes("album")) {
            deliverables.photo = { ...deliverables.photo, album: true };
            const pageMatch = d.match(/(\d+)\s*pages?/i);
            if (pageMatch) {
              deliverables.photo.albumPagesOption = pageMatch[1] as any;
              deliverables.photo.albumPagesCustomCount = parseInt(pageMatch[1], 10);
            }
          }
          if (dl.includes("raw photo")) deliverables.photo = { ...deliverables.photo, rawPhotos: true };
          if (dl.includes("edited photo")) {
            const edMatch = d.match(/(\d+)/);
            if (edMatch) {
              deliverables.photo = {
                ...deliverables.photo,
                editedPhotosOption: edMatch[1] as any,
                editedPhotosCustomCount: parseInt(edMatch[1], 10),
              };
            }
          }
        }
      }

      const confirmedPid =
        bData.confirmed_provider_id ||
        (isConfirmed ? (bData.provider_id || booking.confirmed_provider_id) : booking.confirmed_provider_id);

      if (confirmedPid && assignedPhotographers.length > 0) {
        assignedPhotographers = assignedPhotographers.map((f) => {
          const isThis = f.provider_id === confirmedPid || f.id === confirmedPid;
          return {
            ...f,
            is_confirmed: isThis || Boolean(f.is_confirmed),
            can_confirm: false,
            has_accepted: isThis ? true : f.has_accepted,
            contact_unlocked: isThis ? true : f.contact_unlocked,
          };
        });
      }

      const updatedBooking: Booking = {
        ...booking,
        selectedPackage: resolvedPkg,
        expectedDeliveryDate: resolvedDelivery,
        budget: resolvedBudget,
        deliverables,
        remoteStatus: isConfirmed ? "confirmed" : (bData.status || booking.remoteStatus),
        status: mappedStatus,
        confirmed_provider_id: confirmedPid,
        assigned_photographers:
          assignedPhotographers.length > 0
            ? assignedPhotographers
            : booking.assigned_photographers,
        firms_status_message:
          isConfirmed
            ? "Photography partner confirmed"
            : (res.firms_status_message ||
               bData.firms_status_message ||
               snap?.firmsStatusMessage ||
               booking.firms_status_message),
        assigned_count:
          assignedPhotographers.length || snap?.assignedCount || booking.assigned_count,
        contactMasked: !hasAccepted && !isConfirmed,
      };
      updatedBooking.assigned_photographers = await mergeReplacementWaves(booking, updatedBooking.assigned_photographers || []);
      updatedBooking.assigned_count = updatedBooking.assigned_photographers.length || updatedBooking.assigned_count;
      return await saveBooking(updatedBooking);
    }
  } catch (err) {
    if (err instanceof CamartesApiError && (err.status === 404 || err.message?.toLowerCase().includes("not found"))) {
      directNotFound = true;
    }
  }

  // 2. Fallback: my-bookings if authenticated
  try {
    const remote = await camartesFetch<unknown>(
      "/api/bookings/my-bookings",
      {},
      { requireAuth: true },
    );
    const rows = parseRemoteBookingList(remote);
    const match = rows.find((row) => row.id === targetId || (booking && bookingLooksLike(booking, row.id)));
    if (match) {
      if (!booking) {
        const profile = await getStoredProfile();
        booking = remoteOnlyBooking(profile?.customerId || "cust", match);
      }
      return await saveBooking(applyRemoteSnapshot(booking, match));
    } else if (directNotFound && booking) {
      // Direct returned 404 and my-bookings does not contain it -> Deleted from server!
      const terminalBooking: Booking = {
        ...booking,
        status: "CUSTOMER_CANCELLED",
        remoteStatus: "deleted",
        firms_status_message: "Booking request no longer exists.",
        assigned_photographers: [],
        assigned_count: 0,
      };
      return await saveBooking(terminalBooking);
    }
  } catch {
    // my-bookings failed (offline, signed out, server error), so we can't
    // confirm the booking is really gone. Never cancel a customer's booking
    // on an unconfirmed 404 - keep it as-is and check again next refresh.
    if (directNotFound && booking) {
      return booking;
    }
  }

  return booking;
}

export async function getActiveDraft(customerId: string): Promise<Booking | null> {
  const all = await listBookings(customerId);
  return selectActiveWizardDraft(all);
}

export async function createBooking(customerId: string): Promise<Booking> {
  const booking = createEmptyBooking(customerId);
  return saveBooking(booking);
}

/** Start Booking: a new empty wizard draft. Overlapping Start Booking taps
 * share one in-flight create so the day editor cannot be left on a dropped id.
 * Unused empty drafts are left in storage; Home Continue only shows in-progress
 * drafts, so they cannot replace this fresh booking. */
let startFreshInFlight: Promise<Booking> | null = null;

export async function startFreshBooking(customerId: string): Promise<Booking> {
  if (startFreshInFlight) return startFreshInFlight;
  // createBooking goes through the serialized storage queue, so it is ordered
  // after any in-flight day write automatically.
  const inFlight = createBooking(customerId);
  startFreshInFlight = inFlight;
  try {
    return await inFlight;
  } finally {
    if (startFreshInFlight === inFlight) {
      startFreshInFlight = null;
    }
  }
}

export async function addDay(bookingId: string): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  const day = createEmptyDay(booking.days.length + 1);
  return saveBooking({ ...booking, days: [...booking.days, day], ...invalidateStalePackageAndMatches(booking) });
}

export async function duplicateLastDay(bookingId: string): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  const last = booking.days[booking.days.length - 1];
  if (!last) return addDay(bookingId);
  return duplicateExistingDay(bookingId, last.dayId);
}

export async function duplicateExistingDay(bookingId: string, dayId: string): Promise<Booking> {
  const resolved = normalizeRouteParam(dayId);
  let booking = await getBooking(bookingId);
  let source = booking?.days.find((d) => d.dayId === resolved) ?? null;
  if (!source) {
    const owner = await getBookingContainingDay(resolved);
    if (owner) {
      booking = owner;
      source = owner.days.find((d) => d.dayId === resolved) ?? null;
    }
  }
  if (!booking || !source) throw new Error("Could not duplicate this event day.");
  const day = duplicateDay(source, booking.days.length + 1);
  return saveBooking({ ...booking, days: [...booking.days, day], ...invalidateStalePackageAndMatches(booking) });
}

function serviceFingerprint(day: EventDay): string {
  return JSON.stringify({
    photography: day.photography,
    videography: day.videography,
    aerial: day.aerial,
    ledWall: day.ledWall,
    webLive: day.webLive,
  });
}

function findDayInBooking(booking: Booking | null | undefined, dayId: string): EventDay | null {
  if (!booking?.days?.length) return null;
  return (dayId ? booking.days.find((d) => d.dayId === dayId) : null) ?? (booking.days.length === 1 ? booking.days[0] : null);
}

/**
 * Atomically merge `patch` into one event day and persist it.
 *
 * `seed` is the caller's in-memory copy of the booking. If the booking is
 * somehow missing from storage (e.g. storage was cleared by the OS, or an
 * older app version lost it), the seed is written back instead of failing —
 * the customer's on-screen draft is the source of truth, so a save must never
 * be rejected just because the disk copy disappeared.
 */
export function updateDay(
  bookingId: string,
  dayId: string | string[],
  patch: Partial<EventDay>,
  seed?: Booking | null,
): Promise<Booking> {
  const resolvedDayId = normalizeRouteParam(dayId);
  const { dayId: _ignoredId, order: _ignoredOrder, ...safePatch } = patch;
  return mutateBookings((all) => {
    // The booking that OWNS this day always wins — never patch a same-index
    // day of a different booking just because a stale booking id was passed.
    const owner = resolvedDayId ? all.find((b) => b.days.some((d) => d.dayId === resolvedDayId)) ?? null : null;
    let booking: Booking | null = owner ?? all.find((b) => b.bookingId === bookingId || b.remoteBookingId === bookingId) ?? null;
    let current: EventDay | null = owner
      ? owner.days.find((d) => d.dayId === resolvedDayId) ?? null
      : findDayInBooking(booking, resolvedDayId);

    // Self-heal: storage lost the booking, but the caller's in-memory copy has it.
    if (!owner && seed && seed.days.some((d) => d.dayId === resolvedDayId || !resolvedDayId)) {
      booking = seed;
      current = findDayInBooking(seed, resolvedDayId);
    }
    if (!booking || !current) {
      throw new Error("Could not save this event day.");
    }
    const target = current;
    const merged = mergeEventDayPatch(target, safePatch);
    const days = booking.days.map((d) => (d.dayId === target.dayId ? merged : d));
    const servicesChanged = serviceFingerprint(target) !== serviceFingerprint(merged);
    const saved = stampForSave({
      ...booking,
      days,
      ...(servicesChanged ? invalidateStalePackageAndMatches(booking) : {}),
      selectedPackage: booking.selectedPackage ?? "signature",
    });
    return { next: upsertInto(all, saved), result: saved };
  });
}

export function deleteDay(bookingId: string, dayId: string): Promise<Booking> {
  return mutateBookings((all) => {
    const booking = all.find((b) => b.bookingId === bookingId || b.remoteBookingId === bookingId);
    if (!booking) throw new Error("Booking not found");
    if (booking.days.length <= 1) {
      throw new Error("A booking must have at least one event day.");
    }
    const days = booking.days.filter((d) => d.dayId !== dayId).map((d, i) => ({ ...d, order: i + 1 }));
    const saved = stampForSave({ ...booking, days, ...invalidateStalePackageAndMatches(booking) });
    return { next: upsertInto(all, saved), result: saved };
  });
}

export async function reorderDays(bookingId: string, orderedDayIds: string[]): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  const byId = new Map(booking.days.map((d) => [d.dayId, d]));
  const days = orderedDayIds.map((id, i) => ({ ...byId.get(id)!, order: i + 1 })).filter(Boolean);
  return saveBooking({ ...booking, days });
}

export async function updateDeliverables(bookingId: string, patch: Partial<Booking["deliverables"]>): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  const selectedPackage = booking.selectedPackage ?? "signature";
  return saveBooking({
    ...booking,
    deliverables: { ...booking.deliverables, ...patch },
    ...invalidateStalePackageAndMatches(booking),
    selectedPackage,
  });
}

export async function updateExpectedDelivery(bookingId: string, date: string): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  return saveBooking({ ...booking, expectedDeliveryDate: date });
}

export async function submitBudget(
  bookingId: string,
  budget: number,
): Promise<{ booking: Booking; feasibility: ReturnType<typeof checkBudgetFeasibility> }> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  const budgetIssues = validateBudget(budget);
  if (budgetIssues.length) throw new Error(budgetIssues[0].message);

  const feasibility = checkBudgetFeasibility(booking, budget);
  const packageOptions = generatePackageOptions(booking, budget);
  const sameBudget = booking.budget === budget;
  const keepMatches = sameBudget && !!booking.selectedVendorId;
  const saved = await saveBooking({
    ...booking,
    expectedDeliveryDate: booking.expectedDeliveryDate,
    budget,
    packageOptions,
    ...(keepMatches ? {} : invalidateMatches(booking)),
    status: booking.status === "DRAFT" || booking.status === "SUBMITTED" ? "SUBMITTED" : booking.status,
  });
  return { booking: saved, feasibility };
}

export async function selectPackage(bookingId: string, tier: PackageTierId): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  const packageOptions = generatePackageOptions(booking, booking.budget ?? 0);
  return saveBooking({
    ...booking,
    selectedPackage: tier,
    packageOptions,
    // A sent request keeps its live status while the customer edits it.
    status: isSentRequest(booking) ? booking.status : "MATCHING",
    ...invalidateMatches(booking),
  });
}

export async function updateProviderLocationPreference(
  bookingId: string,
  pref: ProviderLocationPreference,
): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  return saveBooking({
    ...booking,
    providerLocationPreference: pref,
    ...invalidateMatches(booking),
  });
}

export async function getVendorMatches(bookingId: string): Promise<Booking> {
  let booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  // Photographers for a sent request are managed by Camartes; re-matching on
  // the device would overwrite its live status and firm list while editing.
  if (isSentRequest(booking)) return booking;
  if (!booking.expectedDeliveryDate) {
    const defaultDelivery = defaultExpectedDeliveryDate(booking.days);
    if (defaultDelivery) {
      booking = await saveBooking({ ...booking, expectedDeliveryDate: defaultDelivery });
    }
  }
  const validationIssues = validateBooking(booking);
  if (validationIssues.length) throw new Error(validationIssues[0].message);
  if (!booking.selectedPackage) {
    booking = await saveBooking({ ...booking, selectedPackage: "signature" });
  }

  const first = [...booking.days].sort((a, b) => a.order - b.order)[0];
  const target = resolveProviderSearchTarget(booking);
  const { vendors } = await fetchVendorCatalog({
    city: target.city,
    eventDate: first?.eventDate || null,
    serviceTypes: catalogServiceTypes(booking.days),
    latitude: target.latitude,
    longitude: target.longitude,
    strictCity: target.explicit,
  });
  const chosenPackage = booking.selectedPackage ?? "signature";
  const matches = matchVendors(
    booking,
    vendors,
    chosenPackage,
    booking.budget ?? 0,
    booking.excludedVendorIds,
  );
  const assigned = matches.slice(0, 6).map((m) => m.vendorId);
  const validSelectedId =
    booking.selectedVendorId && assigned.includes(booking.selectedVendorId)
      ? booking.selectedVendorId
      : assigned[0] || null;
  const countMsg =
    matches.length > 0
      ? `Found ${matches.length} suitable photography firm${matches.length > 1 ? "s" : ""} meeting your criteria.`
      : "No suitable photography firms found meeting your criteria.";

  return saveBooking({
    ...booking,
    matches,
    assignedProviderIds: assigned,
    selectedVendorId: validSelectedId,
    firms_status_message: countMsg,
    assigned_count: matches.length,
    contactMasked: true,
    status: "MATCHING",
  });
}

export async function getVendorProfile(vendorId: string) {
  return fetchVendorById(vendorId);
}

export { getCachedVendorProfile, cacheVendorProfile };

export async function selectVendor(bookingId: string, vendorId: string): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  const match = booking.matches?.find((m) => m.vendorId === vendorId);
  if (!match) throw new Error("Vendor is not in your matched list.");
  return saveBooking({
    ...booking,
    selectedVendorId: vendorId,
    estimatedAmount: match.estimatedPrice,
    status: "VENDOR_SELECTED",
  });
}

/** Generous timeout: the Camartes API can cold-start, and dispatch fans out
 * push notifications/alarms to every assigned firm before responding. */
const DISPATCH_TIMEOUT_MS = 45000;
const DISPATCH_RETRY_DELAY_MS = 2000;

/** Statuses where the request provably never reached the booking handler, so
 * a retry cannot create a duplicate booking (no double alarms for vendors). */
function isSafeToRetry(err: unknown): boolean {
  return err instanceof CamartesApiError && (err.status === 0 || err.status === 502 || err.status === 503 || err.status === 504);
}

/** After a timeout the server may still have created the booking. Look for it
 * by our client booking id before telling the customer to retry. */
async function findDispatchedBooking(clientBookingId: string): Promise<unknown | null> {
  try {
    const remote = await camartesFetch<unknown>("/api/bookings/my-bookings", {}, { requireAuth: true, timeoutMs: 15000 });
    const rows = Array.isArray(remote)
      ? remote
      : ((remote as Record<string, unknown> | null)?.bookings as unknown[] | undefined) ?? [];
    return (
      (rows as Array<Record<string, unknown>>).find(
        (row) =>
          row &&
          (row.client_booking_id === clientBookingId ||
            row.booking_id === clientBookingId ||
            row.id === clientBookingId ||
            (row.lead_details as Record<string, unknown> | undefined)?.client_booking_id === clientBookingId),
      ) ?? null
    );
  } catch {
    return null;
  }
}

async function dispatchBookingRequest(clientBookingId: string, body: unknown): Promise<unknown> {
  const post = () =>
    camartesFetch<unknown>(
      "/api/bookings",
      { method: "POST", body: JSON.stringify(body) },
      { auth: true, requireAuth: false, timeoutMs: DISPATCH_TIMEOUT_MS },
    );
  try {
    return await post();
  } catch (err) {
    if (isSafeToRetry(err)) {
      await new Promise((resolve) => setTimeout(resolve, DISPATCH_RETRY_DELAY_MS));
      try {
        return await post();
      } catch (retryErr) {
        throw toDispatchError(retryErr);
      }
    }
    if (err instanceof CamartesApiError && err.status === 408) {
      const existing = await findDispatchedBooking(clientBookingId);
      if (existing) return existing;
    }
    throw toDispatchError(err);
  }
}

function toDispatchError(err: unknown): Error {
  if (!(err instanceof CamartesApiError)) {
    return err instanceof Error ? err : new Error("Could not send your request. Please try again.");
  }
  if (err.status === 401) {
    return new CamartesApiError("Your session has expired. Please sign in again to send this request — your booking details are saved.", 401);
  }
  if (err.status === 0 || err.status === 408 || err.status >= 502) {
    return new CamartesApiError(
      "Couldn't reach our photographers right now. Check your internet connection and tap Send Request again — your booking details are saved.",
      err.status,
    );
  }
  return err;
}

export async function submitVendorRequest(bookingId: string): Promise<Booking> {
  let booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  if (!booking.expectedDeliveryDate) {
    const defaultDelivery = defaultExpectedDeliveryDate(booking.days);
    if (defaultDelivery) {
      booking = await saveBooking({ ...booking, expectedDeliveryDate: defaultDelivery });
    }
  }
  const issues = validateBooking(booking);
  if (issues.length) throw new Error(issues[0].message);

  // CamReels: the Camartes backend chooses the videographers (freelance
  // videographers + opted-in videography firms). Never pre-assign photo firms.
  const serverPicks = Boolean(booking.reels);

  if (!serverPicks && !booking.assignedProviderIds?.length && (!booking.matches || booking.matches.length === 0)) {
    try {
      booking = await getVendorMatches(booking.bookingId);
    } catch (e) {
      console.warn("Auto-matching vendor firms during submitVendorRequest:", e);
    }
  }

  let assigned = booking.assignedProviderIds?.length
    ? booking.assignedProviderIds
    : (booking.matches?.slice(0, 6).map((m) => m.vendorId) ?? []);

  if (serverPicks) {
    assigned = [];
  } else if (assigned.length === 0) {
    try {
      const target = resolveProviderSearchTarget(booking);
      const { vendors: catalog } = await fetchVendorCatalog({
        city: target.city,
        latitude: target.latitude,
        longitude: target.longitude,
        strictCity: target.explicit,
      });
      // Never dispatch outside the chosen city: keep only firms that serve it.
      const vendors = catalog.filter((v) => vendorServesCity(v, target.city ?? ""));
      if (vendors.length > 0) {
        assigned = vendors.slice(0, 6).map((v) => v.vendorId);
        booking.assignedProviderIds = assigned;
        booking.matches = vendors.slice(0, 6).map((v) => ({
          vendorId: v.vendorId,
          studioName: v.studioName,
          rating: v.rating ?? 4.9,
          experienceYears: v.experienceYears ?? 5,
          completedBookings: v.completedBookings ?? 25,
          available: true,
          matchScore: 90,
          city: v.city || target.city || "",
          area: v.area,
          imageUrl: v.portfolioImages?.[0],
          priceBreakdown: { photography: 0, videography: 0, addOns: 0, deliverables: 0, subtotal: 0, taxes: 0, total: 0 },
          estimatedPrice: booking.budget || 25000,
          // No contact details here: the booking endpoint returns them once this firm accepts
        }));
      }
    } catch (e) {
      console.warn("Catalog fallback assignment during submitVendorRequest:", e);
    }
  }

  if (!booking.selectedVendorId && assigned.length > 0) {
    booking.selectedVendorId = assigned[0];
  }
  const storedProfile = await getStoredProfile();
  const profile: CustomerProfile = storedProfile ?? {
    customerId: booking.customerId || makeId("cust"),
    name: "Customer",
    email: "",
    mobile: "",
    avatarInitials: "C",
    savedAddresses: [],
  };

  if (isDemoAuthMode()) {
    if (!storedProfile) {
      throw new CamartesApiError("Sign in to your Book A Shoot account to send this booking request.", 401);
    }
    const demoId = `bk_demo_${makeId("req")}`;
    const assignedCount = assigned.length;
    const firmsStatusMessage =
      assignedCount > 0
        ? `${assignedCount} verified photography partner${assignedCount > 1 ? "s" : ""} assigned`
        : null;

    const submitted = await replaceBooking(
      {
        ...booking,
        bookingId: demoId,
        remoteBookingId: demoId,
        remoteStatus: "request_sent",
        status: "REQUEST_SENT",
        assignedProviderIds: assigned,
        firms_status_message: firmsStatusMessage,
        assigned_count: assignedCount,
        leadDistribution: {
          totalAssigned: assignedCount,
          assignedAt: new Date().toISOString(),
        },
        contactMasked: true,
      },
      [booking.bookingId, booking.replacedBookingId],
    );

    const dispatchNotif = buildDispatchNotification(submitted, assigned, profile);
    await addNotification({
      id: makeId("ntf"),
      title: dispatchNotif.title,
      body: dispatchNotif.body,
      type: dispatchNotif.type,
      category: categoryForType(dispatchNotif.type),
      createdAt: new Date().toISOString(),
      read: false,
      bookingId: submitted.bookingId,
    });

    return submitted;
  }

  const assignedCount = assigned.length;
  const firmsStatusMessage =
    assignedCount > 0
      ? `${assignedCount} verified photography partner${assignedCount > 1 ? "s" : ""} assigned`
      : null;

  // The request MUST reach Camartes: that POST is what notifies and rings the
  // photographers' phones. Never fabricate a local "sent" booking on failure —
  // that showed "Request sent" while no photographer was ever contacted. On
  // failure the draft is left intact and the customer gets a clear retry error.
  const body = toCamartesBookingRequest(booking, profile);
  const response = await dispatchBookingRequest(booking.bookingId, body);
  const remoteId = remoteBookingIdOf(response);
  if (!remoteId) {
    throw new CamartesApiError(
      "We couldn't confirm your request with our photographers. Please tap Send Request again.",
      502,
    );
  }
  const remoteStatus = remoteStatusOf(response) ?? "request_sent";
  const parsedSnapshot = parseRemoteBookingRow(response);
  const mapped = mapCamartesBookingStatus(remoteStatus) ?? "REQUEST_SENT";

  const submitted = await replaceBooking(
    {
      ...booking,
      bookingId: remoteId,
      remoteBookingId: remoteId,
      remoteStatus,
      status: mapped,
      assignedProviderIds: assigned,
      firms_status_message: parsedSnapshot?.firmsStatusMessage ?? firmsStatusMessage,
      assigned_count: parsedSnapshot?.assignedCount ?? assignedCount,
      assigned_photographers: parsedSnapshot?.assignedPhotographers,
      leadDistribution: {
        totalAssigned: assignedCount,
        assignedAt: new Date().toISOString(),
      },
      contactMasked: true,
    },
    [booking.bookingId, booking.replacedBookingId],
  );

  const dispatchNotif = buildDispatchNotification(submitted, assigned, profile);
  await addNotification({
    id: makeId("ntf"),
    title: dispatchNotif.title,
    body: dispatchNotif.body,
    type: dispatchNotif.type,
    category: categoryForType(dispatchNotif.type),
    createdAt: new Date().toISOString(),
    read: false,
    bookingId: submitted.bookingId,
  });

  return submitted;
}

const EDITABLE_REQUEST_FIELDS = [
  "event_type",
  "event_date",
  "event_time",
  "end_date",
  "duration_hours",
  "venue_address",
  "message",
  "budget",
  "location_preference",
  "lead_details",
  "client_name",
  "client_phone",
] as const;

function friendlyRequestError(err: unknown, offline: string): Error {
  if (err instanceof CamartesApiError) {
    if (err.status === 0 || err.status === 408 || err.status >= 502) return new CamartesApiError(offline, err.status);
    if (err.status === 401) return new CamartesApiError("Your session has expired. Please sign in again and retry.", 401);
    return err;
  }
  return err instanceof Error ? err : new Error(offline);
}

/**
 * Saves the customer's edits to a request they already sent. The request keeps
 * its id and its photographers (nothing is re-sent or re-rung) and Camartes
 * tells every photographer still working on it what changed. Sending the same
 * details twice is a no-op on the server, so retries are safe.
 */
export async function updateSentRequest(
  bookingId: string,
): Promise<{ booking: Booking; updated: boolean; notifiedCount: number }> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  if (!isSentRequest(booking) || !booking.remoteBookingId) {
    throw new Error("This request hasn't been sent yet. Tap Send booking request instead.");
  }
  const issues = validateBooking(booking);
  if (issues.length) throw new Error(issues[0].message);

  const nowIso = new Date().toISOString();
  if (isDemoAuthMode()) {
    const saved = await saveBooking({ ...booking, lastEditedAt: nowIso });
    return { booking: saved, updated: true, notifiedCount: booking.assignedProviderIds?.length ?? 0 };
  }

  const profile = await getStoredProfile();
  // The body builder needs a provider id; the update endpoint ignores firm
  // fields entirely (the request keeps the photographers it already has).
  const anyFirm =
    booking.selectedVendorId || booking.confirmed_provider_id || booking.assignedProviderIds?.[0] || "unchanged";
  const full = toCamartesBookingRequest({ ...booking, selectedVendorId: anyFirm }, profile) as unknown as Record<string, unknown>;
  const body: Record<string, unknown> = {};
  for (const key of EDITABLE_REQUEST_FIELDS) {
    if (full[key] !== undefined && full[key] !== null) body[key] = full[key];
  }

  let response: { updated?: boolean; notified_count?: number; booking?: Record<string, unknown> } | null;
  try {
    response = await camartesFetch(
      `/api/bookings/${encodeURIComponent(booking.remoteBookingId)}/details`,
      { method: "PUT", body: JSON.stringify(body) },
      { auth: true, requireAuth: false, timeoutMs: 30000 },
    );
  } catch (err) {
    throw friendlyRequestError(
      err,
      "Couldn't reach Camartes to update your request. Your changes are saved on this phone, so just tap Update request again.",
    );
  }

  const updated = response?.updated !== false;
  const notifiedCount = typeof response?.notified_count === "number" ? response.notified_count : 0;
  const lastEditedAt = (response?.booking?.last_edited_at as string | undefined) ?? (updated ? nowIso : booking.lastEditedAt);
  const saved = await saveBooking({ ...booking, lastEditedAt: lastEditedAt ?? null });

  if (updated) {
    const { title, body: text } = buildNotificationContent("request_updated", {
      eventName: getBookingEventTitle(saved),
      firmCount: notifiedCount,
    });
    await addNotification({
      id: makeId("ntf"),
      title,
      body: text,
      type: "request_updated",
      category: categoryForType("request_updated"),
      createdAt: nowIso,
      read: false,
      bookingId: saved.bookingId,
      data: { edited_at: lastEditedAt ?? nowIso },
    });
  }
  return { booking: saved, updated, notifiedCount };
}

/**
 * "Search again" restarts the photographer search on the SAME request when its
 * 24-hour search ended (expired, or closed with fewer than 6 acceptances).
 * Cancelled requests still start a fresh request instead.
 */
export function canRestartSearchRemotely(booking: Booking): boolean {
  if (isDemoAuthMode() || !isSentRequest(booking)) return false;
  if (booking.canSearchAgainRemote === true) return true;
  if (booking.canSearchAgainRemote === false) return false;
  // Older server rows without the flag: an expired search can be restarted.
  return booking.status === "EXPIRED" || getEffectiveBookingStatus(booking) === "EXPIRED";
}

export async function restartSearch(
  bookingId: string,
): Promise<{ booking: Booking; restarted: boolean; message: string | null }> {
  const booking = await getBooking(bookingId);
  if (!booking?.remoteBookingId) throw new Error("Booking not found");

  let response: Record<string, unknown> | null;
  try {
    response = await camartesFetch<Record<string, unknown>>(
      `/api/bookings/${encodeURIComponent(booking.remoteBookingId)}/search-again`,
      { method: "POST", body: "{}" },
      { auth: true, requireAuth: false, timeoutMs: DISPATCH_TIMEOUT_MS },
    );
  } catch (err) {
    throw friendlyRequestError(err, "Couldn't reach Camartes right now. Check your connection and tap Search again.");
  }

  const snapshot = parseRemoteBookingRow(response);
  const merged = snapshot ? applyRemoteSnapshot(booking, snapshot) : booking;
  const restarted = response?.restarted === true;
  const message =
    typeof response?.firms_status_message === "string"
      ? response.firms_status_message
      : typeof response?.message === "string"
        ? response.message
        : null;
  const saved = await saveBooking({
    ...merged,
    searchWindowClosed: restarted ? false : merged.searchWindowClosed,
    canSearchAgainRemote: restarted ? false : merged.canSearchAgainRemote,
    firms_status_message: message ?? merged.firms_status_message,
  });

  if (restarted) {
    const { title, body } = buildNotificationContent("search_restarted", {
      eventName: getBookingEventTitle(saved),
      firmCount: typeof response?.assigned_count === "number" ? response.assigned_count : undefined,
    });
    await addNotification({
      id: makeId("ntf"),
      title,
      body,
      type: "search_restarted",
      category: categoryForType("search_restarted"),
      createdAt: new Date().toISOString(),
      read: false,
      bookingId: saved.bookingId,
      data: { search_cycle: saved.searchCycle ?? 2 },
    });
  }
  return { booking: saved, restarted, message };
}

export async function respondToCounterOffer(bookingId: string, action: "accept" | "decline"): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking || !booking.counterOffer) throw new Error("No counter offer to respond to.");
  const counterOffer: CounterOffer = { ...booking.counterOffer, status: action === "accept" ? "accepted" : "declined" };
  const estimatedAmount = action === "accept" ? counterOffer.amount : booking.estimatedAmount;
  const status: BookingStatus = action === "accept" ? "CUSTOMER_CONFIRMED" : "CUSTOMER_CANCELLED";
  if (booking.remoteBookingId && !isDemoAuthMode()) {
    const response = await camartesFetch<unknown>(
      `/api/bookings/${encodeURIComponent(booking.remoteBookingId)}/status`,
      { method: "PUT", body: JSON.stringify({ status: action === "accept" ? "confirmed" : "cancelled" }) },
      { requireAuth: true },
    );
    const mapped = mapCamartesBookingStatus(remoteStatusOf(response));
    return saveBooking({
      ...booking,
      counterOffer,
      estimatedAmount,
      remoteStatus: remoteStatusOf(response),
      status: mapped ?? status,
    });
  }
  return saveBooking({ ...booking, counterOffer, estimatedAmount, status });
}

export async function confirmBooking(bookingId: string): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  if (isDemoAuthMode()) {
    return saveBooking({ ...booking, status: "CONFIRMED", remoteStatus: "confirmed" });
  }
  if (!booking.remoteBookingId) {
    throw new Error("This booking has not been submitted to Camartes yet.");
  }
  const response = await camartesFetch<unknown>(
    `/api/bookings/${encodeURIComponent(booking.remoteBookingId)}/status`,
    { method: "PUT", body: JSON.stringify({ status: "confirmed" }) },
    { requireAuth: true },
  );
  const mapped = mapCamartesBookingStatus(remoteStatusOf(response));
  if (!mapped) {
    throw new Error("Camartes did not confirm this booking. Status was left unchanged.");
  }
  return saveBooking({ ...booking, status: mapped, remoteStatus: remoteStatusOf(response) });
}

export async function confirmPhotographer(bookingId: string, providerId: string): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  const targetId = booking.remoteBookingId || booking.bookingId;
  if (!booking.remoteBookingId && !isDemoAuthMode()) {
    throw new Error("This booking has not been submitted to Camartes yet.");
  }

  // The server is the source of truth: confirm there FIRST. Marking the booking
  // confirmed locally while the server refused (e.g. the firm hasn't accepted,
  // or another partner is already confirmed) left the customer believing a firm
  // was booked that was never told. The server call is idempotent, so a retry
  // after a timeout is safe.
  if (!isDemoAuthMode()) {
    try {
      await camartesFetch<{ status?: string; message?: string }>(
        `/api/bookings/${encodeURIComponent(targetId)}/confirm`,
        { method: "POST", body: JSON.stringify({ provider_id: providerId }) },
        { auth: true, requireAuth: false, timeoutMs: 30000 },
      );
    } catch (err) {
      if (err instanceof CamartesApiError) {
        if (err.status === 0 || err.status === 408) {
          throw new Error("Couldn't reach Camartes to confirm. Check your connection and try again - nothing was changed.");
        }
        throw new Error(err.message || "Camartes couldn't confirm this partner. Please try again.");
      }
      throw err;
    }
  }

  const updatedPhotographers = (booking.assigned_photographers || []).map((firm) => {
    const isThisFirm = firm.provider_id === providerId || firm.id === providerId;
    return {
      ...firm,
      is_confirmed: isThisFirm,
      can_confirm: false,
      has_accepted: isThisFirm ? true : firm.has_accepted,
      contact_unlocked: isThisFirm ? true : firm.contact_unlocked,
    };
  });

  const selectedFirm = (booking.assigned_photographers || []).find(
    (f) => f.provider_id === providerId || f.id === providerId,
  );

  // 1. Immediately persist locally (0ms) so UI and memory reflect confirmed instantly
  const updated = await saveBooking({
    ...booking,
    status: "CONFIRMED",
    remoteStatus: "confirmed",
    confirmed_provider_id: providerId,
    selectedVendorId: providerId,
    assigned_photographers: updatedPhotographers,
    contactMasked: false,
    firms_status_message: "Photography partner confirmed",
    acceptedVendorContact: selectedFirm
      ? {
          phone: selectedFirm.contact_phone,
          email: selectedFirm.contact_email,
          studioName: selectedFirm.name,
        }
      : booking.acceptedVendorContact,
  });

  // 2. Dispatch local notification immediately
  await addNotification({
    id: makeId("ntf"),
    title: "Photography partner confirmed",
    body: selectedFirm?.name
      ? `You confirmed ${selectedFirm.name} as your official photography partner!`
      : `Your photography partner has been confirmed for booking ${targetId}.`,
    createdAt: new Date().toISOString(),
    read: false,
    bookingId: targetId,
  });

  return updated;
}

export async function markPaymentComplete(_bookingId: string): Promise<Booking> {
  throw new Error("Complete payment in Camartes. This app does not mark bookings confirmed locally.");
}

export async function reopenForMatching(bookingId: string): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  return saveBooking({
    ...booking,
    status: "MATCHING",
    selectedVendorId: null,
    estimatedAmount: null,
    counterOffer: null,
  });
}

export async function cancelBooking(bookingId: string): Promise<Booking> {
  const booking = await getBooking(bookingId);
  if (!booking) throw new Error("Booking not found");
  if (booking.remoteBookingId) {
    const response = await camartesFetch<unknown>(
      `/api/bookings/${encodeURIComponent(booking.remoteBookingId)}/status`,
      { method: "PUT", body: JSON.stringify({ status: "cancelled" }) },
      { requireAuth: true },
    );
    const mapped = mapCamartesBookingStatus(remoteStatusOf(response)) ?? "CUSTOMER_CANCELLED";
    return saveBooking({ ...booking, status: mapped, remoteStatus: remoteStatusOf(response) });
  }
  return saveBooking({ ...booking, status: "CUSTOMER_CANCELLED" });
}

export async function deleteDraft(bookingId: string): Promise<void> {
  const target = (await readAllBookings()).find(
    (b) => b.bookingId === bookingId || (b.remoteBookingId && b.remoteBookingId === bookingId),
  );
  await markBookingAsDeleted(bookingId, target?.remoteBookingId);
  await mutateBookings((all) => ({
    next: all.filter((b) => {
      if (b.bookingId === bookingId) return false;
      if (b.remoteBookingId && b.remoteBookingId === bookingId) return false;
      if (target) {
        if (target.bookingId && b.bookingId === target.bookingId) return false;
        if (target.remoteBookingId && b.remoteBookingId && b.remoteBookingId === target.remoteBookingId) return false;
      }
      return true;
    }),
    result: undefined,
  }));
}

export async function deleteBooking(
  bookingId: string,
): Promise<{ deleted: boolean; cancelled: boolean; booking?: Booking }> {
  const booking = await getBooking(bookingId);
  if (!booking) {
    await markBookingAsDeleted(bookingId);
    return { deleted: true, cancelled: false };
  }
  if (isCompletedBooking(booking)) {
    throw new Error("Already finished bookings cannot be deleted.");
  }

  const isDraft =
    isLocalWizardBooking(booking) ||
    (!booking.remoteBookingId && booking.status === "DRAFT") ||
    booking.bookingId?.startsWith("draft");
  const isCancelled =
    TERMINAL_STATUSES.has(booking.status) ||
    booking.status === "CUSTOMER_CANCELLED" ||
    booking.status === "VENDOR_CANCELLED" ||
    booking.status === "EXPIRED" ||
    booking.status === "VENDOR_REJECTED";

  // Both drafts and cancelled requests can be permanently deleted
  if (isDraft || isCancelled) {
    await markBookingAsDeleted(booking.bookingId, booking.remoteBookingId);
    await deleteDraft(booking.bookingId);
    if (booking.remoteBookingId && !isCancelled) {
      camartesFetch(
        `/api/bookings/${encodeURIComponent(booking.remoteBookingId)}/status`,
        { method: "PUT", body: JSON.stringify({ status: "cancelled" }) },
        { requireAuth: true },
      ).catch(() => undefined);
    }
    return { deleted: true, cancelled: false };
  }

  const updated = await cancelBooking(booking.bookingId);
  return { deleted: false, cancelled: true, booking: updated };
}

export async function cloneBookingForSearchAgain(booking: Booking): Promise<Booking> {
  const newDraftId = `draft_${Date.now()}`;
  const defaultPkg = booking.selectedPackage || "signature";
  const replacedId = booking.remoteBookingId || booking.bookingId;

  // Exclude all previously matched, assigned, or requested photography firms
  const excludedSet = new Set<string>();
  if (booking.assignedProviderIds) booking.assignedProviderIds.forEach((id) => excludedSet.add(id));
  if (booking.assigned_photographers) {
    booking.assigned_photographers.forEach((f) => {
      if (f.provider_id) excludedSet.add(f.provider_id);
      if (f.id) excludedSet.add(f.id);
    });
  }
  if (booking.selectedVendorId) excludedSet.add(booking.selectedVendorId);
  if (booking.matches) booking.matches.forEach((m) => excludedSet.add(m.vendorId));
  if (booking.excludedVendorIds) booking.excludedVendorIds.forEach((id) => excludedSet.add(id));

  let cloned: Booking = {
    ...booking,
    bookingId: newDraftId,
    remoteBookingId: undefined,
    replacedBookingId: replacedId,
    selectedPackage: defaultPkg,
    status: "DRAFT",
    remoteStatus: "draft",
    firms_status_message: null,
    assigned_photographers: [],
    assignedProviderIds: [],
    selectedVendorId: null,
    excludedVendorIds: Array.from(excludedSet),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  cloned = await saveBooking(cloned);
  try {
    const matched = await getVendorMatches(cloned.bookingId);
    return await saveBooking({ ...matched, firms_status_message: null });
  } catch (e) {
    return cloned;
  }
}

/**
 * Automatically finds up to `count` new photography firms this booking has
 * never seen (across every prior wave) and sends them a real request via the
 * same `POST /api/bookings` dispatch `submitVendorRequest` already uses —
 * scoped to just these new provider ids and tracked as a "replacement wave"
 * (`Booking.replacementWaveIds`) so it folds back into this same booking
 * instead of appearing as a separate one. Called by the notification engine
 * when a firm rejects or times out and an open slot needs filling — never
 * waits for customer approval, per the automatic-replacement requirement.
 */
export async function dispatchReplacementFirms(
  booking: Booking,
  count: number,
): Promise<{ booking: Booking; addedFirmNames: string[] }> {
  if (count <= 0) return { booking, addedFirmNames: [] };

  // Production Guard: In live mode, replenishment is handled strictly on backend to prevent duplicate bookings.
  if (!isDemoAuthMode()) {
    return { booking, addedFirmNames: [] };
  }

  const excludedSet = new Set<string>(booking.excludedVendorIds || []);
  (booking.assignedProviderIds || []).forEach((id) => excludedSet.add(id));
  (booking.assigned_photographers || []).forEach((f) => {
    if (f.provider_id) excludedSet.add(f.provider_id);
    if (f.id) excludedSet.add(f.id);
  });
  (booking.matches || []).forEach((m) => excludedSet.add(m.vendorId));

  const first = [...booking.days].sort((a, b) => a.order - b.order)[0];
  const target = resolveProviderSearchTarget(booking);
  const { vendors } = await fetchVendorCatalog({
    city: target.city,
    eventDate: first?.eventDate || null,
    serviceTypes: catalogServiceTypes(booking.days),
    latitude: target.latitude,
    longitude: target.longitude,
    strictCity: target.explicit,
  });
  const candidates = matchVendors(
    booking,
    vendors,
    booking.selectedPackage || "signature",
    booking.budget ?? 0,
    Array.from(excludedSet),
  );
  const chosen = candidates.slice(0, count);

  if (chosen.length === 0) {
    const updated = await saveBooking({
      ...booking,
      firms_status_message: "We searched for more suitable photography firms but couldn't find any additional matches right now.",
    });
    return { booking: updated, addedFirmNames: [] };
  }

  const newProviderIds = chosen.map((m) => m.vendorId);
  const newFirms: AssignedPhotographer[] = chosen.map((m) => ({
    id: m.vendorId,
    provider_id: m.vendorId,
    name: m.studioName,
    rating: m.rating,
    city: m.city,
    profile_image: m.imageUrl,
    has_accepted: false,
    is_confirmed: false,
    can_confirm: false,
    contact_unlocked: false,
    contact_phone: m.contactPhone,
    contact_email: m.contactEmail,
  }));

  let waveRemoteId: string;
  if (isDemoAuthMode()) {
    waveRemoteId = `bk_demo_${makeId("wave")}`;
  } else {
    const profile = await getStoredProfile();
    const waveView: Booking = { ...booking, assignedProviderIds: newProviderIds, selectedVendorId: newProviderIds[0] };
    try {
      const body = toCamartesBookingRequest(waveView, profile);
      const response = await camartesFetch<unknown>(
        "/api/bookings",
        { method: "POST", body: JSON.stringify(body) },
        { auth: true, requireAuth: false },
      );
      waveRemoteId = remoteBookingIdOf(response) || `bk_${makeId("wave")}`;
    } catch (err) {
      if (err instanceof CamartesApiError && (err.status === 400 || err.status === 403 || err.status === 500)) {
        throw err;
      }
      waveRemoteId = `bk_${makeId("wave")}`;
    }
  }

  const updated = await saveBooking({
    ...booking,
    replacementWaveIds: [...(booking.replacementWaveIds || []), waveRemoteId],
    assignedProviderIds: [...(booking.assignedProviderIds || []), ...newProviderIds],
    assigned_photographers: [...(booking.assigned_photographers || []), ...newFirms],
    assigned_count: (booking.assigned_photographers?.length || 0) + newFirms.length,
    firms_status_message: null,
  });

  return { booking: updated, addedFirmNames: newFirms.map((f) => f.name) };
}

