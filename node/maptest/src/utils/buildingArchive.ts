import { createDefaultFloors } from '../data/community'
import type { FloorRecord, NativeBuilding, ResidentRecord } from '../types/community'

export function createResident(floor = 1): ResidentRecord {
  return {
    id: `person-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    name: '',
    floor,
    role: '住户',
    phone: '',
  }
}

function normalizeFloor(raw: Partial<FloorRecord> & { content?: string }, fallbackFloor: number): FloorRecord {
  return {
    floor: Number(raw.floor) || fallbackFloor,
    residence: String(raw.residence ?? raw.content ?? '').trim(),
  }
}

function normalizeResident(raw: Partial<ResidentRecord>, index: number): ResidentRecord {
  return {
    id: String(raw.id || `person-${index + 1}`),
    name: String(raw.name || '').trim(),
    floor: Math.max(1, Number(raw.floor) || 1),
    role: String(raw.role || '住户').trim() || '住户',
    phone: String(raw.phone || '').trim(),
  }
}

export function normalizeBuilding(raw: Partial<NativeBuilding> | null | undefined): NativeBuilding | null {
  if (!raw || !Number.isFinite(Number(raw.lng)) || !Number.isFinite(Number(raw.lat))) {
    return null
  }

  const floors =
    Array.isArray(raw.floors) && raw.floors.length > 0
      ? raw.floors.map((item, index) => normalizeFloor(item as FloorRecord & { content?: string }, index + 1))
      : createDefaultFloors()

  return {
    id: String(raw.id || `${Number(raw.lng).toFixed(5)},${Number(raw.lat).toFixed(5)}`),
    name: String(raw.name || '未命名楼栋').trim() || '未命名楼栋',
    address: String(raw.address || ''),
    type: String(raw.type || '楼栋'),
    lng: Number(raw.lng),
    lat: Number(raw.lat),
    gridName: String(raw.gridName || '未划入网格'),
    floors,
    residents: Array.isArray(raw.residents)
      ? raw.residents.map((item, index) => normalizeResident(item, index))
      : [],
  }
}

export function cloneBuilding(building: NativeBuilding): NativeBuilding {
  return {
    ...building,
    floors: building.floors.map((item) => ({ ...item })),
    residents: building.residents.map((item) => ({ ...item })),
  }
}

export function residentCount(building: NativeBuilding): number {
  return building.residents.filter((item) => item.name.trim()).length
}

export function occupiedFloorCount(building: NativeBuilding): number {
  return building.floors.filter((item) => item.residence.trim()).length
}

export function buildingLabelText(
  building: NativeBuilding,
  options: { residence: boolean; personnel: boolean },
): string {
  const lines = [building.name]
  if (options.residence) {
    const occupied = occupiedFloorCount(building)
    lines.push(occupied > 0 ? `居住 ${occupied}/${building.floors.length} 层` : '居住未填')
  }
  if (options.personnel) {
    lines.push(`人员 ${residentCount(building)} 人`)
  }
  return lines.join('\n')
}
