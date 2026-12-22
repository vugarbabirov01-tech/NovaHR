"use client"

import { BaseEdge, type Edge, type EdgeProps } from "@xyflow/react"

import { busEdgePath, busEdgePoints, type BusEdgeGeometry } from "@/lib/organization/bus-edge-path"

export type OrgChartBusEdgeType = Edge<BusEdgeGeometry & Record<string, unknown>, "orgChartBus">

/** A manager-to-report line for reports wrapped into a grid — see busEdgePoints. */
export function OrgChartBusEdge({ id, sourceX, sourceY, targetX, targetY, data, style, markerEnd }: EdgeProps<OrgChartBusEdgeType>) {
  if (!data) return null
  const path = busEdgePath(busEdgePoints(sourceX, sourceY, targetX, targetY, data))
  return <BaseEdge id={id} path={path} style={style} markerEnd={markerEnd} />
}
