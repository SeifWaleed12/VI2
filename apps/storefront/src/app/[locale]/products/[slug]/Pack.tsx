import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";

import { useUnseen } from "@/hooks/use-unseen";
import type { PackSize } from "@/lib/pack";

import styles from "./Pack.module.css";

function trackPointer(event: PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--x", String((event.clientX - box.left) / box.width));
  event.currentTarget.style.setProperty("--y", String((event.clientY - box.top) / box.height));
}

// A round glass over the photo under a mouse, so small print can be read.
export function Magnifier({ src, className, children }: { src?: string; className?: string; children: ReactNode }) {
  return (
    <span className={`${styles.magnifier} ${className ?? ""}`} onPointerMove={trackPointer}>
      {children}
      {src && (
        <span className={styles.lens} aria-hidden="true">
          <span style={{ backgroundImage: `url(${JSON.stringify(src)})` }} />
        </span>
      )}
    </span>
  );
}

// The dots fill about this much space (px²) whatever their number, within these sizes.
const DOTS_AREA = 70_000;
const DOT_MIN = 13;
const DOT_MAX = 30;
// The dots fill in from the first to the last over this time.
const FILL_MS = 900;

// One dot for each serving, tablet or capsule in the largest size; the chosen size is filled in,
// from the moment the dots are first scrolled to.
export function PackDots({ size }: { size: PackSize }) {
  const dots = useRef<HTMLDivElement>(null);
  const unseen = useUnseen(dots);
  const dot = Math.min(DOT_MAX, Math.max(DOT_MIN, Math.round(Math.sqrt(DOTS_AREA / size.largest))));
  return (
    <div ref={dots} className={styles.dots} style={{ "--dot": `${dot}px` } as CSSProperties} aria-hidden="true">
      {Array.from({ length: size.largest }, (_, index) => (
        <span key={index} className={styles.dot} data-filled={(!unseen && index < size.count) || undefined}
          style={{ "--delay": `${Math.round((index / size.largest) * FILL_MS)}ms` } as CSSProperties} />
      ))}
    </div>
  );
}
