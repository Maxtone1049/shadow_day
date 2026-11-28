import Link from "next/link";
import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import { verificationLevelOf, guardianLevelOf, levelLabel } from "@/lib/core/eligibility";
import { idChecksAvailable } from "@/lib/server/identity";
import AdultIdCheck from "./AdultIdCheck";

export const metadata: Metadata = { title: "Verify your account", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = {
  pending: "Your check is in progress. Refresh this page in a minute to see the result. If you closed the selfie page, you can start again after 30 minutes.",
  failed: "Your last check didn't pass. Check the name and NIN and try again, or contact us.",
  verified: "Your ID is verified.",
};

export default async function VerifyPage() {
  const { user } = await requirePage({ next: "/account/verify" });
  const minor = user.ageBand === "15-17";
  const level = { ageBand: user.ageBand, verificationLevel: verificationLevelOf(user), guardianLevel: guardianLevelOf(user) };
  const latest = minor ? null : await (await C.idVerifications()).find({ userId: user._id }, { projection: { status: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(1).next();
  const available = idChecksAvailable();
  // A check left unfinished (for example, the selfie page was closed) can be restarted after 30 minutes.
  const inProgress = latest?.status === "pending" && Date.now() - latest.createdAt.getTime() < 30 * 60_000;
  return (
    <div className="container section narrow stack" style={{ maxWidth: 600, gap: 20 }}>
      <Link href="/account">← Back to your account</Link>
      <h1>Verify your account</h1>
      <p><strong>Your level:</strong> {levelLabel(level)}</p>
      {minor ? (
        <>
          <p>Virtual days need your parent or guardian to approve your account by text.</p>
          <p>In-person days also need your parent or guardian to complete an ID check (their NIN and a short selfie check) from the text link we sent them, or your school to confirm them from its records. Before your first in-person day, Shadowday also has a short video call with them.</p>
          <p className="muted">Only the result of the check is kept by Shadowday.</p>
        </>
      ) : level.verificationLevel === "id_verified" ? (
        <p className="alert alert-success">Your ID is verified. You can book virtual and in-person days.</p>
      ) : (
        <>
          <p>Virtual days only need a verified email address. In-person days need a quick ID check: your NIN and a short selfie check with our licensed verification provider. Shadowday keeps only the result, not your NIN or selfie.</p>
          {latest ? <p className="alert" role="status">{STATUS[latest.status]}</p> : null}
          {!available ? (
            <p className="alert" style={{ background: "#fff7ed", color: "#7c2d12" }}>Online ID checks aren&apos;t open yet, so in-person days can&apos;t be booked from this account for now. Questions? <Link href="/contact">Contact us</Link>.</p>
          ) : !user.emailVerifiedAt ? (
            <p className="alert alert-error" role="alert">Please <Link href="/verify-email">verify your email</Link> first.</p>
          ) : inProgress ? null : (
            <AdultIdCheck firstName={user.firstName} />
          )}
        </>
      )}
    </div>
  );
}
