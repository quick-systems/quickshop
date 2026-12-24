const GAP = 8;
const EDGE = 8;
const MIN_HEIGHT = 120;

/**
 * Where a menu opens beside its button, in viewport pixels: on the side asked for, or on the other one when that has
 * more room, never past an edge of the screen. Null when the button is hidden or scrolled out of view.
 */
export function menuPosition({ button, view, width, height, align = "left", placement = "bottom" }) {
  if (!button.width || button.bottom < view.top || button.top > view.bottom) return null;
  const room = { top: button.top - view.top - GAP - EDGE, bottom: view.bottom - button.bottom - GAP - EDGE };
  const other = placement === "top" ? "bottom" : "top";
  const side = room[placement] < height && room[other] > room[placement] ? other : placement;
  const fitted = Math.min(width, view.right - view.left - EDGE * 2);
  const start = align === "right" ? button.right - fitted : button.left;
  return {
    side,
    width: fitted,
    left: Math.max(view.left + EDGE, Math.min(start, view.right - EDGE - fitted)),
    maxHeight: Math.min(height, Math.max(room[side], MIN_HEIGHT)),
    // The edge that touches the button: the menu's top below it, its bottom above it.
    edge: side === "top" ? button.top - GAP : button.bottom + GAP,
  };
}
