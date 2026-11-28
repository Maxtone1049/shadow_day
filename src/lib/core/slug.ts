// Clean, readable URL slugs: "Afrobeats Producer – Surulere!" -> "afrobeats-producer-surulere"

export function slugify(input: string, maxLength = 80): string {
  const ascii = input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .toLowerCase();
  const slug = ascii
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
  if (slug.length <= maxLength) return slug;
  const cut = slug.slice(0, maxLength);
  const lastDash = cut.lastIndexOf("-");
  return (lastDash > 20 ? cut.slice(0, lastDash) : cut).replace(/-+$/g, "");
}

/** Slug for a public listing page: career + area + short id, so it stays unique. */
export function listingSlug(career: string, area: string, shortId: string): string {
  return `${slugify(`${career} ${area}`, 70)}-${shortId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8)}`;
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 100;
}
