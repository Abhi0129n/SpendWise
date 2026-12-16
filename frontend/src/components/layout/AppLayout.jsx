import { useState } from "react";
import { Outlet } from "react-router-dom";
import FloatingAddButton from "../common/FloatingAddButton";
import QuickAddTransactionModal from "../transactions/QuickAddTransactionModal";
import BottomNav from "./BottomNav";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0B1120] text-[#202633] dark:text-slate-100 transition-colors">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Navbar onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="flex-1 px-3.5 pt-4 pb-28 sm:px-6 sm:pt-6 lg:px-8 lg:pb-10">
          <div className="mx-auto max-w-6xl animate-sw-fade-up">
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
