import { useState, useEffect, useCallback } from "react";
import { api } from "../api";
import type { User } from "../types";
import { useNotification } from "../contexts/NotificationContext";
import { useAuth } from "../contexts/AuthContext";
import ThemeToggle from "../components/ThemeToggle";
import ConfirmDialog from "../components/ConfirmDialog";
import { decrypt } from "../utils/crypto";

interface AdminPageProps {
  onLogout: () => void;
}

export default function AdminPage({ onLogout }: AdminPageProps) {
  const { user: currentUser, logout } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const { addNotification } = useNotification();
  
  // Create user form state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete user state
  const [deleteTarget, setDeleteTarget] = useState<{id: string, name: string} | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      const data = await api.getUsers();
      // Reverse data so the most recently created users appear at the top
      setUsers([...data].reverse());
    } catch {
      addNotification("error", "ไม่สามารถดึงข้อมูลผู้ใช้งานได้");
    } finally {
      setLoading(false);
    }
  }, [addNotification]);

  useEffect(() => {
    const load = async () => {
      await fetchUsers();
    };
    load();
  }, [fetchUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!username.trim() || !password.trim() || !name.trim()) {
      setFormError("กรุณากรอกข้อมูลให้ครบถ้วน");
      return;
    }
    setIsSubmitting(true);
    try {
      const result = await api.register(username.trim(), password, name.trim());
      if (result.success) {
        addNotification("success", "สร้างบัญชีผู้ใช้ใหม่สำเร็จ");
        setUsername("");
        setPassword("");
        setName("");
        setFormError(null);
        fetchUsers();
      } else {
        setFormError(result.error || "เกิดข้อผิดพลาดในการสร้างบัญชี");
      }
    } catch {
      setFormError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDeleteUser = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteUser(deleteTarget.id);
      if (currentUser?.id === deleteTarget.id) {
        logout();
      }
      addNotification("success", "ลบบัญชีผู้ใช้สำเร็จ");
      fetchUsers();
    } catch {
      addNotification("error", "เกิดข้อผิดพลาดในการลบผู้ใช้งาน");
    } finally {
      setDeleteTarget(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center animate-pulse">กำลังโหลดข้อมูล...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-(--header-bg) border-b border-(--card-border)">
        <div className="max-w-6xl mx-auto px-5 py-4 flex items-center justify-between">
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
              <p className="text-xs text-(--text-muted)">admin</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <button onClick={() => setShowLogoutConfirm(true)} className="btn-ghost text-sm py-2 px-4 text-rose-500 border-rose-500/20 hover:bg-rose-500/10 hover:border-rose-500/50">
              ออกจากระบบ
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-5 py-8 space-y-6 md:space-y-8 animate-fade-in">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-(--text-heading)">Admin Dashboard</h1>
          <p className="text-(--text-muted) mt-1 text-sm md:text-base">จัดการบัญชีผู้ใช้งานในระบบ</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
          {/* Create User Form */}
          <div className="lg:col-span-4 xl:col-span-4">
            <div className="glass-card p-5 md:p-6 lg:sticky lg:top-8">
              <h2 className="text-lg md:text-xl font-bold text-(--text-heading) mb-4">สร้างบัญชีผู้ใช้</h2>
              <form onSubmit={handleCreateUser} className="space-y-4">
                <div>
                  <label className="block text-sm text-(--text-muted) mb-1 font-medium">ชื่อ-นามสกุล</label>
                  <input type="text" value={name} onChange={(e) => { setName(e.target.value); setFormError(null); }}
                    placeholder="ชื่อผู้ใช้" className="input-field" />
                </div>
                <div>
                  <label className="block text-sm text-(--text-muted) mb-1 font-medium">ชื่อผู้ใช้ (Username)</label>
                  <input type="text" value={username} onChange={(e) => { setUsername(e.target.value); setFormError(null); }}
                    placeholder="username" className="input-field" />
                </div>
                <div>
                  <label className="block text-sm text-(--text-muted) mb-1 font-medium">รหัสผ่าน (Password)</label>
                  <input type="text" value={password} onChange={(e) => { setPassword(e.target.value); setFormError(null); }}
                    placeholder="password" className="input-field" />
                </div>
                <button type="submit" disabled={isSubmitting} className="btn-primary w-full mt-2">
                  {isSubmitting ? "กำลังสร้าง..." : "สร้างบัญชีใหม่"}
                </button>
                {formError && (
                  <p className="text-rose-500 text-sm mt-2 text-center animate-fade-in font-medium">
                    ⚠️ {formError}
                  </p>
                )}
              </form>
            </div>
          </div>

          {/* User List Table */}
          <div className="lg:col-span-8 xl:col-span-8">
            <div className="glass-card p-5 md:p-6 overflow-hidden">
              <h2 className="text-lg md:text-xl font-bold text-(--text-heading) mb-4">รายชื่อผู้ใช้งานทั้งหมด ({users.length})</h2>
              {/* Mobile View: Cards */}
              <div className="block md:hidden space-y-4">
                {users.map((user) => (
                  <div key={user.id} className="p-4 rounded-xl border border-(--card-border) bg-white/5 space-y-3 relative animate-fade-in">
                    <div className="flex justify-between items-start gap-4">
                      <div className="space-y-1.5">
                        <div className="text-sm">
                          <span className="text-xs text-(--text-muted) mr-2">ชื่อ-นามสกุล:</span>
                          <span className="font-medium text-(--text-heading)">{user.name}</span>
                        </div>
                        <div className="text-xs">
                          <span className="text-xs text-(--text-muted) mr-2">Username:</span>
                          <span className="font-normal text-(--text-muted)">{user.username}</span>
                        </div>
                      </div>
                      <button 
                        onClick={() => setDeleteTarget({ id: user.id, name: user.name })}
                        className="w-8 h-8 rounded-lg bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white flex items-center justify-center transition-all shrink-0"
                        title="ลบบัญชี"
                      >
                        <span className="text-sm">✕</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                      <span className="text-xs text-(--text-muted)">รหัสผ่าน:</span>
                      <span className="font-mono text-xs text-violet-500 bg-violet-500/10 px-2 py-0.5 rounded">
                        {decrypt(user.password)}
                      </span>
                    </div>
                  </div>
                ))}
                {users.length === 0 && (
                  <div className="py-8 text-center text-(--text-muted) text-sm">ไม่มีข้อมูลผู้ใช้งาน</div>
                )}
              </div>

              {/* Desktop View: Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-(--border-color) text-left text-sm text-(--text-muted)">
                      <th className="pb-3 font-medium">ชื่อ-นามสกุล</th>
                      <th className="pb-3 font-medium">Username</th>
                      <th className="pb-3 font-medium">Password</th>
                      <th className="pb-3 font-medium text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-(--border-color)">
                    {users.map((user) => (
                      <tr key={user.id} className="text-sm">
                        <td className="py-4 text-(--text-heading) font-medium">{user.name}</td>
                        <td className="py-4 text-(--text-muted)">{user.username}</td>
                        <td className="py-4">
                          <span className="font-mono text-violet-500 bg-violet-500/10 px-2.5 py-1 rounded inline-block">
                            {decrypt(user.password)}
                          </span>
                        </td>
                        <td className="py-4 text-right">
                          <button 
                            onClick={() => setDeleteTarget({ id: user.id, name: user.name })}
                            className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white inline-flex items-center justify-center transition-all shrink-0 ml-1 sm:ml-2"
                            title="ลบบัญชี"
                          >
                            <span className="text-sm sm:text-lg">✕</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                    {users.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-(--text-muted)">ไม่มีข้อมูลผู้ใช้งาน</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </main>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteUser}
        title="ยืนยันการลบ"
        message={`คุณต้องการลบบัญชี ${deleteTarget?.name} ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้`}
        confirmText="ลบบัญชี"
      />

      <ConfirmDialog
        open={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={onLogout}
        title="ยืนยันการออกจากระบบ"
        message="คุณแน่ใจหรือไม่ว่าต้องการออกจากระบบแอดมิน?"
        confirmText="ยืนยันออกจากระบบ"
      />
    </div>
  );
}
