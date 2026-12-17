import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import BrandLogo from "../components/common/BrandLogo";
import ErrorMessage from "../components/common/ErrorMessage";
import { useAuth } from "../hooks/useAuth";
import { extractApiError } from "../services/api";
import { isRequired, isValidEmail } from "../utils/validators";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    setApiError("");
  };

  const validate = () => {
    const errors = {};
    if (!isRequired(formData.email)) {
      errors.email = "Email address is required.";
    } else if (!isValidEmail(formData.email)) {
      errors.email = "Please enter a valid email address.";
    }

    if (!isRequired(formData.password)) {
      errors.password = "Password is required.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError("");

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await login({
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      });
      const from = location.state?.from;
      const redirectTo = from
        ? `${from.pathname || "/dashboard"}${from.search || ""}`
        : "/dashboard";
      navigate(redirectTo, { replace: true });
    } catch (error) {
      if (error.response?.status === 401) {
        setApiError(
          error.response?.data?.detail || "Invalid email or password. Please try again."
        );
      } else {
        setApiError(extractApiError(error, "Unable to sign in. Please try again."));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] dark:bg-[#0B1120] px-4 py-10">
      <div className="w-full max-w-md animate-sw-fade-up">
        <div className="sw-gradient-header rounded-t-3xl p-6 text-center text-white shadow-md">
          <div className="mx-auto mb-3 flex justify-center">
            <BrandLogo size="xl" className="ring-2 ring-white/20" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Welcome to SpendWise
          </h1>
          <p className="mt-1 text-sm text-white/85">
            Sign in to manage your money smarter
          </p>
        </div>

        <div className="rounded-b-3xl border border-t-0 border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 sm:p-8 shadow-sm">
          <ErrorMessage message={apiError} className="mb-5" />

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 py-2.5 pl-10 pr-3.5 text-sm text-[#16253B] dark:text-white placeholder:text-[#64748B] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
                    fieldErrors.email
                      ? "border-[#E53935] focus:ring-[#E53935]/20"
                      : "border-slate-200 dark:border-slate-700 focus:border-[#10B981] focus:ring-[#10B981]/20"
                  }`}
                />
              </div>
              {fieldErrors.email ? (
                <p className="mt-1.5 text-xs text-[#E53935]">{fieldErrors.email}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 py-2.5 pl-10 pr-10 text-sm text-[#16253B] dark:text-white placeholder:text-[#64748B] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
                    fieldErrors.password
                      ? "border-[#E53935] focus:ring-[#E53935]/20"
                      : "border-slate-200 dark:border-slate-700 focus:border-[#10B981] focus:ring-[#10B981]/20"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#16253B] dark:hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password ? (
                <p className="mt-1.5 text-xs text-[#E53935]">
                  {fieldErrors.password}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-4 py-3 text-sm font-bold text-white shadow-md shadow-[#10B981]/25 hover:bg-[#059669] active:scale-[0.99] disabled:opacity-60 transition-all"
            >
              {isSubmitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Signing in...
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#64748B]">
            Don&apos;t have an account?{" "}
            <Link
              to="/register"
              className="font-bold text-[#10B981] hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
