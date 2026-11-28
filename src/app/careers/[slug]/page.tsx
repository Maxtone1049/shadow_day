import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { listingsRepo } from "@/lib/server/repo";
import { pageMeta, SITE_URL } from "@/lib/seo";
import { isValidSlug } from "@/lib/core/slug";
import { formatMoney } from "@/lib/core/money";
import { listingLd, breadcrumbLd } from "@/lib/core/jsonld";
import JsonLd from "@/components/JsonLd";
import Img from "@/components/Img";
import ReportButton from "@/components/ReportButton";
import { publicReviews } from "@/lib/server/reviews";
import { formatsOf, priceFor, minutesFor, VENUE_LABEL } from "@/lib/core/formats";

// Rendered per request: the CSP nonce (see middleware.ts) must be unique to each response.
export const dynamic = "force-dynamic";

async function load(slug: string) {
  if (!isValidSlug(slug)) return null;
  try {
    return await listingsRepo.publicBySlug(slug);
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const l = await load(slug);
  if (!l) return { title: "Shadow day not found", robots: { index: false } };
  return pageMeta({
    title: `${l.title} in ${l.area}, ${l.city}`,
    description: `${l.summary} Full price ${formatMoney(l.priceMinor, l.currency)}, no booking fee.`,
    path: `/careers/${l.slug}`,
    image: l.photo ? `/api/v1/uploads/${l.photo.uploadId}` : undefined,
    imageAlt: l.photo?.alt,
  });
}

export default async function ListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = await load(slug);
  if (!l) notFound();
  const url = `${SITE_URL}/careers/${l.slug}`;
  // Ratings are shown only when real reviews from completed days exist.
  const rating = l.ratingCount > 0 ? l.ratingSum / l.ratingCount : null;
  const reviews = await publicReviews(l._id).catch(() => []);
  return (
    <article className="container section stack narrow">
      <nav aria-label="Breadcrumb" className="muted"><Link href="/careers">Careers</Link> › {l.career}</nav>
      {l.photo ? <Img src={`/api/v1/uploads/${l.photo.uploadId}`} alt={l.photo.alt} width={760} height={400} priority sizes="(max-width: 800px) 100vw, 760px" style={{ borderRadius: 16, objectFit: "cover", width: "100%" }} /> : null}
      <h1>{l.title}</h1>
      <p className="muted">{l.area}, {l.city} · up to {l.maxGuests} {l.maxGuests === 1 ? "guest" : "guests"}{l.acceptsTeens ? " · Teens welcome with guardian consent" : " · Adults only"}</p>
      {rating ? <p>Rated {rating.toFixed(1)} out of 5 from {l.ratingCount} verified {l.ratingCount === 1 ? "guest" : "guests"}.</p> : <p className="muted">New Lead: no reviews yet.</p>}
      <p>{l.summary}</p>
      <section aria-labelledby="day">
        <h2 id="day">How your day runs</h2>
        <ol className="stack" style={{ paddingLeft: 20 }}>
          {l.timeline.map((t) => <li key={`${t.time}-${t.activity}`}><strong>{t.time}</strong> {t.activity}</li>)}
        </ol>
        <p><strong>Your hands-on task:</strong> {l.task}</p>
      </section>
      <section className="card stack" aria-labelledby="price">
        <h2 id="price" style={{ fontSize: "1.2rem" }}>Ways to join and prices</h2>
        <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {formatsOf(l).map((f) => {
            const p = priceFor(l, f);
            if (p === null) return null;
            return (
              <li key={f} className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                <div className="stack" style={{ gap: 2 }}>
                  <strong>{f === "virtual" ? `Virtual session (${minutesFor(l, f)} minutes)` : "In person (6 hours)"}</strong>
                  <span className="muted">
                    {f === "virtual"
                      ? "Join by video from the Shadowday app or website. Full refund up to 24 hours before."
                      : `${l.venueType ? `${VENUE_LABEL[l.venueType]}. ` : ""}ID check needed (guardian ID check for 15–17s). Full refund up to 72 hours before.${l.inPersonAfterVirtual ? " This Lead hosts in person after a virtual session together." : ""}`}
                  </span>
                </div>
                <span style={{ fontSize: "1.3rem" }}><strong>{formatMoney(p, l.currency)}</strong></span>
              </li>
            );
          })}
        </ul>
        <p className="muted" style={{ margin: 0 }}>Each price is the full price. No booking or service fees are added. In-person days include day insurance. <Link href="/legal/refunds">Refund policy</Link>.</p>
        <Link href={`/book/${l._id}`} className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Choose a date</Link>
      </section>
      <section aria-labelledby="reviews-h">
        <h2 id="reviews-h">Reviews from guests</h2>
        {reviews.length === 0 ? <p className="muted">No reviews yet. Only guests who completed a day can review.</p> : (
          <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
            {reviews.map((r) => (
              <li key={r._id} className="card stack" style={{ gap: 6 }}>
                <strong>{r.guestFirstName} · {r.rating} out of 5</strong>
                <span className="muted" style={{ fontSize: "0.9rem" }}>{new Date(r.createdAt).toLocaleDateString("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" })} · verified guest</span>
                {r.text ? <p style={{ margin: 0 }}>{r.text}</p> : null}
                {r.leadReply ? <p style={{ margin: 0 }}><strong>Lead&apos;s reply:</strong> {r.leadReply}</p> : null}
                <ReportButton targetType="review" targetId={r._id} label="Report this review" />
              </li>
            ))}
          </ul>
        )}
      </section>
      <p>Not sure? Read <Link href="/safety">how we check Leads</Link> or <Link href="/careers">browse other careers</Link>.</p>
      <JsonLd data={[
        listingLd({ url, title: l.title, description: l.summary, city: l.city, priceNaira: l.priceMinor / 100, currency: l.currency, ratingValue: rating ?? undefined, reviewCount: l.ratingCount }),
        breadcrumbLd([{ name: "Careers", url: `${SITE_URL}/careers` }, { name: l.title, url }]),
      ]} />
    </article>
  );
}
