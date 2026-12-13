import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { money } from "@/lib/format";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Notice } from "@/components/ui";
import { requestWithdrawalAction } from "@/app/actions/member";
import type { WalletRow } from "@/lib/types";

export const metadata = { title: "طلب سحب · Withdraw" };

export default async function WithdrawPage() {
  const { supabase, profile } = await requireMember();
  const { t, locale } = await getI18n();
  const [{ data: w }, { data: s }, { count: openCount }] = await Promise.all([
    supabase.from("wallets").select("*").eq("user_id", profile.id).single<WalletRow>(),
    supabase.from("platform_settings").select("min_withdrawal").single<{ min_withdrawal: number }>(),
    supabase.from("withdrawal_requests").select("id", { count: "exact", head: true }).eq("user_id", profile.id).in("status", ["new", "under_review", "approved"]),
  ]);
  const available = Number(w?.available_balance ?? 0);
  const min = Number(s?.min_withdrawal ?? 10);
  const blocked = available < min || profile.status !== "active" || (openCount ?? 0) > 0;

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link href="/wallet" className="text-sm font-semibold text-brand-700">← {t.wallet.title}</Link>
      <div className="card p-5 sm:p-7">
        <h1 className="text-xl font-extrabold text-brand-950">{t.withdraw.title}</h1>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-brand-50 p-3"><p className="text-xs text-brand-800">{t.wallet.available}</p><p className="ltr text-xl font-black text-brand-700">{money(available, locale)}</p></div>
          <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-600">{t.wallet.minNotice}</p><p className="ltr text-xl font-black">{money(min, locale)}</p></div>
        </div>
        <div className="mt-4 space-y-2">
          <Notice tone="info">{t.withdraw.manualNotice}</Notice>
          {available < min && <Notice tone="warn">{t.withdraw.notEnough}</Notice>}
          {(openCount ?? 0) > 0 && <Notice tone="warn">{t.errors.withdrawal_already_open}</Notice>}
          {profile.status !== "active" && <Notice tone="error">{t.errors.account_not_active}</Notice>}
        </div>
        {!blocked && (
          <ActionForm action={requestWithdrawalAction} className="mt-6 space-y-4">
            <div>
              <label className="label" htmlFor="amount">{t.withdraw.amount}</label>
              <input className="input ltr" id="amount" name="amount" type="number" step="0.01" min={min} max={available} defaultValue={available.toFixed(2)} required />
            </div>
            <div>
              <label className="label" htmlFor="bank_name">{t.withdraw.bankName}</label>
              <input className="input" id="bank_name" name="bank_name" required maxLength={120} />
            </div>
            <div>
              <label className="label" htmlFor="account_holder">{t.withdraw.holder}</label>
              <input className="input" id="account_holder" name="account_holder" required maxLength={120} defaultValue={profile.full_name} />
            </div>
            <div>
              <label className="label" htmlFor="iban">{t.withdraw.iban}</label>
              <input className="input ltr uppercase" id="iban" name="iban" required autoComplete="off" placeholder="SA00 0000 0000 0000 0000 0000" />
              <p className="hint">{t.withdraw.ibanHint}</p>
            </div>
            <SubmitButton className="btn-primary w-full py-3">{t.withdraw.send}</SubmitButton>
          </ActionForm>
        )}
      </div>
    </div>
  );
}
