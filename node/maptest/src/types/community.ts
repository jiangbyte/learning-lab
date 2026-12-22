export type LngLatTuple = [number, number]

export type MapMode = 'idle' | 'drawing' | 'editing'

export type BuildingFormTab = 'building' | 'residence' | 'personnel'

export type LayerKey =
  | 'district'
  | 'grids'
  | 'gridLabels'
  | 'buildings'
  | 'buildingLabels'
  | 'residence'
  | 'personnel'

export interface FloorRecord {
  floor: number
  residence: string
}

export interface ResidentRecord {
  id: string
  name: string
  floor: number
  role: string
  phone: string
}

export interface NativeBuilding {
  id: string
  name: string
  address: string
  type: string
  lng: number
  lat: number
  gridName: string
  floors: FloorRecord[]
  residents: ResidentRecord[]
}

export interface LayerVisibility {
  district: boolean
  grids: boolean
  gridLabels: boolean
  buildings: boolean
  buildingLabels: boolean
  residence: boolean
  personnel: boolean
}

export interface GridDisplayStat {
  id: string
  name: string
  color: string
  buildings: number
  residents: number
}

export interface GridRecord {
  id: string
  name: string
  color: string
  path: LngLatTuple[]
}

export interface GridView extends GridRecord {
  area: number
}

export interface SearchTip {
  id: string
  name: string
  district: string
  address: string
  location: LngLatTuple | null
}

export interface AdminDistrict {
  id: string
  adcode: string
  name: string
  level: string
  center: LngLatTuple | null
}
