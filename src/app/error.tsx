"use client";

import Link from "next/link";

// Shown for unexpected errors. We never show error details or stack traces;
// Next.js only passes a digest the team can look up in the server logs.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container section narrow stack">
      <h1>Something went wrong</h1>
      <p>Please try again. If it keeps happening, contact us and quote this reference: <code>{error.digest ?? "n/a"}</code></p>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => reset()}>Try again</button>
        <Link href="/" className="btn btn-secondary">Home</Link>
      </div>
    </div>
  );
}
