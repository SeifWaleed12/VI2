import { Minus, Plus } from "lucide-react";
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";

import { useUnseen } from "@/hooks/use-unseen";
import { message, type MessageKey } from "@/lib/i18n";
import { daysLasting, type PackSize } from "@/lib/pack";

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
const MOST_A_DAY = 10;

// How many days the pack lasts at the amount the shopper sets. One dot for each serving, tablet or
// capsule in the largest size, a day's worth close together; the chosen size is filled in.
export function PackDays({ size, sizes, locale, onChoose }: { size: PackSize; sizes: string[]; locale: "en" | "ar"; onChoose: (value: string) => void }) {
  const [wanted, setWanted] = useState(1);
  const dots = useRef<HTMLDivElement>(null);
  const unseen = useUnseen(dots);
  const text = (key: MessageKey) => message(locale, key);
  const most = Math.min(MOST_A_DAY, size.count);
  const aDay = Math.min(wanted, most);
  const lasts = new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-EG", { style: "unit", unit: "day", unitDisplay: "long" })
    .format(daysLasting(size.count, aDay));
  const dot = Math.min(DOT_MAX, Math.max(DOT_MIN, Math.round(Math.sqrt(DOTS_AREA / size.largest))));

  return (
    <>
      <div className={styles.days}>
        <span id="pack-a-day">{text(`pdp.aDay.${size.unit}`)}</span>
        <div className={styles.stepper} role="group" aria-labelledby="pack-a-day">
          <button type="button" aria-label={text("pdp.fewerADay")} onClick={() => setWanted(aDay - 1)} disabled={aDay <= 1}><Minus size={16} /></button>
          <output>{aDay}</output>
          <button type="button" aria-label={text("pdp.moreADay")} onClick={() => setWanted(aDay + 1)} disabled={aDay >= most}><Plus size={16} /></button>
        </div>
        <strong className={styles.lasts} role="status" aria-atomic="true">{text("pdp.lasts").replace("{days}", lasts)}</strong>
      </div>
      <div ref={dots} className={styles.dots} style={{ "--dot": `${dot}px` } as CSSProperties} aria-hidden="true">
        {Array.from({ length: Math.ceil(size.largest / aDay) }, (_, day) => (
          <span key={day} className={styles.day} data-grouped={aDay > 1 || undefined}>
            {Array.from({ length: Math.min(aDay, size.largest - day * aDay) }, (_, place) => {
              const index = day * aDay + place;
              return (
                <span key={index} className={styles.dot} data-filled={(!unseen && index < size.count) || undefined}
                  style={{ "--delay": `${Math.round((index / size.largest) * FILL_MS)}ms` } as CSSProperties} />
              );
            })}
          </span>
        ))}
      </div>
      {sizes.length > 1 && (
        <div className={styles.sizes} role="group" aria-label={text("pdp.size")}>
          {sizes.map((value) => (
            <button key={value} type="button" aria-pressed={value === size.label} onClick={() => onChoose(value)}><bdi>{value}</bdi></button>
          ))}
        </div>
      )}
      <p className={styles.note}>{size.count < size.largest && text("pdp.largerSize")} {text("pdp.followLabel")}</p>
    </>
  );
}
