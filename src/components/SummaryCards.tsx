import type { Transaction } from "../types";

interface Props {
  transactions: Transaction[];
}

export default function SummaryCards({ transactions }: Props) {
  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);
  const balance = totalIncome - totalExpense;

  const fmt = (n: number) =>
    n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      {/* Income */}
      <div className="glass-card p-6 relative overflow-hidden group hover:scale-[1.02] transition-transform duration-300">
        <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full -translate-y-8 translate-x-8 group-hover:scale-150 transition-transform duration-500" />
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center text-xl">
            📈
          </div>
          <span className="text-(--text-muted) text-sm font-medium">รายรับทั้งหมด</span>
        </div>
        <p className="text-2xl font-bold text-emerald-400">+฿{fmt(totalIncome)}</p>
      </div>

      {/* Expense */}
      <div className="glass-card p-6 relative overflow-hidden group hover:scale-[1.02] transition-transform duration-300">
        <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/10 rounded-full -translate-y-8 translate-x-8 group-hover:scale-150 transition-transform duration-500" />
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/20 flex items-center justify-center text-xl">
            📉
          </div>
          <span className="text-(--text-muted) text-sm font-medium">รายจ่ายทั้งหมด</span>
        </div>
        <p className="text-2xl font-bold text-rose-400">-฿{fmt(totalExpense)}</p>
      </div>

      {/* Balance */}
      <div className="glass-card p-6 relative overflow-hidden group hover:scale-[1.02] transition-transform duration-300 animate-pulse-glow">
        <div className="absolute top-0 right-0 w-24 h-24 bg-violet-500/10 rounded-full -translate-y-8 translate-x-8 group-hover:scale-150 transition-transform duration-500" />
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-violet-500/20 flex items-center justify-center text-xl">
            💰
          </div>
          <span className="text-(--text-muted) text-sm font-medium">ยอดคงเหลือ</span>
        </div>
        <p className={`text-2xl font-bold ${balance >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
          ฿{fmt(balance)}
        </p>
      </div>
    </div>
  );
}
