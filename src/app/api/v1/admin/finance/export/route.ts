import { NextResponse } from "next/server";
import { api } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { csvCell } from "@/lib/core/platform";
import { audit } from "@/lib/server/audit";

// Paid bookings for one month as CSV for the accountant. No names or contact
// details: references and amounts only. Cells are guarded against spreadsheet
// formula injection.
export const GET = api({ auth: "required", permission: "finance:read", rate: "upload" }, async (ctx) => {
  const month = ctx.req.nextUrl.searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return NextResponse.json({ error: "Use month=YYYY-MM." }, { status: 400 });
  // Month boundaries in Lagos time (UTC+1).
  const [y, m] = month.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1) - 3_600_000);
  const end = new Date(Date.UTC(y, m, 1) - 3_600_000);
  const rows = await (await C.bookings()).find({ paidAt: { $gte: start, $lt: end } }, { projection: { reference: 1, paidAt: 1, priceMinor: 1, commissionMinor: 1, leadReceivesMinor: 1, refundedMinor: 1, currency: 1, status: 1 } }).sort({ paidAt: 1 }).limit(20000).toArray();
  const header = ["reference", "paid_at", "status", "currency", "price", "commission", "lead_share", "refunded"].map(csvCell).join(",");
  const lines = rows.map((b) => [b.reference, b.paidAt?.toISOString(), b.status, b.currency, b.priceMinor / 100, b.commissionMinor / 100, b.leadReceivesMinor / 100, (b.refundedMinor ?? 0) / 100].map(csvCell).join(","));
  await audit({ actorId: ctx.actor!.id, action: "finance.exported", targetType: "finance", targetId: month });
  return new NextResponse([header, ...lines].join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="shadowday-bookings-${month}.csv"`, "Cache-Control": "no-store" },
  });
});
