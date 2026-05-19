import { useState } from "react";
import "./App.css";
import { useAuth } from "./contexts/AuthContext";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import AdminPage from "./pages/AdminPage";

export default function App() {
  const { user, loading } = useAuth();
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(() => {
    return sessionStorage.getItem("admin_logged_in") === "true";
  });

  const handleAdminLogin = () => {
    setIsAdminLoggedIn(true);
    sessionStorage.setItem("admin_logged_in", "true");
  };

  const handleAdminLogout = () => {
    setIsAdminLoggedIn(false);
    sessionStorage.removeItem("admin_logged_in");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center animate-fade-in">
          <div className="text-6xl mb-4">💸</div>
          <p className="text-(--text-muted) text-lg">Balance</p>
        </div>
      </div>
    );
  }

  if (isAdminLoggedIn) {
    return <AdminPage onLogout={handleAdminLogout} />;
  }

  return user ? <DashboardPage /> : <LoginPage onAdminLogin={handleAdminLogin} />;
}