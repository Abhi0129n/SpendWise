import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { SWIPE_ROUTES, useSwipeNavigation } from "../../hooks/useSwipeNavigation";
import FloatingAddButton from "../common/FloatingAddButton";
import QuickAddTransactionModal from "../transactions/QuickAddTransactionModal";
import BottomNav from "./BottomNav";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

export default function AppLayout() {
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const location = useLocation();
  const { currentIndex, totalPages, animationClass, swipeHandlers } =
    useSwipeNavigation({ disabled: quickAddOpen });

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0B1120] text-[#16253B] dark:text-slate-100 transition-colors">
      <Sidebar />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Navbar />
        <main
          {...swipeHandlers}
          className="flex-1 px-3.5 pt-4 pb-40 sm:px-6 sm:pt-6 lg:px-8 lg:pb-12 touch-pan-y"
        >
          {/* Subtle mobile swipe page indicator */}
          {currentIndex !== -1 ? (
            <div
              className="mb-3 flex items-center justify-center gap-1.5 lg:hidden"
              aria-hidden="true"
            >
              {Array.from({ length: totalPages }).map((_, idx) => (
                <span
                  key={SWIPE_ROUTES[idx]}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    idx === currentIndex
                      ? "w-5 bg-[#10B981]"
                      : "w-1.5 bg-slate-300 dark:bg-slate-700"
                  }`}
                />
              ))}
            </div>
          ) : null}

          <div key={location.pathname} className={`mx-auto max-w-6xl ${animationClass}`}>
            <Outlet />
          </div>
        </main>
      </div>

      <FloatingAddButton onClick={() => setQuickAddOpen(true)} />
      <BottomNav />

      <QuickAddTransactionModal
        isOpen={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
      />
    </div>
  );
}
