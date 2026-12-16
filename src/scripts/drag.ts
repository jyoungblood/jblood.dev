// Pointer capture keeps the gesture on the handle even outside its original bounds.
export function trackDrag(
  handle: HTMLElement,
  start: PointerEvent,
  move: (dx: number, dy: number) => void,
  finish: () => void,
) {
  const threshold = start.pointerType === 'touch' ? 7 : 4;
  let moved = false;
  handle.setPointerCapture(start.pointerId);
  handle.onpointermove = (event) => {
    if (event.pointerId !== start.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    if (!moved && Math.hypot(dx, dy) < threshold) return;
    moved = true;
    move(dx, dy);
  };
  function end(event: PointerEvent) {
    if (event.pointerId !== start.pointerId) return;
    handle.onpointermove = null;
    handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = null;
    if (moved) finish();
  }
  handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = end;
}
