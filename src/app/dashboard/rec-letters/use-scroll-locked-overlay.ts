import { type RefObject, useEffect } from "react";

// Keep a full-screen overlay's background frozen while its inner viewport scrolls
// on the mouse wheel. Two parts, both undone on unmount:
//  1. Freeze the background: pin <body> with position:fixed (offset to the current
//     scroll) so the page has nothing left in its scroll flow.
//  2. Scroll the viewport on the wheel: the handler is on the VIEWPORT ELEMENT (not
//     window), so preventDefault is honored, it is removed when the overlay closes
//     (nothing lingers between reloads), and it scrolls imperatively — so it works
//     even if a stale window listener is still around.
// Escape triggers onClose.
export function useScrollLockedOverlay(
  viewportRef: RefObject<HTMLDivElement | null>,
  onClose: () => void,
) {
  useEffect(() => {
    const body = document.body;
    const scrollY = window.scrollY;
    const prev = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";

    const vp = viewportRef.current;
    const onWheel = (e: WheelEvent) => {
      if (!vp) return;
      // Let fields (textarea/input/select) scroll their own overflow.
      const target = e.target as HTMLElement | null;
      if (target?.closest("textarea, input, select")) return;
      e.preventDefault();
      vp.scrollTop += e.deltaY;
      vp.scrollLeft += e.deltaX;
    };
    vp?.addEventListener("wheel", onWheel, { passive: false });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.left = prev.left;
      body.style.right = prev.right;
      body.style.width = prev.width;
      body.style.overflow = prev.overflow;
      window.scrollTo(0, scrollY);
      vp?.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, [viewportRef, onClose]);
}
