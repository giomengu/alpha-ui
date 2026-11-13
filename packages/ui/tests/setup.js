import "@testing-library/jest-dom";

// jsdom has no PointerEvent: fireEvent.pointerDown would fall back to a bare Event and drop clientX/clientY.
// MouseEvent carries the coordinates; add the pointer fields components read.
if (typeof window !== "undefined" && !window.PointerEvent) {
  class PointerEvent extends MouseEvent {
    constructor(type, init = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? "mouse";
      this.isPrimary = init.isPrimary ?? true;
    }
  }
  window.PointerEvent = PointerEvent;
}
