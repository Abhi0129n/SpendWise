import { Plus } from "lucide-react";

export default function FloatingAddButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Add new transaction"
      className="fixed bottom-20 right-4 sm:right-6 lg:bottom-8 lg:right-8 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#2864F0] text-white shadow-[0_10px_25px_-5px_rgba(40,100,240,0.6)] hover:bg-[#3978F6] hover:scale-105 active:scale-95 transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-[#2864F0]/35"
    >
      <Plus className="h-7 w-7" strokeWidth={2.5} />
    </button>
  );
}
