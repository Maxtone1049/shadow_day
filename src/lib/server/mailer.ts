import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "./env";
import { log } from "./logger";
import { signValue } from "@/lib/core/tokens";
import { BUSINESS } from "@/lib/business";

// Email through SMTP (when SMTP_HOST is set) or Resend's HTTPS API. Credentials stay on the server.
// - Every email carries our business name and address.
// - Marketing emails include a one-click unsubscribe link and the
//   List-Unsubscribe / List-Unsubscribe-Post headers (RFC 8058), and are only
//   sent to people who opted in. Under 18s never receive marketing.

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function unsubscribeUrl(userId: string, list: "marketing" | "drops"): string {
  const token = signValue(env().SIGNING_SECRET, { uid: userId, list }, 60 * 60 * 24 * 365);
  return `${env().APP_ORIGIN}/api/v1/unsubscribe?t=${encodeURIComponent(token)}`;
}

type Mail = {
  to: string;
  subject: string;
  /** Plain paragraphs. They are escaped, so user text can't inject HTML. */
  paragraphs: string[];
  button?: { label: string; url: string };
  kind: "transactional" | "marketing";
  userId: string;
};

export async function sendEmail(mail: Mail): Promise<boolean> {
  const e = env();
  const unsub = mail.kind === "marketing" ? unsubscribeUrl(mail.userId, "marketing") : null;
  const prefs = `${e.APP_ORIGIN}/account#emails`;
  const footer = `${BUSINESS.legalName} · ${BUSINESS.registeredAddress}`;

  const html = `<!doctype html><html lang="en"><body style="font-family:Arial,sans-serif;color:#14213D;background:#F6F1E9;padding:24px">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:24px">
<p style="font-size:20px;font-weight:bold;margin:0 0 16px">Shadowday</p>
${mail.paragraphs.map((p) => `<p style="font-size:16px;line-height:1.5">${esc(p)}</p>`).join("")}
${mail.button ? `<p><a href="${esc(mail.button.url)}" style="display:inline-block;background:#C2410C;color:#ffffff;padding:12px 20px;border-radius:24px;text-decoration:none;font-weight:bold">${esc(mail.button.label)}</a></p>` : ""}
<hr style="border:none;border-top:1px solid #E6DCCD;margin:24px 0">
<p style="font-size:12px;color:#5B6170">${esc(footer)}</p>
<p style="font-size:12px;color:#5B6170">${unsub ? `<a href="${esc(unsub)}" style="color:#9A3412">Unsubscribe from these emails</a> · ` : ""}<a href="${esc(prefs)}" style="color:#9A3412">Email preferences</a></p>
</div></body></html>`;

  const text = [...mail.paragraphs, mail.button ? `${mail.button.label}: ${mail.button.url}` : "", "", footer, unsub ? `Unsubscribe: ${unsub}` : "", `Email preferences: ${prefs}`]
    .filter((l) => l !== undefined)
    .join("\n");

  const headers: Record<string, string> = {};
  if (unsub) {
    headers["List-Unsubscribe"] = `<${unsub}>, <mailto:${BUSINESS.supportEmail}?subject=unsubscribe>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }

  try {
    if (e.SMTP_HOST) {
      await smtp().sendMail({ from: e.EMAIL_FROM, to: mail.to, subject: mail.subject, html, text, headers });
      return true;
    }
    if (!e.RESEND_API_KEY) {
      log.warn("Email not sent: no SMTP_HOST or RESEND_API_KEY configured", { subject: mail.subject });
      return false;
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: e.EMAIL_FROM, to: [mail.to], subject: mail.subject, html, text, headers }),
    });
    if (!res.ok) {
      log.error("Email provider error", { status: res.status, subject: mail.subject });
      return false;
    }
    return true;
  } catch (err) {
    // Never let a mail outage break sign-up or other requests; the user can ask for a new code.
    const code = (err as { code?: string; responseCode?: number }) ?? {};
    log.error("Email send failed", { subject: mail.subject, code: code.code, responseCode: code.responseCode });
    return false;
  }
}

// ---- SMTP ----
// One pooled, TLS-verified connection per server process (survives hot reloads in dev).
declare global {
  var __sdSmtp: Transporter | undefined;
}

function smtp(): Transporter {
  if (!global.__sdSmtp) {
    const e = env();
    global.__sdSmtp = nodemailer.createTransport({
      host: e.SMTP_HOST,
      port: e.SMTP_PORT,
      secure: e.SMTP_SECURE ?? e.SMTP_PORT === 465,
      requireTLS: true, // on port 587, refuse to send if STARTTLS isn't offered
      auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASS } : undefined,
      tls: { minVersion: "TLSv1.2", servername: e.SMTP_HOST },
      pool: true,
      maxConnections: 3,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  return global.__sdSmtp;
}
