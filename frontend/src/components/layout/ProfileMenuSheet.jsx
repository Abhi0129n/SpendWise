import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, LogOut, Settings, X } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import ConfirmDialog from "../common/ConfirmDialog";

export default function ProfileMenuSheet({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  if (!isOpen && !logoutConfirmOpen) return null;

  const initials = (user?.full_name || user?.email || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  const handleOpenSettings = () => {
    onClose();
    navigate("/settings");
  };

  const handleConfirmLogout = () => {
    setLogoutConfirmOpen(false);
    onClose();
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <>
      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-sheet-title"
        >
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

          <div className="relative z-10 w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-sw-fade-up flex flex-col">
            {/* User Profile Header */}
            <div className="sw-gradient-header flex items-center justify-between gap-3 px-5 py-4 text-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#10B981] text-sm font-extrabold text-white shadow-xs">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h3
                    id="profile-sheet-title"
                    className="truncate text-base font-bold"
                  >
                    {user?.full_name || "SpendWise User"}
                  </h3>
                  <p className="truncate text-xs text-white/80">
                    {user?.email || ""}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile menu"
                className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Two Clean Options: Settings & Logout */}
            <div className="p-3 sm:p-4 space-y-1.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={handleOpenSettings}
                className="flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left hover:bg-[#F5F7FA] dark:hover:bg-slate-800/70 active:scale-[0.99] transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/12 text-[#10B981]">
                    <Settings className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#16253B] dark:text-white">
                      Settings
                    </p>
                    <p className="truncate text-xs text-[#64748B] dark:text-slate-400">
                      App preferences &amp; account details
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#64748B]" />
              </button>

              <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setLogoutConfirmOpen(true)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left text-[#E53935] hover:bg-[#E53935]/8 active:scale-[0.99] transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E53935]/12 text-[#E53935]">
                      <LogOut className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold">Logout</p>
                      <p className="text-xs text-[#E53935]/80">
                        Sign out of your SpendWise session
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#E53935]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={logoutConfirmOpen}
        title="Confirm Logout"
        message="Are you sure you want to log out of SpendWise? You will need to sign in again to access your dashboard."
        confirmLabel="Logout"
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </>
  );
}
