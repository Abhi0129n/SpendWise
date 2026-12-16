import { Plus } from "lucide-react";

export default function FloatingAddButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Add new transaction"
      className="fixed bottom-[calc(4.65rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 lg:bottom-8 lg:right-8 lg:left-auto lg:translate-x-0 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#10B981] text-white ring-4 ring-[#F5F7FA] dark:ring-[#0B1120] shadow-[0_10px_25px_-4px_rgba(16,185,129,0.55)] hover:bg-[#059669] hover:scale-105 active:scale-90 transition-all duration-200 focus:outline-none focus:ring-[#10B981]/40"
    >
      <Plus className="h-7 w-7" strokeWidth={2.6} />
    </button>
  );
}
