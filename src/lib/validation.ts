import { z } from "zod";
// Must match PASSWORD_MIN / PASSWORD_MAX in core/password.ts (that file uses
// node:crypto, so it is not imported here where browser code can use this file).
const PASSWORD_MIN = 10;
const PASSWORD_MAX = 128;

// Input validation shared by the API (authoritative) and the web forms (for
// instant feedback). The server always re-validates; client checks are only a
// convenience. We ask only for what each feature needs (data minimisation):
// no date of birth, gender, home address or ID number from guests.

const name = z
  .string()
  .trim()
  .min(1, "Enter your first name.")
  .max(50, "Use 50 characters or fewer.")
  .regex(/^[\p{L}][\p{L}' -]*$/u, "Use letters only.");

const email = z.string().trim().toLowerCase().max(254).email("Enter a valid email address.");
const password = z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`).max(PASSWORD_MAX);
const phone = z.string().trim().min(7).max(20);
const id = z.string().uuid();

export const signupSchema = z
  .object({
    firstName: name,
    email,
    password,
    ageBand: z.enum(["15-17", "18+"]),
    guardianPhone: phone.optional(),
    // Must be ticked by the person; never pre-ticked.
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "Please accept the Terms and Privacy Policy." }) }),
    // Optional and off by default.
    marketingOptIn: z.boolean().default(false),
    client: z.enum(["web", "mobile"]).default("web"),
  })
  .refine((v) => v.ageBand === "18+" || !!v.guardianPhone, {
    message: "Under 18s need a parent or guardian's phone number.",
    path: ["guardianPhone"],
  })
  .refine((v) => !(v.ageBand === "15-17" && v.marketingOptIn), {
    message: "We don't send marketing to under 18s.",
    path: ["marketingOptIn"],
  });

export const loginSchema = z.object({ email, password: z.string().min(1).max(PASSWORD_MAX), client: z.enum(["web", "mobile"]).default("web") });
export const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code.") });

export const bookingCreateSchema = z.object({
  listingId: id,
  startsAt: z.string().datetime(),
  // Older app versions don't send a format: those bookings are in person.
  format: z.enum(["virtual", "physical"]).optional().default("physical"),
  acceptRules: z.literal(true, { errorMap: () => ({ message: "Please agree to the Shadow rules." }) }),
});

export const bookingChangeSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("cancel"), reason: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal("reschedule"), startsAt: z.string().datetime() }),
]);

export const consentSignSchema = z.object({
  code: z.string().regex(/^\d{6}$/),
  filmingAllowed: z.boolean(),
  guardianName: name,
  relationship: z.enum(["parent", "legal_guardian"]),
});

export const checkInSchema = z.object({ bookingId: id, code: z.string().regex(/^\d{4}$/) });

export const sosSchema = z.object({
  bookingId: id,
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export const deletionRequestSchema = z.object({
  email,
  reason: z.string().trim().max(1000).optional(),
});

export const cookieConsentSchema = z.object({
  analytics: z.boolean(),
  version: z.string().max(20),
});

export const leadDecisionSchema = z.object({
  decision: z.enum(["approve_adults", "approve_teens", "request_info", "reject"]),
  reason: z.string().trim().min(3).max(1000),
});

export const searchSchema = z.object({
  q: z.string().trim().max(80).optional(),
  city: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,60}$/).optional().or(z.literal("").transform(() => undefined)),
  teens: z.enum(["1"]).optional(),
  format: z.enum(["virtual", "physical"]).optional().or(z.literal("").transform(() => undefined)),
  page: z.coerce.number().int().min(1).max(50).default(1),
});

// ---- Platform features ----

const text = (min: number, max: number, msg = "Please fill this in.") => z.string().trim().min(min, msg).max(max, `Use ${max} characters or fewer.`);
const slugish = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use letters, numbers and hyphens.").max(60);
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.");

export const messageSchema = z.object({ body: text(1, 2000, "Write a message.") });

export const reportSchema = z.object({
  reason: z.enum(["contact_details", "harassment", "inappropriate", "false_information", "safety", "other"]),
  details: z.string().trim().max(1000).optional().default(""),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  careerFit: z.number().int().min(1).max(5),
  text: z.string().trim().max(1500).optional().default(""),
});
export const reviewReplySchema = z.object({ reply: text(2, 1000) });

export const disputeSchema = z.object({
  reason: z.enum(["not_as_described", "lead_no_show", "cut_short", "safety", "other"]),
  details: text(10, 2000, "Tell us what happened (at least 10 characters)."),
});

export const supportSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).email("Enter a valid email address."),
  firstName: name,
  topic: z.enum(["booking", "payment", "hosting", "school", "account", "privacy", "other"]),
  bookingRef: z.string().trim().toUpperCase().regex(/^(BK|GB)-[A-Z0-9]{4,8}$/, "Booking references look like BK-ABC123.").optional().or(z.literal("")),
  message: text(10, 3000, "Tell us how we can help (at least 10 characters)."),
});
export const supportReplySchema = z.object({ message: text(2, 3000) });

export const leadApplicationSchema = z.object({
  career: text(2, 60),
  workplace: text(2, 100),
  city: slugish,
  yearsExperience: z.number().int().min(1, "You need at least a year's experience.").max(60),
  bio: text(40, 1500, "Tell us about your work (at least 40 characters)."),
  phone,
  idDocumentUploadId: id,
  proofUploadId: id,
  wantsTeens: z.boolean(),
  confirmAllowed: z.literal(true, { errorMap: () => ({ message: "Please confirm your workplace allows you to host." }) }),
});

export const listingSchema = z.object({
  title: text(10, 90),
  career: text(2, 60),
  area: text(2, 60),
  city: slugish,
  summary: text(60, 1200, "Describe the day (at least 60 characters)."),
  timeline: z.array(z.object({ time: z.string().trim().regex(/^\d{1,2}:\d{2}$/, "Use a time like 9:00."), activity: text(3, 140) })).min(3, "Add at least 3 steps.").max(12),
  task: text(10, 300),
  priceMinor: z.number().int().min(0).max(50_000_000), // in-person price; checked below
  maxGuests: z.number().int().min(1).max(12),
  photoUploadId: id.optional().nullable(),
  photoAlt: z.string().trim().max(200).optional().default(""),
  unavailableDates: z.array(dateKey).max(200).optional().default([]),
  // Formats: at least one. Virtual needs its own price (min ₦2,000) and length
  // (60-120 minutes); in person needs a venue type.
  formats: z.array(z.enum(["virtual", "physical"])).min(1, "Choose at least one format.").max(2),
  virtualPriceMinor: z.number().int().max(50_000_000).nullable().optional().default(null),
  virtualMinutes: z.number().int().nullable().optional().default(null),
  venueType: z.enum(["office_with_reception", "shared_workspace", "studio_or_workshop", "outdoor_site"]).nullable().optional().default(null),
  inPersonAfterVirtual: z.boolean().optional().default(false),
})
  .refine((v) => !v.photoUploadId || v.photoAlt.length >= 8, { message: "Describe the photo for people who can't see it (at least 8 characters).", path: ["photoAlt"] })
  .refine((v) => !v.formats.includes("physical") || v.priceMinor >= 500_000, { message: "The minimum price is ₦5,000.", path: ["priceMinor"] })
  .refine((v) => !v.formats.includes("virtual") || (v.virtualPriceMinor ?? 0) >= 200_000, { message: "The minimum virtual price is ₦2,000.", path: ["virtualPriceMinor"] })
  .refine((v) => !v.formats.includes("virtual") || (v.virtualMinutes !== null && v.virtualMinutes >= 60 && v.virtualMinutes <= 120), { message: "Virtual sessions last 60 to 120 minutes.", path: ["virtualMinutes"] })
  .refine((v) => !v.formats.includes("physical") || v.venueType !== null, { message: "Choose the type of venue.", path: ["venueType"] })
  .refine((v) => !v.inPersonAfterVirtual || (v.formats.includes("virtual") && v.formats.includes("physical")), { message: "Offer both formats to ask for a virtual session first.", path: ["inPersonAfterVirtual"] });

export const listingStatusSchema = z.object({ status: z.enum(["published", "paused"]) });

export const payoutAccountSchema = z.object({
  bankCode: z.string().trim().regex(/^[0-9A-Za-z]{3,10}$/, "Choose your bank."),
  accountNumber: z.string().trim().regex(/^\d{10}$/, "Nigerian account numbers have 10 digits."),
});

export const orgCreateSchema = z.object({
  name: text(3, 120),
  type: z.enum(["school", "employer"]),
  city: slugish,
  website: z.string().trim().url("Enter your website address, starting with https://").max(200).refine((u) => u.startsWith("https://"), "Use an https:// address."),
});

export const orgMemberSchema = z.object({
  firstName: name,
  className: text(1, 40),
  under18: z.boolean(),
  guardianPhone: phone.optional().or(z.literal("")),
}).refine((v) => !v.under18 || !!v.guardianPhone, { message: "Under 18s need a guardian phone number.", path: ["guardianPhone"] });

// Admin
export const reasonSchema = z.object({ reason: text(3, 1000, "Give a reason (kept in the audit log).") });
export const safetyCloseSchema = z.object({ outcome: text(3, 2000), createClaim: z.boolean().optional().default(false) });
export const claimCreateSchema = z.object({ bookingId: id, safetyCaseId: id.optional().nullable(), summary: text(5, 2000), amountMinor: z.number().int().min(0).max(1_000_000_000) });
export const claimUpdateSchema = z.object({
  status: z.enum(["open", "submitted", "approved", "rejected", "paid"]),
  insurerReference: z.string().trim().max(80).optional().default(""),
  note: z.string().trim().max(2000).optional().default(""),
});
export const disputeResolveSchema = z.object({ refundMinor: z.number().int().min(0), resolution: text(3, 2000) });
export const reportResolveSchema = z.object({ action: z.enum(["hide", "dismiss", "pause_listing"]), resolution: text(3, 1000) });
export const orgVerifySchema = z.object({ verify: z.boolean(), reason: text(3, 1000) });
export const invoiceSchema = z.object({ orgId: id, description: text(3, 200), days: z.number().int().min(1).max(500), amountMinor: z.number().int().min(100).max(10_000_000_000) });
export const catalogSchema = z.object({ kind: z.enum(["career", "city"]), name: text(2, 60), active: z.boolean() });
export const dropSchema = z.object({
  title: text(3, 90),
  description: text(10, 400),
  listingIds: z.array(id).min(1).max(24),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
}).refine((v) => new Date(v.endsAt) > new Date(v.startsAt), { message: "The end must be after the start.", path: ["endsAt"] });
export const settingsSchema = z.object({
  bookingsPaused: z.boolean(),
  signupsPaused: z.boolean(),
  bannerMessage: z.string().trim().max(200),
  minNoticeHours: z.number().int().min(12).max(336),
  reason: text(3, 500),
});
export const campaignSchema = z.object({
  subject: text(3, 120),
  paragraphs: z.array(text(1, 1500)).min(1).max(8),
  audience: z.enum(["adults_opted_in", "leads_opted_in"]),
});
export const teamRoleSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  roles: z.array(z.enum(["admin_support", "admin_safety", "admin_finance", "admin_content", "admin_ops", "super_admin"])).max(6),
  reason: text(3, 500),
});
export const manualRefundSchema = z.object({ amountMinor: z.number().int().min(1), reason: text(3, 1000) });

// ---- ID checks (NIN + selfie through a licensed provider) ----
// The NIN is passed straight to the provider by lib/server/identity.ts and is
// never stored, logged or returned. Only these schemas and that file name it.
const nin = z.string().trim().regex(/^\d{11}$/, "Enter the 11-digit NIN.");
const lastName = z
  .string()
  .trim()
  .min(1, "Enter your last name.")
  .max(50, "Use 50 characters or fewer.")
  .regex(/^[\p{L}][\p{L}' -]*$/u, "Use letters only.");
const idCheckConsent = z.literal(true, { errorMap: () => ({ message: "Tick the box to agree to the ID check." }) });

export const guardianIdCheckSchema = z.object({
  code: z.string().regex(/^\d{6}$/),
  firstName: name,
  lastName,
  relationship: z.enum(["parent", "legal_guardian"]),
  nin,
  agreeToIdCheck: idCheckConsent,
});

export const adultIdCheckSchema = z.object({
  firstName: name,
  lastName,
  phone,
  nin,
  agreeToIdCheck: idCheckConsent,
});

export const guardianCallDecisionSchema = z.object({
  decision: z.enum(["passed", "failed"]),
  reason: z.string().trim().min(5, "Say briefly what happened on the call.").max(1000),
});

export const schoolGuardianConfirmSchema = z.object({
  declaration: z.literal(true, { errorMap: () => ({ message: "Tick the declaration to confirm." }) }),
  confirmedByName: z.string().trim().min(2, "Enter your full name.").max(100).regex(/^[\p{L}][\p{L}' .-]*$/u, "Use letters only."),
});

export const guardianPaySchema = z.object({ email });
