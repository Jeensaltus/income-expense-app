/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import type { AppNotification } from "../types";

interface NotificationContextType {
  notifications: AppNotification[];
  addNotification: (type: AppNotification["type"], message: string) => void;
  removeNotification: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const addNotification = useCallback((type: AppNotification["type"], message: string) => {
    const id = Date.now().toString() + Math.random().toString(36).slice(2);
    setNotifications((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 4000);
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  return (
    <NotificationContext.Provider value={{ notifications, addNotification, removeNotification }}>
      {children}
      {/* Toast Container */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-3 max-w-sm">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`animate-slide-down glass-card px-5 py-4 rounded-xl shadow-2xl flex items-center gap-3 cursor-pointer transition-all hover:scale-[1.02] ${
              n.type === "success" ? "border-l-4 border-l-emerald-500" :
              n.type === "error" ? "border-l-4 border-l-rose-500" :
              n.type === "warning" ? "border-l-4 border-l-amber-500" :
              "border-l-4 border-l-violet-500"
            }`}
            onClick={() => removeNotification(n.id)}
          >
            <span className="text-xl shrink-0 flex items-center justify-center">
              {n.type === "success" ? "✅" : n.type === "error" ? "❌" : n.type === "warning" ? "⚠️" : "ℹ️"}
            </span>
            <p className="text-sm text-(--text-main) leading-relaxed m-0 flex-1">{n.message}</p>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotification must be used within NotificationProvider");
  return ctx;
}
