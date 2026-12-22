import type { FloorRecord, GridRecord, LngLatTuple, NativeBuilding } from '../types/community'

export const MAP_CENTER: LngLatTuple = [107.98061, 26.588894]
export const MAP_REGION_NAME = '西门街道'
export const XIMEN_ADCODE = '522601003'
export const MAP_ZOOM = 16.95
export const MAP_MIN_ZOOM = 16.8
export const MAP_MIN_ZOOM_2D = 14.6
export const MAP_MAX_ZOOM = 20
export const MAP_PITCH = 60
export const MAP_MIN_PITCH = 50
export const MAP_ROTATION = -20

export const GRID_COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

export const GRID_STORAGE_KEY = 'maptest-community-grids-v4'
export const BUILDING_STORAGE_KEY = 'maptest-building-indoor-v2'
export const LEGACY_BUILDING_STORAGE_KEY = 'maptest-building-indoor-v1'

export const XIMEN_BOUNDARY: LngLatTuple[] = [
  [107.952838, 26.566798],
  [107.95129, 26.566464],
  [107.951031, 26.567848],
  [107.949696, 26.569153],
  [107.946939, 26.568648],
  [107.943751, 26.569642],
  [107.941038, 26.571676],
  [107.940048, 26.574135],
  [107.94078, 26.574905],
  [107.9419, 26.575215],
  [107.941943, 26.575868],
  [107.940651, 26.576597],
  [107.940436, 26.577289],
  [107.940651, 26.578058],
  [107.941685, 26.578983],
  [107.94078, 26.580019],
  [107.940824, 26.581558],
  [107.93979, 26.582517],
  [107.937508, 26.583437],
  [107.937121, 26.584282],
  [107.937293, 26.586935],
  [107.937939, 26.588436],
  [107.938413, 26.589782],
  [107.936045, 26.591625],
  [107.93471, 26.592046],
  [107.933246, 26.592275],
  [107.93471, 26.594391],
  [107.935916, 26.59447],
  [107.937035, 26.594087],
  [107.938112, 26.59428],
  [107.940265, 26.594514],
  [107.940092, 26.595667],
  [107.952024, 26.597611],
  [107.95267, 26.593114],
  [107.95435, 26.591694],
  [107.954867, 26.590004],
  [107.958659, 26.589128],
  [107.95909, 26.588552],
  [107.961719, 26.589788],
  [107.963099, 26.590906],
  [107.963401, 26.592253],
  [107.964306, 26.592486],
  [107.965469, 26.591489],
  [107.969608, 26.589192],
  [107.972281, 26.589468],
  [107.973531, 26.589164],
  [107.974695, 26.590051],
  [107.975472, 26.590784],
  [107.976377, 26.591133],
  [107.976377, 26.592594],
  [107.978145, 26.592752],
  [107.978619, 26.592484],
  [107.981121, 26.593107],
  [107.983808, 26.59276],
  [107.983881, 26.592422],
  [107.984829, 26.592271],
  [107.985002, 26.590657],
  [107.984441, 26.590002],
  [107.985476, 26.583622],
  [107.98416, 26.583358],
  [107.973958, 26.581597],
  [107.973433, 26.584271],
  [107.970334, 26.584],
  [107.970098, 26.584631],
  [107.968888, 26.583865],
  [107.964914, 26.582349],
  [107.965376, 26.580803],
  [107.964196, 26.57851],
  [107.963547, 26.577719],
  [107.96275, 26.57727],
  [107.961806, 26.576425],
  [107.961216, 26.574871],
  [107.961157, 26.572528],
  [107.959033, 26.57147],
  [107.957115, 26.571782],
  [107.958266, 26.573179],
  [107.954756, 26.574409],
  [107.953163, 26.572905],
  [107.953045, 26.572431],
  [107.954136, 26.570854],
  [107.957233, 26.570519],
  [107.952632, 26.567824],
  [107.952838, 26.566798],
]

