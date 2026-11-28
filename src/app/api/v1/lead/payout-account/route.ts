import { api, ok, ApiError, forbidden } from "@/lib/server/http";
import { C } from "@/lib/server/db";
import { payoutAccountSchema } from "@/lib/validation";
import { listBanks, resolveAccount, createRecipient } from "@/lib/server/paystack";
import { sendEmail } from "@/lib/server/mailer";
import { audit } from "@/lib/server/audit";

// Where a Lead gets paid. The account is checked with the bank through
// Paystack and saved as a Paystack transfer recipient; we keep only the bank
// name, the last 4 digits and the account name. Changing it emails the Lead,
// so a hijacked account can't quietly redirect payouts.

export const GET = api({ auth: "required", rate: "read" }, async (ctx) => {
  const a = await (await C.payoutAccounts()).findOne({ _id: ctx.actor!.id });
  return ok({ account: a ? { bankName: a.bankName, accountLast4: a.accountLast4, accountName: a.accountName, updatedAt: a.updatedAt } : null });
});

export const PUT = api({ auth: "required", rate: "otp", requireVerifiedEmail: true }, async (ctx) => {
  const actor = ctx.actor!;
  if (!actor.roles.includes("lead")) throw forbidden();
  const { bankCode, accountNumber } = await ctx.body(payoutAccountSchema);
  const bank = (await listBanks()).find((b) => b.code === bankCode);
  if (!bank) throw Object.assign(new ApiError(400, "Choose your bank.", "bad_request"), { fields: { bankCode: "Choose your bank." } });
  const resolved = await resolveAccount(accountNumber, bankCode);
  if (!resolved) throw Object.assign(new ApiError(400, "We couldn't find that account. Check the number and bank.", "bad_request"), { fields: { accountNumber: "Check the account number." } });
  const recipientCode = await createRecipient({ name: resolved.accountName, accountNumber, bankCode });
  if (!recipientCode) throw new ApiError(502, "We couldn't save your account just now. Please try again.", "provider_error");
  const accounts = await C.payoutAccounts();
  const previous = await accounts.findOne({ _id: actor.id });
  const doc = { _id: actor.id, recipientCode, bankName: bank.name, accountLast4: accountNumber.slice(-4), accountName: resolved.accountName, updatedAt: new Date() };
  await accounts.replaceOne({ _id: actor.id }, doc, { upsert: true });
  await audit({ actorId: actor.id, action: previous ? "payout_account.changed" : "payout_account.added", targetType: "user", targetId: actor.id, meta: { bank: bank.name, last4: doc.accountLast4 } });
  const user = await (await C.users()).findOne({ _id: actor.id }, { projection: { email: 1 } });
  if (user) {
    await sendEmail({
      to: user.email,
      subject: "Your Shadowday payout account was updated",
      paragraphs: [`Payouts will now go to ${bank.name} account ending ${doc.accountLast4} (${resolved.accountName}).`, "If you didn't make this change, contact us immediately and change your password."],
      kind: "transactional",
      userId: actor.id,
    });
  }
  return ok({ ok: true, account: { bankName: doc.bankName, accountLast4: doc.accountLast4, accountName: doc.accountName } });
});
