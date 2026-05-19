import { useState, useRef } from "react";
import { api } from "../api";
import { useAuth } from "../contexts/AuthContext";
import { useNotification } from "../contexts/NotificationContext";

interface Props {
  open: boolean;
  onClose: () => void;
  onAdded: () => void;
}

export default function TransactionForm({ open, onClose, onAdded }: Props) {
  const { user } = useAuth();
  const { addNotification } = useNotification();
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [loading, setLoading] = useState(false);
  const dateInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setAmount("");
    setNote("");
    setDate(new Date().toISOString().split("T")[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !amount || !note || !date) {
      addNotification("error", "กรุณากรอกข้อมูลให้ครบถ้วน");
      return;
    }

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      addNotification("error", "กรุณาระบุจำนวนเงินที่ถูกต้อง");
      return;
    }

    setLoading(true);
    try {
      await api.addTransaction({
        userId: user.id,
        userName: user.name || user.username,
        type,
        amount: numAmount,
        note,
        date,
        createdAt: new Date().toISOString(),
      });

      addNotification("success", `บันทึก${type === "income" ? "รายรับ" : "รายจ่าย"} ฿${numAmount.toLocaleString("th-TH")} สำเร็จ`);
      resetForm();
      onAdded();
      onClose();
    } catch {
      addNotification("error", "เกิดข้อผิดพลาดในการบันทึก");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative glass-card w-full max-w-md p-7 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-(--text-heading)">เพิ่มรายการใหม่</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-(--input-bg) border border-(--input-border) hover:bg-white/10 flex items-center justify-center text-(--text-muted) transition-colors">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Type Toggle */}
          <div className="flex gap-3">
            <button type="button" onClick={() => setType("income")}
              className={`flex-1 py-3 rounded-xl font-semibold text-sm transition-all ${type === "income" ? "bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40" : "bg-(--input-bg) border border-(--input-border) text-(--text-muted) hover:bg-white/5"
                }`}>
              📈 รายรับ
            </button>
            <button type="button" onClick={() => setType("expense")}
              className={`flex-1 py-3 rounded-xl font-semibold text-sm transition-all ${type === "expense" ? "bg-rose-500/20 text-rose-400 ring-1 ring-rose-500/40" : "bg-(--input-bg) border border-(--input-border) text-(--text-muted) hover:bg-white/5"
                }`}>
              📉 รายจ่าย
            </button>
          </div>

          {/* Date */}
          <div 
            className="cursor-pointer group" 
            onClick={() => dateInputRef.current?.showPicker()}
          >
            <label className="block text-sm text-(--text-muted) mb-2 font-medium group-hover:text-(--text-main) transition-colors">
              วันที่
            </label>
            <input 
              ref={dateInputRef}
              type="date" 
              value={date} 
              onChange={(e) => setDate(e.target.value)} 
              className="input-field cursor-pointer group-hover:border-(--text-muted) transition-colors" 
              required 
            />
          </div>


          {/* Note (Now labeled as Details) */}
          <div>
            <label className="block text-sm text-(--text-muted) mb-2 font-medium">รายละเอียด</label>
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="ระบุรายละเอียดรายการ..." className="input-field" required />
          </div>

          {/* Amount */}
          <div>
            <label className="block text-sm text-(--text-muted) mb-2 font-medium">จำนวนเงิน (บาท)</label>
            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00" step="0.01" min="0" className="input-field text-lg font-semibold" required />
          </div>

          {/* Submit */}
          <button type="submit" disabled={loading}
            className={`w-full py-3.5 rounded-xl font-semibold text-white transition-all ${type === "income" ? "btn-income" : "btn-expense"
              } ${loading ? "opacity-50 cursor-not-allowed" : ""}`}>
            {loading ? "กำลังบันทึก..." : "💾 บันทึกรายการ"}
          </button>
        </form>
      </div>
    </div>
  );
}
