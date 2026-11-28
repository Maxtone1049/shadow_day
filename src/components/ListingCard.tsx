import Link from "next/link";
import Img from "./Img";
import { formatMoney } from "@/lib/core/money";
import type { ListingDoc } from "@/lib/server/db";
import { formatsOf, priceFor, FORMAT_LABEL } from "@/lib/core/formats";

export default function ListingCard({ l }: { l: Pick<ListingDoc, "slug" | "title" | "career" | "area" | "city" | "priceMinor" | "currency" | "photo" | "acceptsTeens" | "formats" | "virtualPriceMinor" | "virtualMinutes"> }) {
  // Each format shows its own full price (no booking fee on either).
  const prices = formatsOf(l).map((f) => ({ f, p: priceFor(l, f) })).filter((x): x is { f: "virtual" | "physical"; p: number } => x.p !== null);
  return (
    <article className="card row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
      {l.photo ? (
        <Img src={`/api/v1/uploads/${l.photo.uploadId}`} alt={l.photo.alt} width={88} height={88} style={{ borderRadius: 12, objectFit: "cover" }} sizes="88px" />
      ) : null}
      <div className="stack" style={{ gap: 4, flex: 1 }}>
        <h3 style={{ margin: 0 }}><Link href={`/careers/${l.slug}`}>{l.title}</Link></h3>
        <span className="muted">{l.area}, {l.city}{l.acceptsTeens ? " · Teens welcome" : ""}</span>
        <span className="muted">{formatsOf(l).map((f) => FORMAT_LABEL[f]).join(" or ")}</span>
        <strong>
          {prices.map((x, i) => <span key={x.f}>{i ? " · " : ""}{prices.length > 1 ? `${FORMAT_LABEL[x.f]} ` : ""}{formatMoney(x.p, l.currency)}</span>)}{" "}
          <span className="muted" style={{ fontWeight: 400 }}>total, no booking fee</span>
        </strong>
      </div>
    </article>
  );
}
