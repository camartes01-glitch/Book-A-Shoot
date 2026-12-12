/**
 * Booking domain types.
 *
 * Mirrors the relational structure suggested in the spec (section 34/35):
 * bookings -> booking_days -> {photography,videography,aerial,led,web_live}
 * requirements, plus booking-level budget/package/deliverables/matches.
 * Kept as normalized nested objects here since the client persists a single
 * JSON document per booking; `src/services/bookingApi.ts` is the seam where
 * this would be split across real relational tables server-side.
 */

export type EventCategoryGroup = "wedding" | "personal" | "commercial" | "pooja";

export type EventCategory = {
  id: string;
  group: EventCategoryGroup;
  label: string;
  enabled: boolean;
  order: number;
};

export type EventLocation = {
  placeId: string | null;
  formattedAddress: string;
  latitude: number | null;
  longitude: number | null;
  city: string;
  district: string;
  state: string;
  pincode: string;
  manuallyEdited: boolean;
};

export type PhotographyRequirement = {
  traditional: boolean;
  traditionalCount: number;
  candid: boolean;
  candidCount: number;
};

export type VideographyRequirement = {
  traditional: boolean;
  traditionalCount: number;
  candid: boolean;
  candidCount: number;
};

export type AerialRequirement = {
  drones: number;
};

export type LedWallRequirement = {
  enabled: boolean;
  size: string;
  screenCount: number;
};

export type WebLiveRequirement = {
  enabled: boolean;
  quality: "HD" | "4K";
  cameraCount: number;
  streamingPlatform: string;
  accessType: "private" | "public";
};

export type EventDay = {
  dayId: string;
  order: number;
  /** Monotonic editor revision. Stale persists with a lower revision are ignored. */
  dayRevision?: number;
  eventDate: string | null; // ISO yyyy-MM-dd
  eventTypeIds: string[];
  location: EventLocation;
  startTime: string | null; // "HH:mm"
  endTime: string | null; // "HH:mm", may be "next day" (overnight)
  overnight: boolean;
  photography: PhotographyRequirement;
  videography: VideographyRequirement;
  aerial: AerialRequirement;
  ledWall: LedWallRequirement;
  webLive: WebLiveRequirement;
};

export type PhotoDeliverables = {
  rawPhotos: boolean;
  editedPhotosOption: "25" | "50" | "100" | "custom";
  editedPhotosCustomCount: number | null;
  album: boolean;
  albumPagesOption: "10" | "15" | "20" | "25" | "custom" | null;
  albumPagesCustomCount: number | null;
};

export type VideoDeliverables = {
  rawVideo: boolean;
  editedTraditionalVideoCount: number;
  editedCinematicVideoCount: number;
  teaserCinematicEnabled?: boolean;
  teaserDurationMinutes?: number;
};

export type Deliverables = {
  photo: PhotoDeliverables;
  video: VideoDeliverables;
};

export type PackageTierId = "essential" | "signature" | "elite";

export type PackageServiceLine = {
  serviceId: string;
  label: string;
  quantity: number;
  minPrice: number;
  maxPrice: number;
  note?: string;
};

export type PackageOption = {
  id: PackageTierId;
  label: string;
  minPrice: number;
  maxPrice: number;
  headline: string;
  bullets: string[];
  serviceLines: PackageServiceLine[];
  recommended: boolean;
};

export type BudgetFeasibility = {
  estimatedCost: number;
  budget: number;
  isBelowEstimate: boolean;
  shortfall: number;
};

export type BookingStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "MATCHING"
  | "VENDOR_SELECTED"
  | "REQUEST_SENT"
  | "VENDOR_ACCEPTED"
  | "CUSTOMER_CONFIRMED"
  | "PAYMENT_PENDING"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "VENDOR_REJECTED"
  | "CUSTOMER_CANCELLED"
  | "VENDOR_CANCELLED"
  | "EXPIRED";

export type CounterOffer = {
  amount: number;
  note: string;
  createdAt: string;
  status: "pending" | "accepted" | "declined";
};

export type VendorMatchResult = {
  vendorId: string;
  studioName: string;
  city: string;
  rating: number;
  experienceYears: number;
  completedBookings: number;
  available: boolean;
  unavailableReason?: string;
  estimatedPrice: number;
  matchScore: number;
  /** First live portfolio image from the vendor catalog, when one exists. */
  imageUrl?: string;
  /** Studio neighbourhood / area from the vendor catalog, when present. */
  area?: string;
  /** Photography / Videography labels derived from the vendor's real capabilities. */
  serviceCategory?: string;
  contactPhone?: string;
  contactEmail?: string;
  contactMasked?: boolean;
  isStudio?: boolean;
  isFirm?: boolean;
  budgetPreference?: Array<"basic" | "medium" | "elite">;
  walletBalance?: number;
  isLocked?: boolean;
  hasMinBalance?: boolean;
};

export type ProviderLocationPreference = {
  mode: "event_location" | "preferred_area" | "another_area";
  city?: string;
  formattedAddress?: string;
};

export type LeadDistributionState = {
  totalAssigned: number;
  assignedAt: string;
  acceptedByVendorId?: string | null;
};

