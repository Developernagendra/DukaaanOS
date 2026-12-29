import { useEffect, useRef, useState } from 'react';

const SCROLL_THRESHOLD = 18;
const TOP_ALWAYS_VISIBLE = 48;

/**
 * Smart mobile auto-hide hook for sticky/fixed navigation bars.
 * - Always visible near scroll top (<= 48px).
 * - Hides on downward scroll past threshold (18px), shows on upward scroll.
 * - Ignores tiny scroll jitter to prevent flickering.
 * - Uses rAF + passive listener with proper cleanup.
 */
export function useAutoHideNav(forceVisible = false): boolean {
  const [hidden, setHidden] = useState(false);
  const lastYRef = useRef(0);
  const tickingRef = useRef(false);

  useEffect(() => {
    if (forceVisible) {
      setHidden(false);
    }
  }, [forceVisible]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    lastYRef.current = window.scrollY || 0;

    const update = () => {
      tickingRef.current = false;
      if (forceVisible) {
        setHidden(false);
        lastYRef.current = window.scrollY || 0;
        return;
      }

      const currentY = Math.max(0, window.scrollY || 0);
      if (currentY <= TOP_ALWAYS_VISIBLE) {
        setHidden(false);
        lastYRef.current = currentY;
        return;
      }

      const delta = currentY - lastYRef.current;
      if (Math.abs(delta) < SCROLL_THRESHOLD) {
        return;
      }

      setHidden(delta > 0);
      lastYRef.current = currentY;
    };

    const onScroll = () => {
      if (!tickingRef.current) {
        tickingRef.current = true;
        window.requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, [forceVisible]);

  return forceVisible ? false : hidden;
}
