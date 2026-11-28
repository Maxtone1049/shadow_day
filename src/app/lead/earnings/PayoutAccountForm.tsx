"use client";

import { useRouter } from "next/navigation";
import ApiForm from "@/components/ApiForm";
import Field from "@/components/Field";

export default function PayoutAccountForm({ banks, hasAccount }: { banks: { code: string; name: string }[]; hasAccount: boolean }) {
  const router = useRouter();
  return (
    <details className="card" open={!hasAccount}>
      <summary style={{ fontWeight: 600, cursor: "pointer", minHeight: 32 }}>{hasAccount ? "Change payout account" : "Add payout account"}</summary>
      <ApiForm
        path="/lead/payout-account"
        method="PUT"
        submitLabel="Check and save account"
        successMessage={() => "Account saved. We've emailed you to confirm the change."}
        onDone={() => router.refresh()}
        toBody={(f) => ({ bankCode: String(f.get("bankCode") ?? ""), accountNumber: String(f.get("accountNumber") ?? "").replace(/\s/g, "") })}
      >
        {(errors) => (
          <>
            <div className="field">
              <label htmlFor="bankCode">Bank</label>
              <select id="bankCode" name="bankCode" required aria-invalid={errors.bankCode ? true : undefined}>
                <option value="">Choose your bank</option>
                {banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
              </select>
              {banks.length === 0 ? <span className="hint">The bank list couldn&apos;t load. Refresh the page to try again.</span> : null}
            </div>
            <Field label="Account number (10 digits)" name="accountNumber" inputMode="numeric" autoComplete="off" maxLength={10} required error={errors.accountNumber} hint="It must be in your name. We check it with your bank and keep only the last 4 digits." />
          </>
        )}
      </ApiForm>
    </details>
  );
}
