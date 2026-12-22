import type { AdminDistrict, LngLatTuple } from '../types/community'
import { toLngLatTuple } from './geo'

export function toLngLatPath(path: unknown): LngLatTuple[] {
  if (!Array.isArray(path)) {
    return []
  }
  return path
    .map((item) => {
      if (Array.isArray(item) && item.length >= 2) {
        return [Number(item[0]), Number(item[1])] as LngLatTuple
      }
      if (item && typeof item === 'object') {
        return toLngLatTuple(item as { lng?: number; lat?: number; getLng?: () => number; getLat?: () => number })
      }
      return null
    })
    .filter((item): item is LngLatTuple => !!item && Number.isFinite(item[0]) && Number.isFinite(item[1]))
}

export function toDistrictCenter(center: unknown): LngLatTuple | null {
  if (!center) {
    return null
  }
  if (Array.isArray(center) && center.length >= 2) {
    const point: LngLatTuple = [Number(center[0]), Number(center[1])]
    return Number.isFinite(point[0]) && Number.isFinite(point[1]) ? point : null
  }
  if (typeof center === 'object') {
    const point = toLngLatTuple(center as { lng?: number; lat?: number; getLng?: () => number; getLat?: () => number })
    return Number.isFinite(point[0]) && Number.isFinite(point[1]) ? point : null
  }
  return null
}

export function toAdminDistrict(item: any): AdminDistrict | null {
  const name = String(item?.name || '').trim()
  const adcode = String(item?.adcode || '').trim()
  if (!name || !adcode) {
    return null
  }
  return {
    id: `${adcode}-${name}`,
    adcode,
    name,
    level: String(item.level || ''),
    center: toDistrictCenter(item.center),
  }
}

export function searchDistrict(districtSearch: any, keyword: string): Promise<any> {
  return new Promise((resolve, reject) => {
    districtSearch.search(keyword, (status: string, result: any) => {
      const district = result?.districtList?.[0]
      if (status === 'complete' && district) {
        resolve(district)
        return
      }
      reject(new Error(`未查询到行政区划：${keyword}`))
    })
  })
}
