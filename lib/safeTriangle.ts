export interface Point2D {
  x: number
  y: number
}

export interface RectBounds {
  left: number
  top: number
  right: number
  bottom: number
}

function sign(p1: Point2D, p2: Point2D, p3: Point2D): number {
  return (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y)
}

/**
 * Returns true if point `p` lies inside the triangle formed by vertices `a`, `b`, `c`.
 */
export function isPointInTriangle(
  p: Point2D,
  a: Point2D,
  b: Point2D,
  c: Point2D
): boolean {
  const d1 = sign(p, a, b)
  const d2 = sign(p, b, c)
  const d3 = sign(p, c, a)

  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0

  return !(hasNeg && hasPos)
}

/**
 * Amazon safe triangle check:
 * Given the last cursor position `origin` and the bounding box of an open
 * submenu/popover `targetRect`, returns true when `nextCursor` is moving
 * diagonally inside the triangular corridor toward `targetRect`.
 */
export function isCursorInSafeTriangle(
  origin: Point2D | null,
  nextCursor: Point2D,
  targetRect: RectBounds | null
): boolean {
  if (!origin || !targetRect) return false

  // Pick the two corners of targetRect that create the widest corridor from origin
  const isBelow = targetRect.top >= origin.y
  const isRight = targetRect.left >= origin.x

  let cornerA: Point2D
  let cornerB: Point2D

  if (isBelow) {
    cornerA = { x: targetRect.left, y: targetRect.top }
    cornerB = { x: targetRect.right, y: targetRect.top }
  } else if (isRight) {
    cornerA = { x: targetRect.left, y: targetRect.top }
    cornerB = { x: targetRect.left, y: targetRect.bottom }
  } else {
    cornerA = { x: targetRect.right, y: targetRect.top }
    cornerB = { x: targetRect.right, y: targetRect.bottom }
  }

  return isPointInTriangle(nextCursor, origin, cornerA, cornerB)
}
