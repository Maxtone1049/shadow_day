import type { Metadata } from "next";
import ConfirmDeletion from "./ConfirmDeletion";

export const metadata: Metadata = {
  title: "Confirm data deletion",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// The token stays in the URL only on this page; the referrer policy stops it
// leaking to other sites, and nothing happens until the button is pressed.
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  return (
    <div className="container section narrow stack">
      <h1>Confirm data deletion</h1>
      {t ? (
        <>
          <p>Pressing the button closes your Shadowday account and erases your personal data within 30 days. This can&apos;t be undone.</p>
          <ConfirmDeletion token={t.slice(0, 2048)} />
        </>
      ) : (
        <p className="alert alert-error" role="alert">This link is incomplete. Please use the link in your email again.</p>
      )}
    </div>
  );
}
