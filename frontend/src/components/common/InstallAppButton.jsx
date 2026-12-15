import { useState } from "react";
import { Download } from "lucide-react";
import { usePWAInstall } from "../../hooks/usePWAInstall";

const VARIANT_CLASSES = {
  sidebar:
    "flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors",
  header:
    "inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors",
};

/**
 * One-click PWA install trigger rendered only when browser installation is available.
 */
export default function InstallAppButton({
  variant = "sidebar",
  className = "",
  label = "Install App",
  onInstalled,
}) {
  const { canInstall, promptInstall } = usePWAInstall();
  const [installing, setInstalling] = useState(false);

  if (!canInstall) {
    return null;
  }

  const handleClick = async () => {
    if (installing) return;
    setInstalling(true);
    try {
      const result = await promptInstall();
      if (result?.outcome === "accepted") {
        onInstalled?.();
      }
    } finally {
      setInstalling(false);
    }
  };

  const baseClasses = VARIANT_CLASSES[variant] || VARIANT_CLASSES.sidebar;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={installing}
      aria-label="Install SpendWise app"
      className={`${baseClasses} ${className}`.trim()}
    >
      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{installing ? "Installing..." : label}</span>
    </button>
  );
}
