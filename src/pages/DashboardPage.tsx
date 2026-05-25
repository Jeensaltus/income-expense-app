import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useNotification } from "../contexts/NotificationContext";
import { api } from "../api";
import type { Transaction } from "../types";
import SummaryCards from "../components/SummaryCards";
import TransactionList from "../components/TransactionList";
import TransactionForm from "../components/TransactionForm";
import ThemeToggle from "../components/ThemeToggle";
import ConfirmDialog from "../components/ConfirmDialog";
import ExportReportModal from "../components/ExportReportModal";

function isTransaction(value: unknown): value is Transaction {
  if (!value || typeof value !== "object") return false;

  const tx = value as Partial<Transaction>;
  return (
    typeof tx.id === "string" &&
    typeof tx.userId === "string" &&
    (tx.type === "income" || tx.type === "expense") &&
    typeof tx.amount === "number" &&
    Number.isFinite(tx.amount) &&
    typeof tx.note === "string" &&
    typeof tx.date === "string" &&
    typeof tx.createdAt === "string"
  );
}

function readImportedTransactions(value: unknown): Transaction[] | null {
  const transactions =
    value && typeof value === "object" && "transactions" in value
      ? (value as { transactions?: unknown }).transactions
      : value;

  if (!Array.isArray(transactions) || !transactions.every(isTransaction)) {
    return null;
  }

  return transactions;
}

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const { addNotification } = useNotification();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "income" | "expense">("all");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [usersMap, setUsersMap] = useState<Record<string, string>>({});
  const [pendingImport, setPendingImport] = useState<Transaction[] | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  const fetchTransactions = useCallback(async () => {
    if (!user) return;
    try {
      const [txData, usersData] = await Promise.all([
        api.getTransactions(),
        api.getUsers()
      ]);
      const map: Record<string, string> = {};
      usersData.forEach(u => { map[u.id] = u.name || u.username; });
      if (!usersData.some((u) => u.id === user.id)) {
        logout();
        addNotification("warning", "บัญชีนี้ถูกลบออกจากระบบแล้ว กรุณาเข้าสู่ระบบใหม่");
        return;
      }
      setUsersMap(map);
      setTransactions(txData);
    } catch {
      addNotification("error", "ไม่สามารถโหลดข้อมูลได้");
    } finally {
      setLoading(false);
    }
  }, [user, logout, addNotification]);

  const validateCurrentUser = useCallback(async () => {
    if (!user) return;
    try {
      const usersData = await api.getUsers();
      if (!usersData.some((u) => u.id === user.id)) {
        logout();
        addNotification("warning", "บัญชีนี้ถูกลบออกจากระบบแล้ว กรุณาเข้าสู่ระบบใหม่");
      }
    } catch {
      // Keep the current session if validation cannot reach the API.
    }
  }, [user, logout, addNotification]);

  useEffect(() => {
    const load = async () => {
      await fetchTransactions();
    };
    load();
  }, [fetchTransactions]);

  useEffect(() => {
    const intervalId = window.setInterval(validateCurrentUser, 5000);
    return () => window.clearInterval(intervalId);
  }, [validateCurrentUser]);

  const handleDelete = (id: string) => {
    setDeleteId(id);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await api.deleteTransaction(deleteId);
      setTransactions((prev) => prev.filter((t) => t.id !== deleteId));
      addNotification("success", "ลบรายการสำเร็จ");
    } catch {
      addNotification("error", "ไม่สามารถลบได้");
    } finally {
      setDeleteId(null);
    }
  };

  const handleDownloadTransactions = () => {
    const today = new Date().toISOString().split("T")[0];
    const payload = JSON.stringify({ transactions }, null, 2);
    const blob = new Blob([`${payload}\n`], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `transactions-backup-${today}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    addNotification("success", "ดาวน์โหลดรายการสำเร็จ");
  };

  const handleUploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".json")) {
      addNotification("error", "กรุณาเลือกไฟล์ .json");
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const importedTransactions = readImportedTransactions(parsed);

      if (!importedTransactions) {
        addNotification("error", "ไฟล์นี้ไม่ใช่รายการ transactions ที่ถูกต้อง");
        return;
      }

      setPendingImport(importedTransactions);
    } catch {
      addNotification("error", "อ่านไฟล์ JSON ไม่สำเร็จ");
    }
  };

  const confirmResetTransactions = async () => {
    setIsResetting(true);
    try {
      await api.replaceTransactions([]);
      setTransactions([]);
      addNotification("success", "ลบรายการทั้งหมดสำเร็จ");
    } catch {
      addNotification("error", "ไม่สามารถรีเซ็ตรายการได้");
    } finally {
      setIsResetting(false);
    }
  };

  const confirmImportTransactions = async () => {
    if (!pendingImport) return;

    setIsImporting(true);
    try {
      const importedTransactions = await api.replaceTransactions(pendingImport);
      setTransactions(importedTransactions);
      setPendingImport(null);
      addNotification("success", `นำเข้ารายการ ${importedTransactions.length.toLocaleString("th-TH")} รายการสำเร็จ`);
    } catch {
      addNotification("error", "นำเข้ารายการไม่สำเร็จ");
    } finally {
      setIsImporting(false);
    }
  };

  // Apply type filter
  const byType = filter === "all" ? transactions : transactions.filter((t) => t.type === filter);

  // Apply date range filter
  const filtered = byType.filter((t) => {
    if (dateFrom && t.date < dateFrom) return false;
    if (dateTo && t.date > dateTo) return false;
    return true;
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center animate-fade-in">
          <div className="text-5xl mb-4 animate-bounce">💸</div>
          <p className="text-(--text-muted)">กำลังโหลดข้อมูล...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Backdrop blur loading overlay during import */}
      {(isImporting || isResetting) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-md animate-fade-in">
          <div className="text-center bg-(--card-bg) border border-(--card-border) p-8 rounded-2xl shadow-2xl max-w-xs mx-4">
            <div className="text-5xl mb-4 animate-bounce">💸</div>
            <h3 className="text-lg font-bold text-(--text-heading) mb-1">
              {isResetting ? "กำลังรีเซ็ต..." : "กำลังนำเข้าข้อมูล..."}
            </h3>
            <p className="text-(--text-muted) text-sm">ระบบกำลังบันทึกข้อมูลและอัปเดตไปยัง GitHub</p>
          </div>
        </div>
      )}
      {/* Header */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-(--header-bg) border-b border-(--card-border)">
        <div className="max-w-5xl mx-auto px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-lg shadow-blue-500/10 border border-blue-100/50">
              <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24">
                <g fill="none" fillRule="evenodd" clipRule="evenodd">
                  <path fill="#0c6fff" d="M14.67 12.82a.39.39 0 0 0 0 .547a3.66 3.66 0 0 0 2.302.888c0 .239 0 .488.07.727a.389.389 0 0 0 .777 0v-.707q.395-.038.777-.14a2.063 2.063 0 0 0 1.565-2.581a1.5 1.5 0 0 0-1.056-1.107a3.5 3.5 0 0 0-1.107-.09V9.103c.344.026.681.11.997.25a.35.35 0 0 0 .458-.15a.34.34 0 0 0-.14-.459a4.3 4.3 0 0 0-1.354-.448V6.84a.35.35 0 0 0-.31-.379a.34.34 0 0 0-.368.309c-.1.478-.17.997-.26 1.465c-.255.006-.51.043-.757.11a1.664 1.664 0 0 0-1.335 1.993c.052.539.408 1 .917 1.186c.282.095.579.143.877.14v.448c0 .418.08.817.13 1.226a2.6 2.6 0 0 1-1.675-.509a.39.39 0 0 0-.508-.01m3.986-1.177c.15 0 .28.06.329.23c.24.727-.349 1.136-1.056 1.325l.06-1.096v-.478q.334-.036.667.02M16.105 10.1c-.14-.568.279-.837.787-.997c0 .16-.06.309-.08.469s0 .508-.05.757q-.169.015-.338 0c-.14 0-.28-.05-.32-.23"/>
                  <path fill="#020202" d="M22.702 6.57a59 59 0 0 0-.628-5.7q-.021-.092-.09-.16c-.068-.067 0 0 0-.06a.4.4 0 0 0-.548-.079c-.338.24-.876.748-1.405 1.136c-.528.389-.259.568-1.993-1.076a5 5 0 0 0-.488-.449a.65.65 0 0 0-.598-.08c-.31.125-.586.32-.807.569c-.4.408-.778.996-1.077 1.285A11 11 0 0 0 13.823.551a1.78 1.78 0 0 0-1.505-.538a1.83 1.83 0 0 0-.907.518q-.606.702-1.117 1.475c-.122.204-.29.378-.488.509c-.13-.15-.259-.36-.289-.39L7.454.353a.34.34 0 0 0-.468.01c-.128.128 0 .06 0 .08a.36.36 0 0 0-.2.309c0 2.302 0 4.604.07 6.906v4.554c0 .947 0 1.884-.13 2.84a.35.35 0 0 0 .28.39a.36.36 0 0 0 .388-.29c.4-1.905.626-3.843.678-5.79c0-1.156 0-2.322-.11-3.478c.02-1.465-.179-2.88-.328-4.385l1.255 1.276q.248.313.529.598a.57.57 0 0 0 .458.14c.334-.063.643-.223.887-.46q.544-.534.997-1.145c.259-.29.488-.588.777-.628c.08 0 .15.05.22.1q.232.16.428.368c.578.588 1.126 1.385 1.475 1.665a.78.78 0 0 0 .927-.11l.398-.459c.29-.318.648-.916.997-1.345q.061-.087.14-.16q.044.075.109.13c.17.14.787.917 1.246 1.296c.205.19.468.306.747.329a2.17 2.17 0 0 0 1.046-.489c.38-.299.758-.667 1.097-.996a66 66 0 0 1 .299 4.983c0 1.873 0 3.747-.13 5.66c-.06 1.445-.12 2.92-.299 4.366a15.3 15.3 0 0 1-.588 2.76a4.36 4.36 0 0 1-1.834 2.252a2.29 2.29 0 0 1-2.62.08a2.84 2.84 0 0 1-.888-1.106a7.3 7.3 0 0 1-.578-2.272a.4.4 0 0 0-.428-.35a.37.37 0 0 0-.23.12q.243-.252.509-.478a.389.389 0 1 0-.459-.618c-.388.26-.996.857-1.544 1.236l-.26.18a3 3 0 0 0-.428-.35a20 20 0 0 0-1.644-1.634a1.5 1.5 0 0 0-.937-.339a1.66 1.66 0 0 0-.857.449q-.616.654-1.106 1.405c-.24-.26-.519-.678-.818-.997a1.9 1.9 0 0 0-.757-.498a.65.65 0 0 0-.548.08a4 4 0 0 0-.439.408L3.657 18.4l-.18-.1l-1.853-1.345a.32.32 0 0 0-.409.06h-.05a.33.33 0 0 0-.08.19l.11 2.74a4.18 4.18 0 0 0 1.994 3.26a6.07 6.07 0 0 0 3.687.756c.548-.05 1.585-.07 2.8-.11c1.216-.039 2.92-.139 4.286-.228a39 39 0 0 0 4.764-.688a5.6 5.6 0 0 0 3.209-3.13c.335-.97.569-1.971.697-2.99q.267-2.234.28-4.484c.02-1.963-.07-3.857-.21-5.76M14.96 22.587H9.27c-1.067 0-1.994 0-2.482.06a5 5 0 0 1-2.99-.468a3.25 3.25 0 0 1-1.685-2.323l-.219-1.813l.07.06c.339.298.658.607.997.916c0 0 .289.31.398.409c.128.12.311.162.479.11c.22-.083.418-.216.578-.39c.398-.378.897-1.076 1.186-1.305l.996 1.136s.28.28.389.38a.76.76 0 0 0 .996 0c.2-.2.668-.888 1.146-1.446q.19-.237.42-.438a.3.3 0 0 0 .069-.08c.633.438 1.224.936 1.764 1.485q.268.276.568.518c.113.088.255.13.399.12c.37-.083.712-.258.996-.509c.3-.249.598-.548.887-.827a.36.36 0 0 0-.08.27c.048.877.237 1.742.558 2.56a3.8 3.8 0 0 0 1.127 1.495l.1.07c-.42-.01-.698.01-.977.01"/>
                  <path fill="#0c6fff" d="M11.85 5.166q-.52-.112-1.047-.17h-.459a2.4 2.4 0 0 0-.468 0a5.3 5.3 0 0 0-.997.419a.349.349 0 0 0 .1.667c.349 0 .658.11.997.14h.418l.429-.05l.996-.23a.38.38 0 0 0 .399-.378a.4.4 0 0 0-.369-.398m-.996 2.192a3.4 3.4 0 0 0-.558 0q-.67.162-1.316.399a.34.34 0 1 0 .05.677c.438.07.837.17 1.286.22q.264.015.528 0q.269.023.538 0c.438-.06.847-.15 1.276-.23a.389.389 0 1 0 0-.767c-.429-.09-.847-.18-1.286-.23a5 5 0 0 0-.518-.069"/>
                </g>
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-(--text-heading) leading-tight">Balance</h1>
              <p className="text-xs text-(--text-muted)">{user?.name || user?.username}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <button onClick={() => setShowLogoutConfirm(true)} className="btn-ghost text-sm py-2 px-4">
              ออกจากระบบ
            </button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-5xl mx-auto px-5 py-8 space-y-8 animate-fade-in">
        {/* Summary — always uses all transactions, unaffected by date filter */}
        <SummaryCards transactions={transactions} />

        {/* Actions bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleUploadFile}
            />
            <button
              onClick={() => importInputRef.current?.click()}
              disabled={isImporting}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 text-sm font-semibold py-2.5 px-4 rounded-xl border border-sky-400/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 shadow-lg shadow-sky-500/5 hover:shadow-sky-500/10 transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" x2="12" y1="3" y2="15" />
              </svg>
              <span>นำเข้า JSON</span>
            </button>
            <button
              onClick={handleDownloadTransactions}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 text-sm font-semibold py-2.5 px-4 rounded-xl border border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 shadow-lg shadow-amber-500/5 hover:shadow-amber-500/10 transition-all duration-200 cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" x2="12" y1="15" y2="3" />
              </svg>
              <span>ดาวน์โหลด JSON</span>
            </button>
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button onClick={() => setShowExportModal(true)}
              className="flex-1 sm:flex-none btn-ghost flex items-center justify-center gap-2 text-sm py-3 px-4 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/30 whitespace-nowrap">
              <span>📊</span> ส่งออกรายงาน
            </button>
            <button onClick={() => setShowForm(true)}
              className="flex-1 sm:flex-none btn-primary flex items-center justify-center gap-2 text-sm py-3 px-4 shadow-lg shadow-violet-500/20">
              <span className="text-lg">＋</span> เพิ่มรายการ
            </button>
          </div>
        </div>

        {/* Transactions */}
        <TransactionList
          transactions={filtered}
          onDelete={handleDelete}
          usersMap={usersMap}
          filter={filter}
          onFilterChange={setFilter}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={setDateFrom}
          onDateToChange={setDateTo}
          onResetClick={() => setShowResetConfirm(true)}
          resetDisabled={transactions.length === 0 || isResetting || isImporting}
          currentUserId={user?.id}
        />
      </main>

      {/* Form Modal */}
      <TransactionForm open={showForm} onClose={() => setShowForm(false)} onAdded={fetchTransactions} />

      {/* Confirm Delete Modal */}
      <ConfirmDialog
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={confirmDelete}
        title="ยืนยันการลบรายการ"
        message="คุณแน่ใจหรือไม่ว่าต้องการลบรายการนี้? การกระทำนี้ไม่สามารถย้อนกลับได้"
        confirmText="ยืนยันการลบ"
      />

      {/* Confirm Logout Modal */}
      <ConfirmDialog
        open={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={logout}
        title="ยืนยันการออกจากระบบ"
        message="คุณแน่ใจหรือไม่ว่าต้องการออกจากระบบ?"
        confirmText="ยืนยันออกจากระบบ"
      />

      <ConfirmDialog
        open={showResetConfirm}
        onClose={() => {
          if (!isResetting) setShowResetConfirm(false);
        }}
        onConfirm={confirmResetTransactions}
        title="ยืนยันการรีเซ็ต"
        message={`คุณแน่ใจหรือไม่ว่าต้องการลบรายการทั้งหมด ${transactions.length.toLocaleString("th-TH")} รายการ? การกระทำนี้ไม่สามารถย้อนกลับได้`}
        confirmText={isResetting ? "กำลังรีเซ็ต..." : "ยืนยันรีเซ็ต"}
      />

      <ConfirmDialog
        open={pendingImport !== null}
        onClose={() => {
          if (!isImporting) setPendingImport(null);
        }}
        onConfirm={confirmImportTransactions}
        title="ยืนยันการนำเข้ารายการ"
        message={`ไฟล์นี้มี ${pendingImport?.length.toLocaleString("th-TH") || 0} รายการ ระบบจะแทนที่รายการเดิมทั้งหมด และการกระทำนี้ไม่สามารถย้อนกลับได้`}
        confirmText={isImporting ? "กำลังนำเข้า..." : "แทนที่รายการ"}
      />

      {/* Export Report Modal */}
      <ExportReportModal
        open={showExportModal}
        onClose={() => setShowExportModal(false)}
        transactions={transactions}
      />
    </div>
  );
}
