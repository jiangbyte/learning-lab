import type { LngLatTuple } from '../types/community'

export function asPathTuples(path: unknown): LngLatTuple[] {
  if (!Array.isArray(path) || path.length === 0) {
    return []
  }

  const first = path[0]
  if (Array.isArray(first) && Array.isArray(first[0])) {
    return asPathTuples(first)
  }

  return path.map((item) => {
    if (Array.isArray(item)) {
      return [Number(item[0]), Number(item[1])]
    }

    const point = item as {
      lng?: number
      lat?: number
      getLng?: () => number
      getLat?: () => number
    }

    if (typeof point.getLng === 'function' && typeof point.getLat === 'function') {
      return [point.getLng(), point.getLat()]
    }

    return [Number(point.lng), Number(point.lat)]
  })
}

export function formatArea(area: number): string {
  if (area >= 10000) {
    return `${(area / 10000).toFixed(2)} 公顷`
  }
  return `${Math.round(area)} ㎡`
}

export function pointInRing(point: LngLatTuple, ring: LngLatTuple[]): boolean {
  if (ring.length < 3) {
    return false
  }

  const [x, y] = point
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || Number.EPSILON) + xi
    if (intersect) {
      inside = !inside
    }
  }
  return inside
}

export function ringCentroid(path: LngLatTuple[]): LngLatTuple | null {
  if (path.length === 0) {
    return null
  }
  const sum = path.reduce(
    (acc, point) => [acc[0] + point[0], acc[1] + point[1]] as LngLatTuple,
    [0, 0],
  )
  return [sum[0] / path.length, sum[1] / path.length]
}

export function squareAround(point: LngLatTuple, delta: number): LngLatTuple[] {
  const [lng, lat] = point
  return [
    [lng - delta, lat - delta],
    [lng + delta, lat - delta],
    [lng + delta, lat + delta],
    [lng - delta, lat + delta],
  ]
}

export function toLngLatTuple(lnglat: {
  lng?: number
  lat?: number
  getLng?: () => number
  getLat?: () => number
}): LngLatTuple {
  if (typeof lnglat.getLng === 'function' && typeof lnglat.getLat === 'function') {
    return [lnglat.getLng(), lnglat.getLat()]
  }
  return [Number(lnglat.lng), Number(lnglat.lat)]
}