export type AssignedPhotographer = {
  id: string;
  provider_id: string;
  name: string;
  rating: number;
  city: string;
  profile_image?: string | null;
  has_accepted: boolean;
  is_confirmed: boolean;
  can_confirm: boolean;
  contact_unlocked: boolean;
  contact_phone?: string;
  contact_email?: string;
  contact_whatsapp?: string;
  accepted_at?: string | null;
  /** Timestamp when firm was assigned to the lead (used for 60m SLA). */
  assigned_at?: string | null;
  /** Set by the backend once a firm has declined/timed out on this lead. */
  has_rejected?: boolean;
  is_rejected?: boolean;
  status?: "REJECTED" | "TIMED_OUT" | "EXPIRED" | string;
  portfolio_items?: any[];
  social_unlocked?: boolean;
  instagram_url?: string;
  facebook_url?: string;
  youtube_url?: string;
  website_url?: string;
  social_links?: {
    instagram?: string;
    facebook?: string;
    youtube?: string;
    website?: string;
  };
};

/** CamReels request (Book A Shoot reels segment). Present only on CamReels bookings. */
export type ReelsRequest = {
  /** "reels": priced per reel (3-packs cheaper); "monthly": CamReels Monthly. Older drafts may say "single". */
  plan?: "reels" | "monthly" | "single";
  /** Id from REELS_CONTENT_TYPES, e.g. "instagram_reels". */
  contentType: string;
  /** Number of reels (0 for Monthly: unlimited). */
  reelCount: number;
  /** "edited": edited reels; "raw": raw footage only. Monthly is always edited. */
  editing: "edited" | "raw";
  /** Legacy field from the tier era; no longer used. */
  tier?: PackageTierId;
  /** Id from REELS_SETTINGS, e.g. "studio". */
  setting: string;
  durationHours: number;
  notes: string;
  /** Fixed total in INR (min and max are equal). */
  quoteMin: number;
  quoteMax: number;
};

export type Booking = {
  /** Set only for CamReels requests. */
  reels?: ReelsRequest | null;
  bookingId: string;
  customerId: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
  days: EventDay[];
  deliverables: Deliverables;
  expectedDeliveryDate: string | null;
  budget: number | null;
  selectedPackage: PackageTierId | null;
  packageOptions: PackageOption[] | null;
  providerLocationPreference?: ProviderLocationPreference | null;
  matches: VendorMatchResult[] | null;
  selectedVendorId: string | null;
  assignedProviderIds?: string[];
  leadDistribution?: LeadDistributionState | null;
  acceptedVendorContact?: {
    phone?: string;
    email?: string;
    studioName?: string;
  } | null;
  contactMasked?: boolean;
  estimatedAmount: number | null;
  counterOffer: CounterOffer | null;
  draftCompletionPct: number;
  /** Camartes `POST /api/bookings` identifier when the request was accepted by the backend. */
  remoteBookingId?: string | null;
  /** Raw Camartes status string, when the backend returned one. */
  remoteStatus?: string | null;
  firms_status_message?: string | null;
  assigned_count?: number;
  confirmed_provider_id?: string | null;
  assigned_photographers?: AssignedPhotographer[];
  eventType?: string | null;
  eventName?: string | null;
  replacedBookingId?: string | null;
  /** Business hours SLA window (e.g. "9:00 AM - 9:00 PM IST"). */
  sla_window?: string | null;
  /** Timestamp when 60m response window begins. */
  sla_active_from?: string | null;
  /** Timestamp when request times out if not accepted. */
  expires_at?: string | null;
  provider_assigned_at?: Record<string, string>;
  dispatched_at?: string | null;
  excludedVendorIds?: string[];
  /**
   * Remote booking ids from automatic per-slot replacement dispatches (see
   * `dispatchReplacementFirms`) — each is its own `POST /api/bookings` row
   * server-side (there's no "add providers to an existing booking" endpoint),
   * but stays folded into this same local Booking/card, never surfaced as a
   * separate one. Empty for every booking created before this feature.
   */
  replacementWaveIds?: string[];
  /** Which 24-hour photographer search this is (1 = first send; +1 per "Search again"). */
  searchCycle?: number;
  /** When the current 24-hour search ends (ISO). */
  searchEndsAt?: string | null;
  /** The current search is over (no more firms are being contacted). */
  searchWindowClosed?: boolean;
  /** Server says "Search again" can restart the search on this same request. */
  canSearchAgainRemote?: boolean;
  /** The customer already rated this booking (server flag review_submitted / client_review_submitted). */
  reviewSubmitted?: boolean;
  /** Last time the customer updated this request after sending it (ISO). */
  lastEditedAt?: string | null;
};

export type CustomerProfile = {
  customerId: string;
  name: string;
  mobile: string;
  email: string;
  avatarInitials: string;
  savedAddresses: EventLocation[];
};

export type AppNotificationCategory = "all" | "booking" | "message" | "reminder";

/**
 * Canonical notification types the client can generate/display.
 * Legacy values ("message" | "booking" | "system" | "reminder" | "match") are kept
 * for backward compatibility with whatever the Camartes backend already sends,
 * since it has no shared enum with the client today (see notificationsStore.ts).
 * There is deliberately no "payment" type — see notificationContent.isPaymentRelated().
 */
export type AppNotificationType =
  | "welcome"
  | "request_sent"
  | "vendor_accepted"
  | "vendor_rejected"
  | "new_search_dispatched"
  | "request_updated"
  | "search_expired"
  | "search_window_closed"
  | "search_restarted"
  | "chat_message"
  | "event_reminder"
  | "draft_resume_nudge"
  | "draft_followup_nudge"
  | "marketing_nudge"
  | "message"
  | "booking"
  | "system"
  | "reminder"
  | "match"
  | "new_review"
  | "review"
  | "support_ticket";

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  bookingId?: string;
  userId?: string;
  firmId?: string;
  firmName?: string;
  type?: AppNotificationType;
  category?: AppNotificationCategory;
  actionType?: "reply" | "view_booking" | "view_matches";
  data?: Record<string, unknown>;
};

