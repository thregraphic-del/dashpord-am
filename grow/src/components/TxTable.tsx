import type { Dict, Locale } from "@/lib/i18n/dict";
import { dateTime, money } from "@/lib/format";
import type { TxRow } from "@/lib/types";

/** Signed effect of a transaction on the member's spendable money (pending + available). */
function signOf(tx: TxRow): "+" | "−" | "" {
  const d = Number(tx.delta_available) + Number(tx.delta_pending);
  if (tx.type === "withdrawal_hold" || tx.type === "withdrawal_paid") return "−";
  if (tx.type === "reward_credited" || tx.type === "withdrawal_released") return "+";
  return d > 0 ? "+" : d < 0 ? "−" : "";
}

export function TxTable({ rows, t, locale }: { rows: TxRow[]; t: Dict; locale: Locale }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>{t.common.date}</th><th>{t.common.status}</th><th>{t.common.amount}</th><th>{t.wallet.balanceAfter}</th></tr></thead>
        <tbody>
          {rows.map((tx) => {
            const sign = signOf(tx);
            return (
              <tr key={tx.id}>
                <td className="whitespace-nowrap text-slate-500">{dateTime(tx.created_at, locale)}</td>
                <td>
                  <span className="font-semibold">{(t.wallet.tx as Record<string, string>)[tx.type] ?? tx.type}</span>
                  {tx.description && <span className="block max-w-xs truncate text-xs text-slate-500">{tx.description}</span>}
                </td>
                <td className={`ltr whitespace-nowrap font-bold ${sign === "+" ? "text-brand-700" : sign === "−" ? "text-rose-600" : "text-amber-600"}`}>
                  {sign}{money(tx.amount, locale)}
                </td>
                <td className="ltr whitespace-nowrap text-slate-600">{money(tx.available_after, locale)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
