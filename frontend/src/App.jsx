import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import OfflineBanner from "./components/common/OfflineBanner";
import AppLayout from "./components/layout/AppLayout";
import { GuestRoute, ProtectedRoute } from "./hooks/ProtectedRoute";
import { AuthProvider } from "./hooks/useAuth";
import Budgets from "./pages/Budgets";
import Dashboard from "./pages/Dashboard";
import Insights from "./pages/Insights";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Transactions from "./pages/Transactions";

function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
        404
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">
        Page not found
      </h1>
      <p className="mt-1.5 text-sm text-slate-600">
        The page you are looking for does not exist.
      </p>
      <Link
        to="/dashboard"
        className="mt-6 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
      >
        Go to Dashboard
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <OfflineBanner />
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* Public routes: redirect authenticated users to /dashboard */}
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>

          {/* Protected routes inside shared AppLayout */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/budgets" element={<Budgets />} />
              <Route path="/insights" element={<Insights />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
