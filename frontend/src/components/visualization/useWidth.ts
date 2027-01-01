import { useEffect, useRef, useState } from "react";

/** The element's width, so that text in an SVG keeps its size on every screen. */
export function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(([e]) => setWidth(Math.max(Math.round(e.contentRect.width), 200)));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return [ref, width] as const;
}