function rect(
  west: number,
  south: number,
  east: number,
  north: number,
): LngLatTuple[] {
  return [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ]
}

export const DEFAULT_GRIDS: GridRecord[] = [
  {
    id: 'grid-liangzi',
    name: '梁子巷网格',
    color: '#3b82f6',
    path: rect(107.9738, 26.5862, 107.9766, 26.5884),
  },
  {
    id: 'grid-dage',
    name: '大阁网格',
    color: '#22c55e',
    path: rect(107.9784, 26.587, 107.9814, 26.5894),
  },
  {
    id: 'grid-ximen',
    name: '西门网格',
    color: '#f59e0b',
    path: rect(107.9706, 26.5848, 107.9732, 26.5866),
  },
]

export function cloneDefaultGrids(): GridRecord[] {
  return DEFAULT_GRIDS.map((grid) => ({
    ...grid,
    path: grid.path.map((point) => [...point] as LngLatTuple),
  }))
}

export function createDefaultFloors(count = 6): FloorRecord[] {
  return Array.from({ length: count }, (_, index) => ({
    floor: count - index,
    residence: '',
  }))
}

function demoFloors(items: Array<[number, string]>): FloorRecord[] {
  return items.map(([floor, residence]) => ({ floor, residence }))
}

export const DEFAULT_BUILDINGS: NativeBuilding[] = [
  {
    id: 'demo-liangzi-1',
    name: '1栋',
    address: '凯里市西门街道梁子巷',
    type: '楼栋',
    lng: 107.9752,
    lat: 26.5873,
    gridName: '梁子巷网格',
    floors: demoFloors([
      [6, '空置'],
      [5, '2 户'],
      [4, '2 户'],
      [3, '1 户'],
      [2, '社区活动室'],
      [1, '商铺'],
    ]),
    residents: [
      { id: 'demo-p1', name: '杨敏', floor: 5, role: '户主', phone: '13800001001' },
      { id: 'demo-p2', name: '杨浩', floor: 5, role: '家属', phone: '' },
      { id: 'demo-p3', name: '龙芳', floor: 4, role: '户主', phone: '13800001003' },
    ],
  },
  {
    id: 'demo-dage-2',
    name: '2栋',
    address: '凯里市西门街道大阁巷',
    type: '楼栋',
    lng: 107.9799,
    lat: 26.5882,
    gridName: '大阁网格',
    floors: demoFloors([
      [6, '1 户'],
      [5, '2 户'],
      [4, '2 户'],
      [3, '2 户'],
      [2, '1 户'],
      [1, '物业用房'],
    ]),
    residents: [
      { id: 'demo-p4', name: '陈静', floor: 6, role: '户主', phone: '13800002001' },
      { id: 'demo-p5', name: '吴强', floor: 3, role: '户主', phone: '13800002002' },
      { id: 'demo-p6', name: '吴倩', floor: 3, role: '家属', phone: '' },
    ],
  },
  {
    id: 'demo-ximen-3',
    name: '3栋',
    address: '凯里市西门街道西门',
    type: '楼栋',
    lng: 107.9719,
    lat: 26.5857,
    gridName: '西门网格',
    floors: demoFloors([
      [5, '1 户'],
      [4, '2 户'],
      [3, '2 户'],
      [2, '1 户'],
      [1, '商铺'],
    ]),
    residents: [
      { id: 'demo-p7', name: '周林', floor: 4, role: '户主', phone: '13800003001' },
      { id: 'demo-p8', name: '何梅', floor: 2, role: '户主', phone: '13800003002' },
    ],
  },
]

export function cloneDefaultBuildings(): NativeBuilding[] {
  return DEFAULT_BUILDINGS.map((building) => ({
    ...building,
    floors: building.floors.map((item) => ({ ...item })),
    residents: building.residents.map((item) => ({ ...item })),
  }))
}
