"use client";

import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";

export default function SupportForm() {
  return (
    <ApiForm
      path="/support"
      submitLabel="Send message"
      toBody={(f) => ({
        firstName: String(f.get("firstName") ?? ""),
        email: String(f.get("email") ?? ""),
        topic: String(f.get("topic") ?? ""),
        bookingRef: String(f.get("bookingRef") ?? ""),
        message: String(f.get("message") ?? ""),
      })}
    >
      {(errors) => (
        <>
          <Field label="First name" name="firstName" autoComplete="given-name" required maxLength={50} error={errors.firstName} />
          <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} error={errors.email} hint="If you're signed in, we reply to your account email." />
          <div className="field">
            <label htmlFor="topic">Topic</label>
            <select id="topic" name="topic" required aria-invalid={errors.topic ? true : undefined}>
              <option value="">Choose a topic</option>
              <option value="booking">A booking</option>
              <option value="payment">Payment or refund</option>
              <option value="hosting">Hosting as a Lead</option>
              <option value="school">Schools and employers</option>
              <option value="account">My account</option>
              <option value="privacy">My personal data</option>
              <option value="other">Something else</option>
            </select>
          </div>
          <Field label="Booking reference (optional)" name="bookingRef" maxLength={12} placeholder="BK-ABC123" error={errors.bookingRef} />
          <div className="field">
            <label htmlFor="message">How can we help?</label>
            <textarea id="message" name="message" rows={5} required minLength={10} maxLength={3000} aria-invalid={errors.message ? true : undefined} />
            {errors.message ? <span className="error" role="alert">{errors.message}</span> : null}
          </div>
        </>
      )}
    </ApiForm>
  );
}
