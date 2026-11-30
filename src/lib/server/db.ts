import "server-only";
import { MongoClient, type Db, type Collection } from "mongodb";
import { env } from "./env";
import type { VerificationLevel, GuardianLevel, VenueType, DayFormat } from "@/lib/core/eligibility";

// All ids are random strings (crypto.randomUUID), not ObjectIds, so the same id
// works in URLs, the mobile app and access rules without conversion.

export type UserDoc = {
  _id: string;
  email: string; // stored lower-case; unique index
  emailVerifiedAt: Date | null;
  passwordHash: string;
  firstName: string;
  ageBand: "15-17" | "18+";
  roles: string[];
  orgId: string | null;
  orgRole: "org_admin" | "org_teacher" | "org_viewer" | null;
  phoneEnc: string | null;
  phoneIndex: string | null;
  guardianUserId: string | null;
  guardianPhoneEnc: string | null;
  guardianVerifiedAt: Date | null;
  // What this account may book (see lib/core/eligibility.ts). Older documents
  // may lack these; read them through verificationLevelOf()/guardianLevelOf().
  verificationLevel?: VerificationLevel; // adults: "basic" until their own ID check passes
  guardianLevel?: GuardianLevel; // 15-17 only; adults are always "none"
  marketingOptIn: boolean;
  marketingOptInAt: Date | null;
  creditMinor?: number; // credit from late cancellations, valid 12 months
  totpSecret: string | null;
  totpLastCounter: number;
  suspendedAt: Date | null;
  deletionRequestedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type SessionDoc = {
  _id: string; // sha256 of the token, never the token itself
  userId: string;
  client: "web" | "mobile";
  mfaVerified: boolean;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  userAgent: string;
  deviceFp?: string; // keyed hash of user agent + network at sign-in (guardian risk checks only)
};

export type ListingDoc = {
  _id: string;
  slug: string;
  leadUserId: string;
  title: string;
  career: string;
  area: string;
  city: string;
  summary: string;
  timeline: { time: string; activity: string }[];
  task: string;
  priceMinor: number;
  currency: "NGN" | "GBP" | "USD";
  acceptsTeens: boolean;
  maxGuests: number;
  // Formats (lib/core/formats.ts). Listings created before formats existed are
  // in-person only; read them through formatsOf().
  formats?: DayFormat[]; // at least one
  virtualPriceMinor?: number | null; // min ₦2,000 when virtual is offered
  virtualMinutes?: number | null; // 60-120
  venueType?: VenueType; // required for in-person days; teens' need an office or shared workspace
  inPersonAfterVirtual?: boolean; // hybrid: in person only after a good virtual session with this Lead
  photo: { uploadId: string; alt: string } | null;
  status: "draft" | "pending" | "published" | "paused";
  pausedByAdmin?: boolean; // moderation pause: the Lead can't republish until an admin lifts it
  unavailableDates?: string[]; // YYYY-MM-DD in Lagos time; bookings on these dates are refused
  ratingSum: number;
  ratingCount: number;
  updatedAt: Date;
  createdAt: Date;
};

export type BookingDoc = {
  _id: string;
  reference: string;
  listingId: string;
  leadUserId: string;
  guestUserId: string | null;
  guardianUserId: string | null;
  orgId: string | null;
  groupSize: number;
  startsAt: Date;
  endsAt: Date;
  status: "pending_payment" | "pending_consent" | "confirmed" | "checked_in" | "completed" | "cancelled" | "no_show";
  priceMinor: number;
  commissionMinor: number;
  leadReceivesMinor: number;
  currency: "NGN" | "GBP" | "USD";
  checkInCodeHash: string;
  checkInCodeEnc: string;
  paymentReference: string | null;
  paidAt: Date | null;
  cancelledBy?: "guest" | "lead" | "shadowday";
  refundDueMinor?: number; // refund owed but not yet confirmed by Paystack (Finance follows up)
  refundedMinor?: number;
  refundedAt?: Date | null;
  creditIssuedMinor?: number;
  payoutId?: string | null; // set when included in a Lead payout
  disputeOpen?: boolean; // holds the payout while a dispute is open
  reviewed?: boolean;
  consentId: string | null;
  format?: DayFormat; // missing on older bookings = "physical"
  hybridOf?: string; // the virtual booking that unlocked this in-person day
  leadWouldHostAgain?: boolean | null; // Lead's answer after the day (hybrid unlock)
  paidByGuardian?: boolean; // teens' in-person days are paid by the guardian from an SMS link
  guardianPayTokenHash?: string | null; // sha256 of the guardian payment link token
  createdAt: Date;
  updatedAt: Date;
};

export type ConsentDoc = {
  _id: string;
  kind: "account" | "booking";
  bookingId: string | null;
  childUserId: string | null;
  childFirstName: string;
  guardianPhoneEnc: string;
  tokenHash: string;
  otpHash: string | null;
  otpExpiresAt: Date | null;
  otpAttempts: number;
  textVersion: string;
  filmingAllowed: boolean | null;
  guardianName: string | null;
  relationship: "parent" | "legal_guardian" | null;
  signedAt: Date | null;
  withdrawnAt: Date | null;
  createdAt: Date;
};

// A guardian's ID check for one child (Phase 2 fills these in). Never holds the
// raw NIN, phone number or selfie: only the provider's result and reference.
export type GuardianVerificationDoc = {
  _id: string;
  childUserId: string;
  guardianFirstName: string;
  guardianLastName: string;
  relationship: "parent" | "legal_guardian";
  method: "nin_selfie" | "school";
  providerRef: string | null;
  ninIndex: string | null; // keyed hash of the NIN: spots one NIN guarding many teens
  phoneIndex: string | null; // keyed hash of the guardian phone used for consent
  nameMatch: boolean;
  phoneMatch: boolean;
  livenessPassed: boolean;
  status: "pending" | "verified" | "failed" | "revoked";
  riskFlags: string[];
  videoCallStatus: "not_required" | "required" | "passed" | "failed";
  verifiedBy: string | null; // staff id for manual decisions
  checkedAt: Date | null; // when the provider's result came in
  createdAt: Date;
  decidedAt: Date | null;
};

// An adult's own ID check (for in-person days). Result and reference only.
export type IdVerificationDoc = {
  _id: string;
  userId: string;
  providerRef: string | null;
  ninIndex: string | null;
  nameMatch: boolean;
  livenessPassed: boolean;
  status: "pending" | "verified" | "failed";
  createdAt: Date;
  decidedAt: Date | null;
};

export type CodeDoc = {
  _id: string;
  purpose: "verify_email" | "delete_account";
  userId: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
};

export type SafetyCaseDoc = {
  _id: string;
  bookingId: string;
  raisedByUserId: string;
  status: "open" | "closed";
  latitude: number | null;
  longitude: number | null;
  openedAt: Date;
  closedAt: Date | null;
  outcome: string | null;
};

export type AuditDoc = {
  _id: string;
  at: Date;
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  reason: string | null;
  meta: Record<string, unknown>;
};


// ---- Platform features (messaging, reviews, support, payouts, admin) ----

export type MessageDoc = {
  _id: string;
  bookingId: string;
  participantIds: string[]; // guest, guardian, Lead and (for group days) org staff
  senderId: string;
  senderRole: "guest" | "guardian" | "lead" | "org" | "shadowday";
  body: string; // contact details are masked before saving
  masked: boolean;
  hiddenAt: Date | null; // set by moderation
  createdAt: Date;
  expireAt: Date; // TTL: 12 months after the day
};

export type ReviewDoc = {
  _id: string;
  bookingId: string; // unique: one review per booking
  listingId: string;
  leadUserId: string;
  guestUserId: string;
  guestFirstName: string;
  rating: number; // 1-5
  careerFit: number; // 1-5, private to the guest and aggregate analytics
  text: string;
  leadReply: string | null;
  hiddenAt: Date | null;
  createdAt: Date;
};

export type ReportDoc = {
  _id: string;
  targetType: "message" | "review" | "listing" | "user";
  targetId: string;
  reporterId: string;
  reason: "contact_details" | "harassment" | "inappropriate" | "false_information" | "safety" | "other";
  details: string;
  status: "open" | "actioned" | "dismissed";
  resolvedBy: string | null;
  resolvedAt: Date | null;
  resolution: string | null;
  createdAt: Date;
};

export type DisputeDoc = {
  _id: string;
  bookingId: string; // unique
  guestUserId: string;
  leadUserId: string;
  reason: "not_as_described" | "lead_no_show" | "cut_short" | "safety" | "other";
  details: string;
  status: "open" | "resolved_refund" | "resolved_no_refund";
  refundMinor: number;
  resolvedBy: string | null;
  resolvedAt: Date | null;
  resolution: string | null;
  createdAt: Date;
};

export type SupportTicketDoc = {
  _id: string;
  reference: string;
  userId: string | null;
  email: string;
  firstName: string;
  topic: "booking" | "payment" | "hosting" | "school" | "account" | "privacy" | "other";
  bookingRef: string | null;
  status: "open" | "waiting" | "closed";
  messages: { from: "user" | "staff"; staffId: string | null; body: string; at: Date }[];
  createdAt: Date;
  updatedAt: Date;
};

export type LeadApplicationDoc = {
  _id: string;
  userId: string; // unique while open
  career: string;
  workplace: string;
  city: string;
  yearsExperience: number;
  bio: string;
  phoneEnc: string;
  idDocumentUploadId: string | null;
  proofUploadId: string | null;
  wantsTeens: boolean;
  status: "pending" | "info_requested" | "approved" | "rejected";
  teensApproved: boolean;
  decidedBy: string | null;
  decidedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PayoutAccountDoc = {
  _id: string; // the Lead's user id
  recipientCode: string; // Paystack transfer recipient; full account number is never stored
  bankName: string;
  accountLast4: string;
  accountName: string;
  updatedAt: Date;
};

export type PayoutDoc = {
  _id: string;
  leadUserId: string;
  amountMinor: number;
  currency: "NGN" | "GBP" | "USD";
  bookingIds: string[];
  status: "pending_approval" | "processing" | "paid" | "failed" | "rejected";
  createdBy: string;
  approvedBy: string | null; // must differ from createdBy (four-eyes rule)
  transferReference: string;
  failureReason: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type OrgDoc = {
  _id: string;
  name: string;
  type: "school" | "employer";
  city: string;
  website: string;
  createdBy: string;
  verifiedAt: Date | null;
  verifiedBy: string | null;
  packageDaysLeft: number;
  createdAt: Date;
};

export type OrgMemberDoc = {
  _id: string;
  orgId: string;
  firstName: string;
  className: string;
  under18: boolean;
  guardianPhoneEnc: string | null;
  guardianLevel?: GuardianLevel; // "school_verified" once the school confirms its records

  createdAt: Date;
};

export type InvoiceDoc = {
  _id: string;
  number: string;
  orgId: string;
  description: string;
  days: number;
  amountMinor: number;
  currency: "NGN" | "GBP" | "USD";
  status: "issued" | "paid" | "void";
  issuedBy: string;
  issuedAt: Date;
  paidAt: Date | null;
};

export type ClaimDoc = {
  _id: string;
  bookingId: string;
  safetyCaseId: string | null;
  summary: string;
  amountMinor: number;
  status: "open" | "submitted" | "approved" | "rejected" | "paid";
  insurerReference: string;
  notes: { by: string; body: string; at: Date }[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

export type CatalogDoc = {
  _id: string; // "career:<slug>" or "city:<slug>"
  kind: "career" | "city";
  slug: string;
  name: string;
  active: boolean;
  updatedAt: Date;
};

export type DropDoc = {
  _id: string;
  title: string;
  description: string;
  listingIds: string[];
  startsAt: Date;
  endsAt: Date;
  createdBy: string;
  createdAt: Date;
};

export type SettingsDoc = {
  _id: "platform";
  bookingsPaused: boolean;
  signupsPaused: boolean;
  bannerMessage: string;
  minNoticeHours: number;
  updatedBy: string | null;
  updatedAt: Date;
};

export type CampaignDoc = {
  _id: string;
  subject: string;
  paragraphs: string[];
  audience: "adults_opted_in" | "leads_opted_in";
  status: "draft" | "sending" | "sent";
  lastUserId: string | null; // cursor for batch sending
  sentCount: number;
  createdBy: string;
  createdAt: Date;
  sentAt: Date | null;
};

declare global {
  // eslint-disable-next-line no-var
  var __sdMongo: Promise<MongoClient> | undefined;
}

function client(): Promise<MongoClient> {
  if (!global.__sdMongo) {
    const e = env();
    // The connection string decides TLS when it says (mongodb+srv://, tls= or ssl=).
    // Otherwise the live site always encrypts traffic to the database; staging
    // follows the server (a self-hosted MongoDB without TLS still connects).
    const uriSetsTls = e.MONGODB_URI.startsWith("mongodb+srv://") || /[?&](tls|ssl)=/i.test(e.MONGODB_URI);
    const c = new MongoClient(e.MONGODB_URI, {
      ...(uriSetsTls ? {} : { tls: e.NODE_ENV === "production" && e.APP_ENV === "production" }),
      maxPoolSize: 20,
      serverSelectionTimeoutMS: 5000,
      appName: "shadowday-web",
    });
    global.__sdMongo = c.connect();
  }
  return global.__sdMongo;
}

export async function db(): Promise<Db> {
  return (await client()).db(env().MONGODB_DB);
}

export async function col<T extends { _id: string }>(name: string): Promise<Collection<T>> {
  return (await db()).collection<T>(name);
}

export const C = {
  users: () => col<UserDoc>("users"),
  sessions: () => col<SessionDoc>("sessions"),
  listings: () => col<ListingDoc>("listings"),
  bookings: () => col<BookingDoc>("bookings"),
  consents: () => col<ConsentDoc>("consents"),
  audit: () => col<AuditDoc>("audit_log"),
  codes: () => col<CodeDoc>("codes"),
  safety: () => col<SafetyCaseDoc>("safety_cases"),
  messages: () => col<MessageDoc>("messages"),
  reviews: () => col<ReviewDoc>("reviews"),
  reports: () => col<ReportDoc>("reports"),
  disputes: () => col<DisputeDoc>("disputes"),
  support: () => col<SupportTicketDoc>("support_tickets"),
  leadApps: () => col<LeadApplicationDoc>("lead_applications"),
  payoutAccounts: () => col<PayoutAccountDoc>("payout_accounts"),
  payouts: () => col<PayoutDoc>("payouts"),
  orgs: () => col<OrgDoc>("orgs"),
  orgMembers: () => col<OrgMemberDoc>("org_members"),
  invoices: () => col<InvoiceDoc>("invoices"),
  claims: () => col<ClaimDoc>("claims"),
  catalog: () => col<CatalogDoc>("catalog"),
  drops: () => col<DropDoc>("drops"),
  settings: () => col<SettingsDoc>("settings"),
  campaigns: () => col<CampaignDoc>("campaigns"),
  guardianVerifications: () => col<GuardianVerificationDoc>("guardian_verifications"),
  idVerifications: () => col<IdVerificationDoc>("id_verifications"),
};
