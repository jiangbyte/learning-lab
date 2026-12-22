import type { LngLatTuple } from './community'

export type DrillLevel = 'street' | 'community' | 'grid'
export type HouseKind = 'selfBuilt' | 'compound'
export type HousingStyle = 'highrise' | 'villa' | 'selfBuilt'
export type PersonCategory = '户籍' | '流动'
export type SpecialTag = '贫困户' | '残疾人' | '低保'

export interface GridStats {
  households: number
  people: number
  disabled: number
  poor: number
  floating: number
}

export interface CommunityRecord {
  id: string
  name: string
  color: string
  path: LngLatTuple[]
  center: LngLatTuple
}

export interface GridRecord {
  id: string
  communityId: string
  name: string
  color: string
  path: LngLatTuple[]
  stats: GridStats
}

export interface BoxRecord {
  id: string
  gridId: string
  name: string
  path: LngLatTuple[]
  stats: GridStats
}

export interface HouseRecord {
  id: string
  kind: HouseKind
  style: HousingStyle
  name: string
  doorNo: string
  address: string
  communityId: string
  gridId: string
  lng: number
  lat: number
  photo: string
  floors: number
  compoundName: string
}

export interface RoomRecord {
  id: string
  houseId: string
  building: string
  unit: string
  room: string
}

export interface PersonRecord {
  id: string
  name: string
  gender: string
  phone: string
  houseId: string
  roomId: string
  address: string
  category: PersonCategory
  specialTags: SpecialTag[]
  disability: string
  guardian: string
  guardianPhone: string
  origin: string
}

export interface StreetArchive {
  communities: CommunityRecord[]
  grids: GridRecord[]
  boxes: BoxRecord[]
  houses: HouseRecord[]
  rooms: RoomRecord[]
  people: PersonRecord[]
}

export interface SearchHit {
  id: string
  title: string
  subtitle: string
  source: 'archive' | 'map'
  houseId: string
  roomId: string
  location: LngLatTuple | null
}
