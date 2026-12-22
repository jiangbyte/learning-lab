type PixelLike = {
  x?: number
  y?: number
  getX?: () => number
  getY?: () => number
}

type MapLike = {
  getLayers?: () => any[]
  getZoom?: () => number
}

export interface BuildingLabelHit {
  id: string
  name: string
}

const BUILDING_NUMBER_NAME = /^(?:第)?(?:\d+|[A-Za-z]\d*|\d+[A-Za-z])(?:栋|幢|号楼|座|号)$/

function toPixel(pixel?: PixelLike | null): { x: number; y: number } | null {
  if (!pixel) {
    return null
  }
  const x = typeof pixel.getX === 'function' ? pixel.getX() : Number(pixel.x)
  const y = typeof pixel.getY === 'function' ? pixel.getY() : Number(pixel.y)
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null
  }
  return { x, y }
}

export function isBuildingNumberName(name?: string | null): boolean {
  return BUILDING_NUMBER_NAME.test(String(name || '').trim())
}

function readVisibleLabels(map: MapLike): any[] {
  const layers = map.getLayers?.() ?? []
  const inner = layers.find((layer) => String(layer?.CLASS_NAME || '').includes('Inner.LabelsLayer'))
  const innerLabels = inner?.fz?.ad ?? inner?.ad
  if (Array.isArray(innerLabels) && innerLabels.length > 0) {
    return innerLabels
  }

  for (const layer of layers) {
    const labels = layer?.fz?.ad ?? layer?.ad
    if (Array.isArray(labels) && labels.some((item) => item?.name)) {
      return labels
    }
  }
  return []
}

function labelBox(label: any): { left: number; top: number; right: number; bottom: number } | null {
  const left = Number(label?.ja)
  const top = Number(label?.Fa)
  const right = Number(label?.Oa)
  const bottom = Number(label?.Ea)
  if (![left, top, right, bottom].every(Number.isFinite)) {
    return null
  }
  return {
    left: Math.min(left, right),
    top: Math.min(top, bottom),
    right: Math.max(left, right),
    bottom: Math.max(top, bottom),
  }
}

function distanceToBox(
  point: { x: number; y: number },
  box: { left: number; top: number; right: number; bottom: number },
): number {
  const dx = point.x < box.left ? box.left - point.x : point.x > box.right ? point.x - box.right : 0
  const dy = point.y < box.top ? box.top - point.y : point.y > box.bottom ? point.y - box.bottom : 0
  return Math.hypot(dx, dy)
}

export function findNearbyBuildingLabel(
  map: MapLike | null | undefined,
  pixelLike?: PixelLike | null,
): BuildingLabelHit | null {
  const pixel = toPixel(pixelLike)
  if (!map || !pixel) {
    return null
  }

  const zoom = Number(map.getZoom?.() ?? 17)
  const maxDistance = Math.max(56, 22 * Math.max(zoom - 15, 1.6))
  let best: BuildingLabelHit | null = null
  let bestDistance = Number.POSITIVE_INFINITY

  for (const label of readVisibleLabels(map)) {
    const name = String(label?.name || '').trim()
    if (!isBuildingNumberName(name)) {
      continue
    }
    const box = labelBox(label)
    if (!box) {
      continue
    }
    const distance = distanceToBox(pixel, box)
    if (distance < bestDistance) {
      bestDistance = distance
      best = {
        id: String(label.id || name),
        name,
      }
    }
  }

  return best && bestDistance <= maxDistance ? best : null
}
