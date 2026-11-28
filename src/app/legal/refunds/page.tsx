import LegalPage from "@/components/LegalPage";
import { pageMeta } from "@/lib/seo";
import { BUSINESS } from "@/lib/business";

export const metadata = pageMeta({
  title: "Refund Policy",
  description: "When you get a full refund, when you get credit, and how to ask for a refund on Shadowday.",
  path: "/legal/refunds",
});

// Keep in sync with refundFor() in src/lib/core/money.ts (tested).
export default function Refunds() {
  return (
    <LegalPage title="Refund Policy">
      <p>This policy is simple on purpose. The price you see is the price you pay, with no booking fees, so a full refund always returns everything you paid.</p>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">What happened</th><th scope="col">What you get</th></tr></thead>
        <tbody>
          <tr><td>You cancel an in-person day 72 hours or more before the start</td><td>Full refund</td></tr>
          <tr><td>You cancel an in-person day less than 72 hours before the start</td><td>Credit for the full amount, valid for 12 months on any shadow day</td></tr>
          <tr><td>You cancel a virtual session 24 hours or more before the start</td><td>Full refund</td></tr>
          <tr><td>You cancel a virtual session less than 24 hours before the start</td><td>Credit for the full amount, valid for 12 months on any shadow day</td></tr>
          <tr><td>The Lead cancels, or doesn&apos;t turn up</td><td>Full refund (or credit, if you prefer)</td></tr>
          <tr><td>The day is stopped for safety reasons, or you use SOS</td><td>Full refund</td></tr>
          <tr><td>A guardian doesn&apos;t approve a booking for an under 18</td><td>Full refund</td></tr>
          <tr><td>The day was very different from its description</td><td>Contact us within 7 days; we review and may refund in full or in part</td></tr>
          <tr><td>You don&apos;t turn up without cancelling</td><td>No refund</td></tr>
        </tbody>
      </table></div>
      <h2>How refunds are paid</h2>
      <p>Refunds go back to the original payment method, usually within 5 to 10 business days depending on your bank. You can move a booking to another date free of charge up to 72 hours before an in-person day, or 24 hours before a virtual session.</p>
      <h2>Schools and employers</h2>
      <p>Group days use days from your package. A group day cancelled 5 or more days ahead returns the day to your package. Package refunds follow your contract.</p>
      <h2>How to ask</h2>
      <p>Cancel in the app or website under My days, or email <a href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a> with your booking reference.</p>
    </LegalPage>
  );
}
