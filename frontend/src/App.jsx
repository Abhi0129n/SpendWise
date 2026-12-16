import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import OfflineBanner from "./components/common/OfflineBanner";
import AppLayout from "./components/layout/AppLayout";
import { GuestRoute, ProtectedRoute } from "./hooks/ProtectedRoute";
import { AuthProvider } from "./hooks/useAuth";
import { ThemeProvider } from "./hooks/useTheme";
import Budgets from "./pages/Budgets";
import Categories from "./pages/Categories";
import Dashboard from "./pages/Dashboard";
import Insights from "./pages/Insights";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Settings from "./pages/Settings";
import Transactions from "./pages/Transactions";

function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F7FA] dark:bg-[#0B1120] px-4 text-center">
      <p className="text-sm font-bold uppercase tracking-wider text-[#10B981]">
        404
      </p>
      <h1 className="mt-2 text-2xl font-extrabold text-[#16253B] dark:text-white">
        Page not found
      </h1>
      <p className="mt-1.5 text-sm text-[#64748B]">
        The page you are looking for does not exist.
      </p>
      <Link
        to="/dashboard"
        className="mt-6 rounded-2xl bg-[#10B981] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#059669] transition-colors"
      >
        Go to Dashboard
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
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
                <Route path="/categories" element={<Categories />} />
                <Route path="/budgets" element={<Budgets />} />
                <Route path="/insights" element={<Insights />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
