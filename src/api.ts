import type { User, Transaction } from "./types";
import { encrypt } from "./utils/crypto";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

export const api = {
  async login(username: string, password: string): Promise<User | null> {
    const res = await fetch(`${API_URL}/users`);
    const users: User[] = await res.json();
    const encryptedInput = encrypt(password);
    return users.find((u) => u.username.toLowerCase() === username.toLowerCase() && u.password === encryptedInput) || null;
  },

  async register(username: string, password: string, name: string): Promise<{ success: boolean; user?: User; error?: string }> {
    const checkRes = await fetch(`${API_URL}/users`);
    const allUsers: User[] = await checkRes.json();
    const isDuplicate = allUsers.some((u) => u.username.toLowerCase() === username.toLowerCase());
    if (isDuplicate) return { success: false, error: "ชื่อผู้ใช้นี้ถูกใช้แล้ว" };

    const res = await fetch(`${API_URL}/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password: encrypt(password), name, createdAt: new Date().toISOString() }),
    });
    if (!res.ok) return { success: false, error: "เกิดข้อผิดพลาด" };
    return { success: true, user: await res.json() };
  },

  async getTransactions(): Promise<Transaction[]> {
    const res = await fetch(`${API_URL}/transactions`);
    const data: Transaction[] = await res.json();
    
    return data.sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      if (dateA !== dateB) return dateB - dateA;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  },

  async replaceTransactions(transactions: Transaction[]): Promise<Transaction[]> {
    const isLocalJsonServer = /^https?:\/\/(?:localhost|127\.0\.0\.1):3000\b/.test(API_URL);

    if (isLocalJsonServer && import.meta.env.DEV) {
      const res = await fetch("/local-api/transactions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transactions }),
      });

      if (!res.ok) {
        throw new Error("Failed to import transactions.");
      }

      return res.json();
    }

    const res = await fetch(`${API_URL}/transactions`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactions }),
    });

    if (!res.ok) {
      throw new Error("Failed to import transactions.");
    }

    return res.json();
  },

  async addTransaction(tx: Omit<Transaction, "id">): Promise<Transaction> {
    const res = await fetch(`${API_URL}/transactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tx),
    });
    return res.json();
  },

  async deleteTransaction(id: string): Promise<void> {
    await fetch(`${API_URL}/transactions/${id}`, { method: "DELETE" });
  },

  async verifyAdminPassword(password: string): Promise<boolean> {
    const res = await fetch(`${API_URL}/admin`);
    if (!res.ok) return false;
    const adminData = await res.json();
    return adminData.password === encrypt(password);
  },

  async getUsers(): Promise<User[]> {
    const res = await fetch(`${API_URL}/users`);
    return res.json();
  },

  async deleteUser(id: string): Promise<void> {
    await fetch(`${API_URL}/users/${id}`, { method: "DELETE" });
  },
};
