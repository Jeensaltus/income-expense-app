import { useState, useEffect, useRef, useCallback } from "react";
import type { Transaction } from "../types";

const PAGE_SIZE = 20;
const LOAD_MORE = 15;

interface Props {
  transactions: Transaction[];
  onDelete: (id: string) => void;
  usersMap?: Record<string, string>;
  filter: "all" | "income" | "expense";
  onFilterChange: (filter: "all" | "income" | "expense") => void;
  dateFrom: string;
  dateTo: string;
  onDateFromChange: (v: string) => void;
  onDateToChange: (v: string) => void;
  onResetClick?: () => void;
  resetDisabled?: boolean;
  currentUserId?: string;
}

export default function TransactionList({
  transactions,
  onDelete,
  usersMap,
  filter,
  onFilterChange,
  dateFrom,
  dateTo,
  onDateFromChange,
  onDateToChange,
  onResetClick,
  resetDisabled = false,
  currentUserId,
}: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [showDateFilter, setShowDateFilter] = useState(false);

  const dateFromRef = useRef<HTMLInputElement>(null);
  const dateToRef = useRef<HTMLInputElement>(null);

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisibleCount(PAGE_SIZE);
    setExpandedId(null);
  }, [transactions, dateFrom, dateTo, filter]);

  const loadMore = useCallback(() => {
    if (visibleCount >= transactions.length) return;
    setIsLoadingMore(true);
    setTimeout(() => {
      setVisibleCount((prev) => Math.min(prev + LOAD_MORE, transactions.length));
      setIsLoadingMore(false);
    }, 300);
  }, [visibleCount, transactions.length]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMore();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadMore]);

  const fmt = (n: number) =>
    n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("th-TH", {
      day: "numeric",
      month: "short",
      year: "2-digit"
    });
  };

  const formatInputDate = (dateStr: string) => {
    if (!dateStr) return "วัน/เดือน/ปี";
    const [y, m, d] = dateStr.split("-");
    const buddhistYear = parseInt(y) + 543;
    return `${d}/${m}/${buddhistYear}`;
  };

  const hasDateFilter = dateFrom || dateTo;
  const visibleTransactions = transactions.slice(0, visibleCount);
  const allLoaded = visibleCount >= transactions.length;

  const filterButtons = (
    <div className="flex items-center gap-2 overflow-x-auto py-1 pr-0.5 no-scrollbar">
      {(["all", "income", "expense"] as const).map((f) => (
        <button
          key={f}
          type="button"
          onClick={() => onFilterChange(f)}
          className={`shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${filter === f
            ? f === "income"
              ? "bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/30"
              : f === "expense"
                ? "bg-rose-500/20 text-rose-400 ring-1 ring-rose-500/30"
                : "bg-violet-500/20 text-violet-400 ring-1 ring-violet-500/30"
            : "bg-white/5 text-(--text-muted) hover:bg-white/10"
            }`}
        >
          {f === "all" ? "ทั้งหมด" : f === "income" ? "📈 รายรับ" : "📉 รายจ่าย"}
        </button>
      ))}
      {onResetClick && (
        <button
          type="button"
          onClick={onResetClick}
          disabled={resetDisabled}
          className="shrink-0 translate-y-0.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap bg-red-500/15 text-red-400 border border-red-500/35 hover:bg-red-500/25 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-red-500/15"
        >
          รีเซ็ต
        </button>
      )}
    </div>
  );

  if (transactions.length === 0 && !hasDateFilter) {
    return (
      <div className="space-y-4 animate-fade-in">
        {filterButtons}
        <div className="glass-card p-12 text-center">
          <div className="text-5xl mb-4">📭</div>
          <p className="text-(--text-muted) text-lg">ยังไม่มีรายการ</p>
          <p className="text-(--text-muted) opacity-60 text-sm mt-1">เพิ่มรายการของคุณได้เลย</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div className="flex items-center gap-3">
          <div>
            <h2 className="text-lg font-semibold text-(--text-main)">รายการทั้งหมด</h2>
            <p className="text-sm text-(--text-muted) opacity-70 mt-0.5">
              {transactions.length} รายการ
              {hasDateFilter && <span className="text-violet-400 ml-1">(กรองตามวันที่)</span>}
            </p>
          </div>
          <button
            onClick={() => setShowDateFilter(!showDateFilter)}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${showDateFilter ? "bg-violet-500/20 text-violet-400" : "bg-white/5 text-(--text-muted) hover:bg-white/10"}`}
            title="กรองตามวันที่"
          >
            <span className={`text-xs transition-transform duration-300 ${showDateFilter ? "rotate-180" : ""}`}>▼</span>
          </button>
        </div>
        {filterButtons}
      </div>

      {showDateFilter && (
        <div className="flex justify-start">
          <div className="glass-card p-3 sm:px-5 sm:py-2.5 flex flex-col sm:flex-row sm:items-center gap-3 animate-slide-down shadow-xl shadow-black/10 border-violet-500/10 w-full sm:w-auto sm:max-w-3xl sm:rounded-2xl">

            <div className="flex items-center justify-between sm:justify-start gap-4 border-b border-white/5 pb-2 sm:border-none sm:pb-0">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-violet-500/10 flex items-center justify-center">
                  <span className="text-xs sm:text-sm">📅</span>
                </div>
                <span className="text-[10px] sm:text-sm text-(--text-muted) font-bold uppercase tracking-wider">ช่วงวันที่</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    const today = new Date().toISOString().split("T")[0];
                    onDateFromChange(today);
                    onDateToChange(today);
                  }}
                  className="text-[10px] sm:text-xs bg-violet-500/10 hover:bg-violet-500/20 text-violet-400 px-2.5 py-1.5 rounded-lg transition-all border border-violet-500/20 whitespace-nowrap"
                >
                  วันนี้
                </button>
                <button
                  onClick={() => {
                    const now = new Date();
                    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
                    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                    const toISO = (d: Date) => {
                      const offset = d.getTimezoneOffset();
                      const localDate = new Date(d.getTime() - (offset * 60 * 1000));
                      return localDate.toISOString().split("T")[0];
                    };
                    onDateFromChange(toISO(firstDay));
                    onDateToChange(toISO(lastDay));
                  }}
                  className="text-[10px] sm:text-xs bg-violet-500/10 hover:bg-violet-500/20 text-violet-400 px-2.5 py-1.5 rounded-lg transition-all border border-violet-500/20 whitespace-nowrap"
                >
                  เดือนนี้
                </button>
                {/* Clear button for Mobile Only */}
                {hasDateFilter && (
                  <button
                    onClick={() => { onDateFromChange(""); onDateToChange(""); }}
                    className="sm:hidden w-7 h-7 flex items-center justify-center text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all"
                    title="ล้างวันที่"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-row items-center gap-2 flex-1 min-w-0 sm:min-w-[400px]">
              <div
                className="relative flex items-center gap-1.5 sm:gap-2 flex-1 bg-black/10 sm:bg-white/5 border border-(--card-border) rounded-lg px-2 sm:px-3 py-1.5 hover:bg-white/10 hover:border-violet-500/30 transition-all cursor-pointer group min-w-[120px] sm:min-w-[160px]"
                onClick={() => dateFromRef.current?.showPicker()}
              >
                <label className="text-[9px] sm:text-xs text-(--text-muted) whitespace-nowrap cursor-pointer group-hover:text-violet-400 transition-colors">ตั้งแต่</label>
                <div className="flex-1 text-[11px] sm:text-sm text-(--text-main) font-medium whitespace-nowrap">
                  {formatInputDate(dateFrom)}
                </div>
                <input
                  ref={dateFromRef}
                  type="date"
                  value={dateFrom}
                  onChange={(e) => onDateFromChange(e.target.value)}
                  max={dateTo || undefined}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
              </div>

              <span className="text-(--text-muted) opacity-30 text-xs shrink-0">→</span>

              <div
                className="relative flex items-center gap-1.5 sm:gap-2 flex-1 bg-black/10 sm:bg-white/5 border border-(--card-border) rounded-lg px-2 sm:px-3 py-1.5 hover:bg-white/10 hover:border-violet-500/30 transition-all cursor-pointer group min-w-[120px] sm:min-w-[160px]"
                onClick={() => dateToRef.current?.showPicker()}
              >
                <label className="text-[9px] sm:text-xs text-(--text-muted) whitespace-nowrap cursor-pointer group-hover:text-violet-400 transition-colors">ถึง</label>
                <div className="flex-1 text-[11px] sm:text-sm text-(--text-main) font-medium whitespace-nowrap">
                  {formatInputDate(dateTo)}
                </div>
                <input
                  ref={dateToRef}
                  type="date"
                  value={dateTo}
                  onChange={(e) => onDateToChange(e.target.value)}
                  min={dateFrom || undefined}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
              </div>
            </div>

            {/* Clear Button (Shown only on Desktop when dates are selected) */}
            {hasDateFilter && (
              <button
                onClick={() => {
                  onDateFromChange("");
                  onDateToChange("");
                }}
                className="hidden sm:flex sm:w-8 h-8 items-center justify-center bg-rose-500/15 text-rose-500 hover:bg-rose-500 hover:text-white rounded-lg transition-all border border-rose-500/20 shadow-lg shadow-rose-500/5 group/clear shrink-0 animate-fade-in"
                title="ล้างวันที่"
              >
                <span className="text-sm font-bold group-hover/clear:rotate-90 transition-transform duration-300">✕</span>
              </button>
            )}
          </div>
        </div>
      )}

      {transactions.length === 0 && hasDateFilter && (
        <div className="glass-card p-12 text-center">
          <div className="text-5xl mb-4">🔍</div>
          <p className="text-(--text-muted) text-lg">ไม่พบรายการในช่วงวันที่ที่เลือก</p>
          <button
            onClick={() => { onDateFromChange(""); onDateToChange(""); }}
            className="mt-4 text-sm text-violet-400 hover:text-violet-300 transition-colors"
          >
            ล้างตัวกรองวันที่
          </button>
        </div>
      )}

      {transactions.length > 0 && (
        <div className="glass-card overflow-hidden">
          <div className="divide-y divide-(--card-border)">
            {visibleTransactions.map((tx, i) => (
              <div
                key={tx.id}
                className="flex items-center gap-2 sm:gap-4 px-3 sm:px-5 py-3 sm:py-4 hover:bg-white/3 transition-colors group"
                style={{ animationDelay: `${i * 30}ms` }}
              >
                <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-base sm:text-lg shrink-0 ${tx.type === "income" ? "bg-emerald-500/15" : "bg-rose-500/15"}`}>
                  {tx.type === "income" ? "💵" : "💸"}
                </div>
                <div
                  className="flex-1 min-w-0 cursor-pointer"
                  onClick={() => toggleExpand(tx.id)}
                  title={tx.note}
                >
                  <div className="flex items-center gap-2">
                    <span className={`font-medium text-sm sm:text-base text-(--text-main) ${expandedId === tx.id ? "whitespace-normal wrap-break-word" : "truncate"}`}>
                      {tx.note}
                    </span>
                  </div>
                  {(tx.userName || usersMap?.[tx.userId]) && (
                    <p className={`text-xs text-(--text-muted) opacity-70 mt-0.5 ${expandedId === tx.id ? "whitespace-normal wrap-break-word" : "truncate"}`}>
                      {tx.userName || usersMap?.[tx.userId]}
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-sm sm:text-base font-semibold ${tx.type === "income" ? "text-emerald-400" : "text-rose-400"}`}>
                    {tx.type === "income" ? "+" : "-"}฿{fmt(tx.amount)}
                  </p>
                  <p className="text-xs text-(--text-muted) mt-0.5">{formatDate(tx.date)}</p>
                </div>
                <button
                  onClick={() => (!currentUserId || currentUserId === tx.userId) ? onDelete(tx.id) : undefined}
                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white flex items-center justify-center transition-all shrink-0 ml-1 sm:ml-2 ${(!currentUserId || currentUserId === tx.userId) ? "" : "invisible"}`}
                  title="ลบรายการ"
                  disabled={!(!currentUserId || currentUserId === tx.userId)}
                >
                  <span className="text-sm sm:text-lg">✕</span>
                </button>
              </div>
            ))}
          </div>
          <div ref={sentinelRef} className="px-5 py-4 text-center">
            {isLoadingMore ? (
              <div className="flex items-center justify-center gap-2 text-sm text-(--text-muted)">
                <svg className="w-4 h-4 animate-spin text-violet-400" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
                </svg>
                <span>กำลังโหลดเพิ่ม...</span>
              </div>
            ) : allLoaded ? (
              <p className="text-xs text-(--text-muted) opacity-50">
                — แสดงทั้งหมด {transactions.length} รายการแล้ว —
              </p>
            ) : (
              <p className="text-xs text-(--text-muted) opacity-40">เลื่อนลงเพื่อโหลดเพิ่ม</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
