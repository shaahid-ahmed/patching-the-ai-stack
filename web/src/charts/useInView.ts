import { useEffect, useRef, useState } from "react";

/** Reveal once, never replay.
 *
 * This only starts a draw-in; nothing readable may depend on it. It fires as
 * soon as any part of the element is on screen, because asking for a share of
 * the element fails when the element is taller than the viewport allows, as on
 * a phone held sideways or a zoomed page, and the chart then never draws.
 *
 * A chart that redraws every time the reader scrolls past it is the template
 * signature the motion spec rules out, and it burns frames on a laptop driving
 * a projector. The observer disconnects on first intersection.
 */
export function useInView<T extends Element>() {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.disconnect();
          }
        }
      },
      { threshold: 0, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, inView };
}
