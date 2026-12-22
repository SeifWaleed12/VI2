"use client";

import { useEffect, useState, type RefObject } from "react";

// The sticky header covers this much of the top of the window.
const HEADER_OFFSET = "-72px 0px 0px";
// Just under 1, because fractional pixels keep a fully visible element below it.
const FULLY_VISIBLE = 0.99;

// True unless the whole element is on screen. False until measured.
export function useOutOfView(ref: RefObject<Element | null>): boolean {
  const [outOfView, setOutOfView] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => setOutOfView(entry.intersectionRatio < FULLY_VISIBLE), { rootMargin: HEADER_OFFSET, threshold: FULLY_VISIBLE });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return outOfView;
}
