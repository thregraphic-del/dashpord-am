import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { Empty, PageHeader, Pagination, Section } from "@/components/ui";
import { TxTable } from "@/components/TxTable";
import type { TxRow } from "@/lib/types";

export const metadata = { title: "سجل المعاملات · Transactions" };
const PAGE = 25;

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { supabase, profile } = await requireMember();
  const { t, locale } = await getI18n();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { data } = await supabase.from("wallet_transactions").select("*").eq("user_id", profile.id)
    .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE).returns<TxRow[]>();
  const rows = (data ?? []).slice(0, PAGE);
  return (
    <>
      <Link href="/wallet" className="text-sm font-semibold text-brand-700">← {t.wallet.title}</Link>
      <div className="mt-3"><PageHeader title={t.wallet.history} /></div>
      <Section>
        {rows.length ? <TxTable rows={rows} t={t} locale={locale} /> : <Empty>{t.wallet.noTx}</Empty>}
        <Pagination page={page} hasNext={(data ?? []).length > PAGE} makeHref={(p) => `/wallet/transactions?page=${p}`} labels={t.common} />
      </Section>
    </>
  );
}
