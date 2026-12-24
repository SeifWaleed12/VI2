import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { RefObject } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// Some label photos are only the facts table, from edge to edge: closer than this cuts its words off.
const ZOOM_WIDE = 1.5;
const ZOOM_NARROW = 1.4;
// Seconds the motion takes to catch up with the scrolling.
const SCRUB = 0.6;

// Scrolling to the nutrition panel uncovers the label photo over the pack photo, then moves in on it.
// A phone has no photo beside the panel, so there the panel's own label photo moves in.
// Parts are found by their data-turn attribute. With reduced motion the end state shows at once.
export function useLabelTurn(scope: RefObject<HTMLElement | null>, label: string | undefined) {
  useGSAP(() => {
    const root = scope.current;
    if (!label || !root) return;
    const part = (name: string) => root.querySelector(`[data-turn="${name}"]`);

    gsap.matchMedia().add({
      wide: "(min-width: 861px)",
      narrow: "(max-width: 860px)",
      still: "(prefers-reduced-motion: reduce)",
    }, ({ conditions }, contextSafe) => {
      const { wide, still } = conditions!;

      if (!wide) {
        const steps = gsap.timeline({ paused: still }).fromTo(part("phone"), { scale: 1 }, { scale: ZOOM_NARROW, ease: "power1.inOut" });
        if (still) steps.progress(1);
        else ScrollTrigger.create({ animation: steps, scrub: SCRUB, trigger: part("frame"), start: "top 60%", end: "center 45%" });
        return;
      }

      const turn = contextSafe!(() => {
        const steps = gsap.timeline({ paused: still, defaults: { ease: "none", duration: 1 } })
          .fromTo(part("label"), { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)" })
          // Out of reach of the mouse and the Tab key while the label covers it.
          .set(part("pack"), { visibility: "hidden" })
          .fromTo(part("zoom"), { scale: 1 }, { scale: ZOOM_WIDE, ease: "power1.inOut" }, 0.7);
        if (still) {
          ScrollTrigger.create({
            trigger: part("panel"), start: "top 50%", end: "max",
            onToggle: ({ isActive }) => steps.progress(isActive ? 1 : 0),
          });
        } else ScrollTrigger.create({ animation: steps, scrub: SCRUB, trigger: part("panel"), start: "top 80%", end: "top 10%" });
      });

      // The pack photo stays until the label photo can be drawn, and for good if it fails to load.
      let current = true;
      part("label")?.querySelector("img")?.decode().then(() => { if (current) turn(); }, () => {});
      return () => { current = false; };
    });

    // Another flavor or size can make the order card taller and move the panel.
    const resized = new ResizeObserver(() => ScrollTrigger.refresh(true));
    resized.observe(root);
    return () => resized.disconnect();
  }, { scope, dependencies: [label], revertOnUpdate: true });
}
