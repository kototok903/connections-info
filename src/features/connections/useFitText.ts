import { type RefObject, useLayoutEffect, useState } from "react";

let measureContext: CanvasRenderingContext2D | null | undefined;

function getMeasureContext() {
  if (measureContext === undefined) {
    measureContext = document.createElement("canvas").getContext("2d");
  }
  return measureContext;
}

/**
 * Shrinks the font of `textRef` so that its widest word fits on one line inside
 * `containerRef` (to prevent breaking any word mid-way).
 * Words are measured off-DOM with canvas `measureText`, starting from the
 * container's CSS font size, so the CSS stays the source of truth for the
 * maximum size. Returns the font size to apply, or `undefined` when the text
 * already fits.
 */
export function useFitText(
  containerRef: RefObject<HTMLElement | null>,
  text: string
) {
  const [fontSize, setFontSize] = useState<number>();

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") {
      return;
    }

    const words = text.toUpperCase().split(/\s+/).filter(Boolean);

    const fit = () => {
      const context = getMeasureContext();
      if (!context) {
        return;
      }

      const style = getComputedStyle(container);
      const baseSize = parseFloat(style.fontSize);
      const available =
        container.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      if (!baseSize || available <= 0) {
        return;
      }

      context.font = `${style.fontWeight} ${baseSize}px ${style.fontFamily}`;
      const widest = Math.max(
        ...words.map((word) => context.measureText(word).width)
      );
      // Small safety margin for subpixel/rounding differences vs DOM layout.
      const ratio = (available - 2) / widest;
      setFontSize(
        ratio < 1 ? Math.floor(baseSize * ratio * 10) / 10 : undefined
      );
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    // Re-measure once the web font is loaded; fallback metrics differ.
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) {
        fit();
      }
    });

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [containerRef, text]);

  return fontSize;
}
