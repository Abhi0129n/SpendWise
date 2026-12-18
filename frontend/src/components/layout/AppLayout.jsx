import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { NotificationProvider } from "../../hooks/useNotifications";
import { useSwipeNavigation } from "../../hooks/useSwipeNavigation";
import FloatingAddButton from "../common/FloatingAddButton";
import NotificationToastContainer from "../common/NotificationToast";
import QuickAddTransactionModal from "../transactions/QuickAddTransactionModal";
import BottomNav from "./BottomNav";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

export default function AppLayout() {
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [sharedQuickText, setSharedQuickText] = useState("");
  const [sharedSource, setSharedSource] = useState("quick_entry");

  const location = useLocation();
  const navigate = useNavigate();
  const isInsightsPage = location.pathname === "/insights";
  const { animationClass, swipeHandlers } = useSwipeNavigation({
    disabled: quickAddOpen,
  });

  // Handle Android Web Share Target incoming query params (?text=...&title=...&url=...)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const sharedText = params.get("text")?.trim() || "";
    const sharedTitle = params.get("title")?.trim() || "";
    const sharedUrl = params.get("url")?.trim() || "";

    const parts = [sharedTitle, sharedText, sharedUrl].filter(Boolean);
    const uniqueParts = [...new Set(parts)];
    const combined = uniqueParts.join(" ").trim();

    if (combined) {
      setSharedQuickText(combined);
      setSharedSource("sms");
      setQuickAddOpen(true);

      // Clean URL params immediately so refreshes do not re-open the modal
      params.delete("text");
      params.delete("title");
      params.delete("url");
      const remaining = params.toString();
      navigate(
        `${location.pathname}${remaining ? `?${remaining}` : ""}`,
        { replace: true }
      );
    }
  }, [location.pathname, location.search, navigate]);

  // Listen for Service Worker notification click navigation messages
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return undefined;
    }

    const handleSwMessage = (event) => {
      if (
        event.data?.type === "SPENDWISE_NAVIGATE" &&
        typeof event.data.url === "string" &&
        event.data.url.startsWith("/")
      ) {
        navigate(event.data.url);
      }
    };

    navigator.serviceWorker.addEventListener("message", handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", handleSwMessage);
    };
  }, [navigate]);

  return (
    <NotificationProvider>
      <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0B1120] text-[#16253B] dark:text-slate-100 transition-colors">
        <Sidebar />

        <div className="lg:pl-64 flex min-h-screen flex-col">
          <Navbar />
          <NotificationToastContainer />
          <main
            {...swipeHandlers}
            className={`flex-1 overflow-x-hidden px-3.5 pt-4 sm:px-6 sm:pt-6 lg:px-8 touch-pan-y ${
              isInsightsPage ? "pb-20 lg:pb-6" : "pb-36 lg:pb-12"
            }`}
          >
            <div key={location.pathname} className={`mx-auto max-w-6xl ${animationClass}`}>
              <Outlet />
            </div>
          </main>
        </div>

        {!isInsightsPage ? (
          <FloatingAddButton
            onClick={() => {
              setSharedQuickText("");
              setSharedSource("quick_entry");
              setQuickAddOpen(true);
            }}
          />
        ) : null}
        <BottomNav />

        <QuickAddTransactionModal
          isOpen={quickAddOpen}
          onClose={() => {
            setQuickAddOpen(false);
            setSharedQuickText("");
          }}
          initialQuickText={sharedQuickText}
          initialSource={sharedSource}
        />
      </div>
    </NotificationProvider>
  );
}
