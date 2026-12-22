import { useId, type CSSProperties } from "react";

import type { MarkShape, PackSize } from "@/lib/pack";

import styles from "./Pack.module.css";

// A drawn pack for a product without a photo: its label carries the real brand
// and the chosen flavor, in the color the page sets as --field.
export function PackArt({ brand, title, detail }: { brand?: string; title: string; detail?: string }) {
  const words = title.split(/\s+/);
  return (
    <div className={styles.pack} style={{ "--letters": Math.max(...words.map((word) => word.length)), "--words": words.length } as CSSProperties} aria-hidden="true">
      <span className={styles.lid} />
      <span className={styles.tub}>
        <span className={styles.packLabel}>
          {brand && <bdi className={styles.packBrand}>{brand}</bdi>}
          <bdi className={styles.packTitle}>{title}</bdi>
          {detail && <bdi className={styles.packDetail}>{detail}</bdi>}
        </span>
      </span>
    </div>
  );
}

const SHAPES: Record<MarkShape, string> = {
  // A heaped scoop with its handle, a plain dot, a scored tablet, a capsule in two halves.
  scoop: "M2.4 10.4a6.1 6.1 0 0 1 12.2 0zM1.4 11.8h14.2l-1.5 7.4a2.2 2.2 0 0 1-2.2 1.8H5.1a2.2 2.2 0 0 1-2.2-1.8zM16.4 11.4l6.3-2.3.9 2.4-7.6 2.8z",
  dot: "M12 4a8 8 0 0 1 0 16 8 8 0 0 1 0-16z",
  tablet: "M11.2 3.1v17.8a9 9 0 0 1 0-17.8zM12.8 3.1a9 9 0 0 1 0 17.8z",
  capsule: "M8 5h3.2v14H8A7 7 0 0 1 8 5zM12.8 5H16a7 7 0 0 1 0 14h-3.2z",
};

// The marks fill about this much space (px²) whatever their number, within these sizes.
const MARKS_AREA = 230_000;
const MARK_MIN = 22;
const MARK_MAX = 72;

// One mark for each serving, tablet or capsule in the largest size; the chosen
// size's marks are lit.
export function PackMarks({ size, shape }: { size: PackSize; shape: MarkShape }) {
  const symbol = useId();
  const mark = Math.min(MARK_MAX, Math.max(MARK_MIN, Math.round(Math.sqrt(MARKS_AREA / size.largest))));
  return (
    <div className={styles.marks} style={{ "--mark": `${mark}px` } as CSSProperties} aria-hidden="true">
      <svg width="0" height="0"><symbol id={symbol} viewBox="0 0 24 24"><path d={SHAPES[shape]} /></symbol></svg>
      {Array.from({ length: size.largest }, (_, index) => (
        <svg key={index} className={styles.mark} data-lit={index < size.count || undefined}><use href={`#${symbol}`} /></svg>
      ))}
    </div>
  );
}
