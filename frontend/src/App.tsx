import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import LoginPage from "./pages/owner/LoginPage";
import DashboardPage from "./pages/owner/DashboardPage";
import StorefrontPage from "./pages/storefront/StorefrontPage";

function ProtectedRoute({ children }: { children: ReactNode }) {
  const token = localStorage.getItem("owner_token");
  return token ? children : <Navigate to="/owner/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/owner/login" replace />} />
        <Route path="/owner/login" element={<LoginPage />} />
        <Route
          path="/owner/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route path="/toko/:slug" element={<StorefrontPage />} />
      </Routes>
    </BrowserRouter>
  );
}
