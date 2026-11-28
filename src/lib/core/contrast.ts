// WCAG 2.2 colour contrast. The brand palette is checked by tests so a colour
// change that breaks readability fails the build.

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const h = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`Bad colour: ${hex}`);
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(fg: string, bg: string): number {
  const a = luminance(fg);
  const b = luminance(bg);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** Brand colours, shared with the CSS variables in globals.css and the Flutter theme. */
export const PALETTE = {
  ink: "#14213D",
  sand: "#F6F1E9",
  white: "#FFFFFF",
  accent: "#C2410C",
  accentDark: "#9A3412",
  muted: "#5B6170",
  body: "#3B4256",
  success: "#14532D",
  successBg: "#DCEFE3",
  danger: "#B91C1C",
  navySoft: "#C9D1E3",
  peach: "#FDBA8C",
} as const;

/** Every text/background pair used in the product, with the minimum ratio it must meet. */
export const REQUIRED_PAIRS: { fg: keyof typeof PALETTE; bg: keyof typeof PALETTE; min: number; use: string }[] = [
  { fg: "ink", bg: "sand", min: 4.5, use: "Body text on page background" },
  { fg: "ink", bg: "white", min: 4.5, use: "Text on cards" },
  { fg: "muted", bg: "sand", min: 4.5, use: "Secondary text on page" },
  { fg: "muted", bg: "white", min: 4.5, use: "Secondary text on cards" },
  { fg: "body", bg: "white", min: 4.5, use: "Paragraph text on cards" },
  { fg: "white", bg: "accent", min: 4.5, use: "Primary button" },
  { fg: "accentDark", bg: "sand", min: 4.5, use: "Links on page background" },
  { fg: "accent", bg: "white", min: 4.5, use: "Links on cards" },
  { fg: "white", bg: "ink", min: 4.5, use: "Text on dark panels" },
  { fg: "navySoft", bg: "ink", min: 4.5, use: "Secondary text on dark panels" },
  { fg: "peach", bg: "ink", min: 4.5, use: "Labels on dark panels" },
  { fg: "success", bg: "successBg", min: 4.5, use: "Success badges" },
  { fg: "white", bg: "danger", min: 4.5, use: "SOS button" },
];
