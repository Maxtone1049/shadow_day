// Phone number normalisation to E.164. Nigeria first; UK and US for the Q4 launch.

export function normalizePhone(input: string, defaultCountry: "NG" | "GB" | "US" = "NG"): string | null {
  if (typeof input !== "string") return null;
  const raw = input.replace(/[\s().-]/g, "");
  if (!/^\+?\d{7,15}$/.test(raw)) return null;
  let e164: string;
  if (raw.startsWith("+")) e164 = raw;
  else if (raw.startsWith("00")) e164 = `+${raw.slice(2)}`;
  else if (defaultCountry === "NG" && raw.startsWith("0") && raw.length === 11) e164 = `+234${raw.slice(1)}`;
  else if (defaultCountry === "NG" && raw.startsWith("234")) e164 = `+${raw}`;
  else if (defaultCountry === "GB" && raw.startsWith("0") && raw.length === 11) e164 = `+44${raw.slice(1)}`;
  else if (defaultCountry === "US" && raw.length === 10) e164 = `+1${raw}`;
  else return null;
  if (e164.startsWith("+234") && !/^\+234[789]\d{9}$/.test(e164)) return null;
  if (!/^\+[1-9]\d{6,14}$/.test(e164)) return null;
  return e164;
}

/** Shows only the last 4 digits, for screens and support tools. */
export function maskPhone(e164: string): string {
  if (e164.length < 8) return "••••";
  return `${e164.slice(0, 4)} ••• ••• ${e164.slice(-4)}`;
}
