/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, type ReactNode } from "react";
import type { User } from "../types";
import { api } from "../api";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<string | null>;
  register: (username: string, password: string, name: string) => Promise<string | null>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("balance_user");
    if (saved) {
      try { return JSON.parse(saved); } catch { return null; }
    }
    return null;
  });
  const [loading] = useState(false);

  const login = async (username: string, password: string): Promise<string | null> => {
    const u = await api.login(username, password);
    if (!u) return "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง";
    setUser(u);
    localStorage.setItem("balance_user", JSON.stringify(u));
    return null;
  };

  const register = async (username: string, password: string, name: string): Promise<string | null> => {
    const result = await api.register(username, password, name);
    if (!result.success) return result.error || "เกิดข้อผิดพลาด";
    setUser(result.user!);
    localStorage.setItem("balance_user", JSON.stringify(result.user));
    return null;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("balance_user");
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
