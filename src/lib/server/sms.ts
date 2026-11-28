import "server-only";
import { env } from "./env";
import { log } from "./logger";

// SMS through Termii (Nigeria). The phone number is passed straight to the
// provider and is never logged in full (the logger masks it).
export async function sendSms(toE164: string, message: string): Promise<boolean> {
  const e = env();
  if (!e.TERMII_API_KEY) {
    log.warn("SMS not sent: TERMII_API_KEY missing", { phone: toE164 });
    return false;
  }
  const res = await fetch("https://api.ng.termii.com/api/sms/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      to: toE164.replace("+", ""),
      from: e.TERMII_SENDER_ID,
      sms: message.slice(0, 480),
      type: "plain",
      channel: "dnd",
      api_key: e.TERMII_API_KEY,
    }),
  });
  if (!res.ok) {
    log.error("SMS provider error", { status: res.status, phone: toE164 });
    return false;
  }
  return true;
}
