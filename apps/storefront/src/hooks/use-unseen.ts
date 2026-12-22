"use client";

import { useEffect, useState, type RefObject } from "react";

// The lowest part of the window does not count: the buy bar covers most of it on a phone.
const SEEN_AREA = "0px 0px -15%";

// True while the element is still waiting to be scrolled to. Once seen, it stays false.
// False until measured, so a page without scripts shows the finished state.
export function useUnseen(ref: RefObject<Element | null>): boolean {
  const [unseen, setUnseen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      setUnseen(!entry.isIntersecting);
      if (entry.isIntersecting) observer.disconnect();
    }, { rootMargin: SEEN_AREA });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return unseen;
}
