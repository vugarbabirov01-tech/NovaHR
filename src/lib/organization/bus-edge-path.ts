/**
 * Path for an Organization Chart edge to a report placed in a grid (a manager
 * with many reports, wrapped ORG_CHART_GRID_COLUMNS per row).
 *
 * A plain elbow edge drops straight down from the manager to every row, so
 * the line to a second-row card runs behind the first-row card above it and
 * reads as if that card were the second one's manager. This path instead:
 * leaves the manager, goes down to `jogY`, across to `trunkX` (the centre of
 * a gap between two columns, so it never crosses a card), down that gap to
 * `busY` (the middle of the space just above the report's own row), across to
 * the report and down into its top. For the first row `busY` equals `jogY`,
 * so the trunk segment simply disappears.
 */
export interface BusEdgeGeometry {
  /** Where the line leaves the manager, just below the manager's card. */
  jogY: number
  /** x of the vertical trunk, in the gap between two columns. */
  trunkX: number
  /** y of the horizontal line above the report's row. */
  busY: number
}

type Point = [number, number]

export function busEdgePoints(
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  { jogY, trunkX, busY }: BusEdgeGeometry
): Point[] {
  const points: Point[] = [[sourceX, sourceY]]
  if (busY > jogY) {
    points.push([sourceX, jogY], [trunkX, jogY], [trunkX, busY])
  } else {
    points.push([sourceX, busY])
  }
  points.push([targetX, busY], [targetX, targetY])

  // Drop zero-length segments and merge straight runs, so corners are real corners.
  const cleaned: Point[] = []
  for (const point of points) {
    const last = cleaned[cleaned.length - 1]
    if (last && last[0] === point[0] && last[1] === point[1]) continue
    cleaned.push(point)
  }
  const merged: Point[] = []
  for (const point of cleaned) {
    const a = merged[merged.length - 2]
    const b = merged[merged.length - 1]
    if (a && b && ((a[0] === b[0] && b[0] === point[0]) || (a[1] === b[1] && b[1] === point[1]))) {
      merged[merged.length - 1] = point
    } else {
      merged.push(point)
    }
  }
  return merged
}

/** SVG path through the points with slightly rounded corners, like React Flow's smoothstep edges. */
export function busEdgePath(points: Point[], radius = 5): string {
  if (points.length === 0) return ""
  let d = `M ${points[0][0]},${points[0][1]}`
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i]
    const next = points[i + 1]
    if (!next) {
      d += ` L ${x},${y}`
      break
    }
    const [px, py] = points[i - 1]
    const inLen = Math.hypot(x - px, y - py)
    const outLen = Math.hypot(next[0] - x, next[1] - y)
    const r = Math.min(radius, inLen / 2, outLen / 2)
    const beforeX = x - (Math.sign(x - px) * r)
    const beforeY = y - (Math.sign(y - py) * r)
    const afterX = x + (Math.sign(next[0] - x) * r)
    const afterY = y + (Math.sign(next[1] - y) * r)
    d += ` L ${beforeX},${beforeY} Q ${x},${y} ${afterX},${afterY}`
  }
  return d
}
