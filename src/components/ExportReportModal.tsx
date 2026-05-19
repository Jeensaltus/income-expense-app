import { useState } from "react";
import { generateMonthlyReport, generateRangeReport } from "../utils/exportReport";
import type { Transaction } from "../types";

interface Props {
  open: boolean;
  onClose: () => void;
  transactions: Transaction[];
}

const monthNames = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
];

export default function ExportReportModal({ open, onClose, transactions }: Props) {
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  
  // State for Range Report (Form 2)
  const [rangeStartMonth, setRangeStartMonth] = useState<number>(new Date().getMonth());
  const [rangeStartYear, setRangeStartYear] = useState<number>(new Date().getFullYear());
  const [rangeEndMonth, setRangeEndMonth] = useState<number>(new Date().getMonth());
  const [rangeEndYear, setRangeEndYear] = useState<number>(new Date().getFullYear());

  if (!open) return null;

  const handleExportMonthly = async () => {
    const targetDate = new Date(selectedYear, selectedMonth, 1);
    await generateMonthlyReport({ transactions, targetDate });
  };

  const calculatedRange = (rangeEndYear - rangeStartYear) * 12 + rangeEndMonth - rangeStartMonth + 1;

  const handleExportRange = async () => {
    if (calculatedRange <= 0 || calculatedRange > 12) return;
    const targetDate = new Date(rangeEndYear, rangeEndMonth, 1);
    await generateRangeReport({ transactions, targetDate, rangeMonths: calculatedRange });
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 8 }, (_, i) => (currentYear + 2) - i);

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div 
        className="glass-card w-full max-w-md p-6 animate-slide-up shadow-2xl shadow-violet-500/10 border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-(--text-heading) flex items-center gap-2">
            <span className="text-2xl">📊</span> ส่งออกรายงาน Excel
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-(--input-bg) border border-(--input-border) hover:bg-white/10 flex items-center justify-center text-(--text-muted) transition-colors">
            ✕
          </button>
        </div>

        <div className="space-y-6">
          {/* Section 1 */}
          <div className="bg-(--input-bg) p-5 rounded-2xl border border-(--input-border)">
            <h3 className="text-base font-semibold text-emerald-400 mb-3 flex items-center gap-2">
              <span>📄</span> แบบที่ 1: รายละเอียดประจำเดือน
            </h3>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-xs text-(--text-muted) mb-1">เดือน</label>
                <select 
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="input-field py-2 text-sm"
                >
                  {monthNames.map((m, i) => (
                    <option key={i} value={i}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-(--text-muted) mb-1">ปี</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="input-field py-2 text-sm"
                >
                  {years.map(y => (
                    <option key={y} value={y}>{y + 543}</option>
                  ))}
                </select>
              </div>
            </div>
            <button onClick={handleExportMonthly} className="w-full btn-primary py-2.5 text-sm bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/20 text-white border-0 flex items-center justify-center gap-2">
              <span>📥</span> ดาวน์โหลดรายละเอียดประจำเดือน
            </button>
          </div>

          {/* Section 2 */}
          <div className="bg-(--input-bg) p-5 rounded-2xl border border-(--input-border)">
             <h3 className="text-base font-semibold text-indigo-400 mb-3 flex items-center gap-2">
              <span>📑</span> แบบที่ 2: สรุปยอดตามช่วงเดือน
            </h3>
            <div className="space-y-3 mb-4">
              <div>
                <label className="block text-xs text-(--text-muted) mb-1">ตั้งแต่</label>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <select 
                      value={rangeStartMonth}
                      onChange={(e) => setRangeStartMonth(Number(e.target.value))}
                      className="input-field py-2 text-sm"
                    >
                      {monthNames.map((m, i) => <option key={i} value={i}>{m}</option>)}
                    </select>
                  </div>
                  <div className="w-32">
                    <select
                      value={rangeStartYear}
                      onChange={(e) => setRangeStartYear(Number(e.target.value))}
                      className="input-field py-2 text-sm"
                    >
                      {years.map(y => <option key={y} value={y}>{y + 543}</option>)}
                    </select>
                  </div>
                </div>
              </div>
              
              <div>
                <label className="block text-xs text-(--text-muted) mb-1">ถึง</label>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <select 
                      value={rangeEndMonth}
                      onChange={(e) => setRangeEndMonth(Number(e.target.value))}
                      className="input-field py-2 text-sm"
                    >
                      {monthNames.map((m, i) => <option key={i} value={i}>{m}</option>)}
                    </select>
                  </div>
                  <div className="w-32">
                    <select
                      value={rangeEndYear}
                      onChange={(e) => setRangeEndYear(Number(e.target.value))}
                      className="input-field py-2 text-sm"
                    >
                      {years.map(y => <option key={y} value={y}>{y + 543}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {calculatedRange <= 0 && <p className="text-xs text-rose-400 mb-3">กรุณาเลือกช่วงเวลาให้ถูกต้อง (เริ่มต้นต้องมาก่อนสิ้นสุด)</p>}
            {calculatedRange > 12 && <p className="text-xs text-rose-400 mb-3">สามารถเลือกช่วงเวลาได้สูงสุด 12 เดือน (เลือก {calculatedRange} เดือน)</p>}

            <button 
              onClick={handleExportRange} 
              disabled={calculatedRange <= 0 || calculatedRange > 12}
              className="w-full btn-primary py-2.5 text-sm bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/20 text-white border-0 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>📥</span> ดาวน์โหลดสรุปยอด {calculatedRange > 0 && calculatedRange <= 12 ? `(${calculatedRange} เดือน)` : ''}
            </button>
          </div>
        </div>


      </div>
    </div>
  );
}

