import { useCallback, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export const SWIPE_ROUTES = [
  "/dashboard",
  "/transactions",
  "/categories",
  "/budgets",
  "/insights",
];

const INTERACTIVE_SELECTOR =
  'input, textarea, select, button, a, label, [role="button"], [role="switch"], [role="dialog"], .recharts-wrapper, [data-no-swipe="true"]';

function isTouchInExcludedTarget(target) {
  if (!(target instanceof Element)) return false;
  if (target.closest(INTERACTIVE_SELECTOR)) return true;

  let current = target;
  while (current && current !== document.body) {
    if (
      current instanceof HTMLElement &&
      current.scrollWidth > current.clientWidth + 6
    ) {
      const style = window.getComputedStyle(current);
      if (style.overflowX === "auto" || style.overflowX === "scroll") {
        return true;
      }
    }
    current = current.parentElement;
  }
  return false;
}

export function useSwipeNavigation({ disabled = false } = {}) {
  const location = useLocation();
  const navigate = useNavigate();

  const touchStartRef = useRef(null);
  const currentIndex = SWIPE_ROUTES.indexOf(location.pathname);

  const [navState, setNavState] = useState({
    index: currentIndex,
    direction: "none",
  });

  if (navState.index !== currentIndex) {
    let nextDirection = "none";
    if (currentIndex !== -1 && navState.index !== -1) {
      nextDirection = currentIndex > navState.index ? "right" : "left";
    }
    setNavState({ index: currentIndex, direction: nextDirection });
  }

  const handleTouchStart = useCallback(
    (e) => {
      if (disabled || currentIndex === -1) return;
      if (e.touches.length !== 1) return;
      if (isTouchInExcludedTarget(e.target)) {
        touchStartRef.current = null;
        return;
      }
      const touch = e.touches[0];
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
      };
    },
    [disabled, currentIndex]
  );

  const handleTouchEnd = useCallback(
    (e) => {
      if (disabled || currentIndex === -1 || !touchStartRef.current) return;
      if (e.changedTouches.length !== 1) return;

      const touch = e.changedTouches[0];
      const dx = touch.clientX - touchStartRef.current.x;
      const dy = touch.clientY - touchStartRef.current.y;
      const dt = Date.now() - touchStartRef.current.time;
      touchStartRef.current = null;

      // Require intentional horizontal swipe so vertical scrolling is unaffected
      if (dt > 700) return;
      if (Math.abs(dx) < 50) return;
      if (Math.abs(dx) <= Math.abs(dy) * 1.25) return;

      if (dx < 0 && currentIndex < SWIPE_ROUTES.length - 1) {
        // Right-to-left swipe -> Next page
        navigate(SWIPE_ROUTES[currentIndex + 1]);
      } else if (dx > 0 && currentIndex > 0) {
        // Left-to-right swipe -> Previous page
        navigate(SWIPE_ROUTES[currentIndex - 1]);
      }
    },
    [disabled, currentIndex, navigate]
  );

  const animationClass =
    navState.direction === "right"
      ? "animate-sw-slide-right"
      : navState.direction === "left"
      ? "animate-sw-slide-left"
      : "animate-sw-fade-up";

  return {
    currentIndex,
    totalPages: SWIPE_ROUTES.length,
    animationClass,
    swipeHandlers: {
      onTouchStart: handleTouchStart,
      onTouchEnd: handleTouchEnd,
    },
  };
}
