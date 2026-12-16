import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useSwipeNavigation } from "../../hooks/useSwipeNavigation";
import FloatingAddButton from "../common/FloatingAddButton";
import QuickAddTransactionModal from "../transactions/QuickAddTransactionModal";
import BottomNav from "./BottomNav";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

export default function AppLayout() {
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const location = useLocation();
  const { animationClass, swipeHandlers } = useSwipeNavigation({
    disabled: quickAddOpen,
  });

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0B1120] text-[#16253B] dark:text-slate-100 transition-colors">
      <Sidebar />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Navbar />
        <main
          {...swipeHandlers}
          className="flex-1 overflow-x-hidden px-3.5 pt-4 pb-40 sm:px-6 sm:pt-6 lg:px-8 lg:pb-12 touch-pan-y"
        >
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
