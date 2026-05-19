export interface User {
  id: string;
  username: string;
  password: string;        // Encrypted (base64) - shown decrypted in Admin
  name: string;
  createdAt: string;
}

export interface Transaction {
  id: string;
  userId: string;
  userName?: string;
  type: "income" | "expense";
  amount: number;
  note: string;
  date: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  type: "success" | "error" | "warning" | "info";
  message: string;
}
