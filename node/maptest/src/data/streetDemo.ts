import type { LngLatTuple } from '../types/community'
import type {
  BoxRecord,
  CommunityRecord,
  GridRecord,
  GridStats,
  HouseRecord,
  PersonRecord,
  RoomRecord,
  StreetArchive,
} from '../types/street'
import { placeholderPhoto } from '../utils/photo'

export const STREET_STORAGE_KEY = 'ximen-street-demo-v1'

function rect(west: number, south: number, east: number, north: number): LngLatTuple[] {
  return [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ]
}

function stats(partial: Partial<GridStats> = {}): GridStats {
  return {
    households: partial.households ?? 0,
    people: partial.people ?? 0,
    disabled: partial.disabled ?? 0,
    poor: partial.poor ?? 0,
    floating: partial.floating ?? 0,
  }
}

export const DEMO_COMMUNITIES: CommunityRecord[] = [
  { id: 'c-yongle', name: '永乐社区', color: '#38bdf8', center: [107.942, 26.586], path: rect(107.938, 26.582, 107.947, 26.591) },
  { id: 'c-hehua', name: '荷花塘社区', color: '#22c55e', center: [107.955, 26.586], path: rect(107.949, 26.582, 107.961, 26.591) },
  { id: 'c-yingpan', name: '营盘坡社区', color: '#f59e0b', center: [107.948, 26.578], path: rect(107.943, 26.573, 107.954, 26.581) },
  { id: 'c-ximen', name: '西门社区', color: '#ef4444', center: [107.972, 26.586], path: rect(107.968, 26.583, 107.976, 26.589) },
  { id: 'c-dage', name: '大阁社区', color: '#8b5cf6', center: [107.98, 26.589], path: rect(107.976, 26.586, 107.984, 26.592) },
  { id: 'c-liangzi', name: '梁子巷社区', color: '#06b6d4', center: [107.976, 26.585], path: rect(107.972, 26.582, 107.980, 26.586) },
  { id: 'c-dongmen', name: '东门口社区', color: '#f97316', center: [107.965, 26.588], path: rect(107.961, 26.584, 107.969, 26.591) },
]

export const DEMO_GRIDS: GridRecord[] = [
  { id: 'g-yongle-1', communityId: 'c-yongle', name: '永乐一网格', color: '#38bdf8', path: rect(107.9385, 26.5862, 107.9425, 26.5905), stats: stats({ households: 86, people: 241, disabled: 4, poor: 3, floating: 18 }) },
  { id: 'g-yongle-2', communityId: 'c-yongle', name: '永乐二网格', color: '#0ea5e9', path: rect(107.9426, 26.5825, 107.9466, 26.5860), stats: stats({ households: 64, people: 178, disabled: 2, poor: 2, floating: 11 }) },
  { id: 'g-hehua-1', communityId: 'c-hehua', name: '荷花塘一网格', color: '#22c55e', path: rect(107.9495, 26.5862, 107.9550, 26.5905), stats: stats({ households: 92, people: 266, disabled: 5, poor: 4, floating: 21 }) },
  { id: 'g-hehua-2', communityId: 'c-hehua', name: '荷花塘二网格', color: '#16a34a', path: rect(107.9552, 26.5825, 107.9605, 26.5860), stats: stats({ households: 71, people: 203, disabled: 3, poor: 1, floating: 16 }) },
  { id: 'g-yingpan-1', communityId: 'c-yingpan', name: '营盘坡一网格', color: '#f59e0b', path: rect(107.9435, 26.5768, 107.9485, 26.5806), stats: stats({ households: 58, people: 149, disabled: 2, poor: 2, floating: 9 }) },
  { id: 'g-yingpan-2', communityId: 'c-yingpan', name: '营盘坡二网格', color: '#d97706', path: rect(107.9486, 26.5734, 107.9536, 26.5766), stats: stats({ households: 47, people: 132, disabled: 1, poor: 1, floating: 7 }) },
  { id: 'g-ximen-1', communityId: 'c-ximen', name: '西门一网格', color: '#ef4444', path: rect(107.9684, 26.5860, 107.9720, 26.5886), stats: stats({ households: 77, people: 214, disabled: 3, poor: 2, floating: 14 }) },
  { id: 'g-ximen-2', communityId: 'c-ximen', name: '西门二网格', color: '#dc2626', path: rect(107.9721, 26.5834, 107.9756, 26.5858), stats: stats({ households: 69, people: 188, disabled: 2, poor: 3, floating: 12 }) },
  { id: 'g-dage-1', communityId: 'c-dage', name: '大阁一网格', color: '#8b5cf6', path: rect(107.9764, 26.5888, 107.9802, 26.5916), stats: stats({ households: 81, people: 229, disabled: 4, poor: 2, floating: 19 }) },
  { id: 'g-dage-2', communityId: 'c-dage', name: '大阁二网格', color: '#7c3aed', path: rect(107.9803, 26.5864, 107.9836, 26.5886), stats: stats({ households: 73, people: 196, disabled: 2, poor: 1, floating: 15 }) },
  { id: 'g-liangzi-1', communityId: 'c-liangzi', name: '梁子巷一网格', color: '#06b6d4', path: rect(107.9724, 26.5838, 107.9760, 26.5856), stats: stats({ households: 54, people: 147, disabled: 2, poor: 2, floating: 8 }) },
  { id: 'g-liangzi-2', communityId: 'c-liangzi', name: '梁子巷二网格', color: '#0891b2', path: rect(107.9761, 26.5824, 107.9796, 26.5848), stats: stats({ households: 49, people: 136, disabled: 1, poor: 1, floating: 6 }) },
  { id: 'g-dongmen-1', communityId: 'c-dongmen', name: '东门口一网格', color: '#f97316', path: rect(107.9614, 26.5874, 107.9650, 26.5906), stats: stats({ households: 66, people: 181, disabled: 3, poor: 2, floating: 13 }) },
  { id: 'g-dongmen-2', communityId: 'c-dongmen', name: '东门口二网格', color: '#ea580c', path: rect(107.9651, 26.5844, 107.9686, 26.5872), stats: stats({ households: 61, people: 169, disabled: 2, poor: 2, floating: 10 }) },
]

export const DEMO_BOXES: BoxRecord[] = DEMO_GRIDS.map((grid, index) => {
  const [west, north] = grid.path[0]
  const [east, south] = grid.path[2]
  return {
    id: `b-${grid.id}`,
    gridId: grid.id,
    name: `${grid.name}子框${index % 2 === 0 ? 'A' : 'B'}`,
    path: rect(west + 0.0004, south + 0.0003, east - 0.0004, north - 0.0003),
    stats: { ...grid.stats, households: Math.max(8, Math.round(grid.stats.households * 0.45)), people: Math.max(20, Math.round(grid.stats.people * 0.45)) },
  }
})

export const DEMO_HOUSES: HouseRecord[] = [
  { id: 'h-ximen-1', kind: 'selfBuilt', style: 'selfBuilt', name: '西门巷一号', doorNo: '西门巷一号', address: '凯里市西门街道西门巷一号', communityId: 'c-ximen', gridId: 'g-ximen-1', lng: 107.9704, lat: 26.5872, photo: placeholderPhoto('西门巷一号门头', '#9a3412'), floors: 3, compoundName: '' },
  { id: 'h-ximen-2', kind: 'selfBuilt', style: 'selfBuilt', name: '西门巷二号', doorNo: '西门巷二号', address: '凯里市西门街道西门巷二号', communityId: 'c-ximen', gridId: 'g-ximen-2', lng: 107.9736, lat: 26.5846, photo: placeholderPhoto('西门巷二号门头', '#b45309'), floors: 2, compoundName: '' },
  { id: 'h-dage-1', kind: 'compound', style: 'highrise', name: '大阁花园', doorNo: '大阁巷 8 号', address: '凯里市西门街道大阁巷 8 号', communityId: 'c-dage', gridId: 'g-dage-1', lng: 107.9783, lat: 26.5901, photo: placeholderPhoto('大阁花园大门', '#1d4ed8'), floors: 18, compoundName: '大阁花园' },
  { id: 'h-liangzi-1', kind: 'compound', style: 'villa', name: '梁子苑', doorNo: '梁子巷 12 号', address: '凯里市西门街道梁子巷 12 号', communityId: 'c-liangzi', gridId: 'g-liangzi-1', lng: 107.9742, lat: 26.5847, photo: placeholderPhoto('梁子苑大门', '#047857'), floors: 3, compoundName: '梁子苑' },
  { id: 'h-yongle-1', kind: 'selfBuilt', style: 'selfBuilt', name: '永乐巷三号', doorNo: '永乐巷三号', address: '凯里市西门街道永乐巷三号', communityId: 'c-yongle', gridId: 'g-yongle-1', lng: 107.9406, lat: 26.5882, photo: placeholderPhoto('永乐巷三号门头', '#9a3412'), floors: 2, compoundName: '' },
  { id: 'h-hehua-1', kind: 'compound', style: 'highrise', name: '荷花苑', doorNo: '荷花路 6 号', address: '凯里市西门街道荷花路 6 号', communityId: 'c-hehua', gridId: 'g-hehua-1', lng: 107.9522, lat: 26.5884, photo: placeholderPhoto('荷花苑大门', '#1d4ed8'), floors: 16, compoundName: '荷花苑' },
  { id: 'h-yingpan-1', kind: 'selfBuilt', style: 'selfBuilt', name: '营盘路五号', doorNo: '营盘路五号', address: '凯里市西门街道营盘路五号', communityId: 'c-yingpan', gridId: 'g-yingpan-1', lng: 107.9461, lat: 26.5786, photo: placeholderPhoto('营盘路五号门头', '#b45309'), floors: 4, compoundName: '' },
  { id: 'h-dongmen-1', kind: 'compound', style: 'highrise', name: '东门公寓', doorNo: '东门街 9 号', address: '凯里市西门街道东门街 9 号', communityId: 'c-dongmen', gridId: 'g-dongmen-1', lng: 107.9632, lat: 26.5890, photo: placeholderPhoto('东门公寓大门', '#1d4ed8'), floors: 12, compoundName: '东门公寓' },
]

export const DEMO_ROOMS: RoomRecord[] = [
  { id: 'r-ximen-1', houseId: 'h-ximen-1', building: '', unit: '', room: '' },
  { id: 'r-ximen-2', houseId: 'h-ximen-2', building: '', unit: '', room: '' },
  { id: 'r-dage-1802', houseId: 'h-dage-1', building: '1栋', unit: '1单元', room: '1802' },
  { id: 'r-dage-601', houseId: 'h-dage-1', building: '1栋', unit: '2单元', room: '601' },
  { id: 'r-liangzi-201', houseId: 'h-liangzi-1', building: '3栋', unit: '1单元', room: '201' },
  { id: 'r-yongle-1', houseId: 'h-yongle-1', building: '', unit: '', room: '' },
  { id: 'r-hehua-1201', houseId: 'h-hehua-1', building: '2栋', unit: '1单元', room: '1201' },
  { id: 'r-yingpan-1', houseId: 'h-yingpan-1', building: '', unit: '', room: '' },
  { id: 'r-dongmen-802', houseId: 'h-dongmen-1', building: '5栋', unit: '1单元', room: '802' },
]

export const DEMO_PEOPLE: PersonRecord[] = [
  { id: 'p1', name: '杨敏', gender: '女', phone: '13800001001', houseId: 'h-ximen-1', roomId: 'r-ximen-1', address: '西门巷一号', category: '户籍', specialTags: [], disability: '', guardian: '', guardianPhone: '', origin: '' },
  { id: 'p2', name: '杨建国', gender: '男', phone: '13800001002', houseId: 'h-ximen-1', roomId: 'r-ximen-1', address: '西门巷一号', category: '户籍', specialTags: ['残疾人'], disability: '肢体残疾二级', guardian: '杨敏', guardianPhone: '13800001001', origin: '' },
  { id: 'p3', name: '龙芳', gender: '女', phone: '13800001003', houseId: 'h-ximen-2', roomId: 'r-ximen-2', address: '西门巷二号', category: '户籍', specialTags: ['贫困户', '低保'], disability: '', guardian: '', guardianPhone: '', origin: '' },
  { id: 'p4', name: '陈静', gender: '女', phone: '13800002001', houseId: 'h-dage-1', roomId: 'r-dage-1802', address: '大阁花园1栋1单元1802', category: '户籍', specialTags: [], disability: '', guardian: '', guardianPhone: '', origin: '' },
  { id: 'p5', name: '吴强', gender: '男', phone: '13800002002', houseId: 'h-dage-1', roomId: 'r-dage-601', address: '大阁花园1栋2单元601', category: '流动', specialTags: [], disability: '', guardian: '', guardianPhone: '', origin: '湖南怀化' },
  { id: 'p6', name: '周林', gender: '男', phone: '13800003001', houseId: 'h-liangzi-1', roomId: 'r-liangzi-201', address: '梁子苑3栋1单元201', category: '户籍', specialTags: [], disability: '', guardian: '', guardianPhone: '', origin: '' },
  { id: 'p7', name: '何梅', gender: '女', phone: '13800003002', houseId: 'h-yongle-1', roomId: 'r-yongle-1', address: '永乐巷三号', category: '户籍', specialTags: ['残疾人'], disability: '视力残疾三级', guardian: '何军', guardianPhone: '13800003008', origin: '' },
  { id: 'p8', name: '赵磊', gender: '男', phone: '13800004001', houseId: 'h-hehua-1', roomId: 'r-hehua-1201', address: '荷花苑2栋1单元1201', category: '流动', specialTags: [], disability: '', guardian: '', guardianPhone: '', origin: '四川泸州' },
  { id: 'p9', name: '潘丽', gender: '女', phone: '13800005001', houseId: 'h-yingpan-1', roomId: 'r-yingpan-1', address: '营盘路五号', category: '户籍', specialTags: ['贫困户'], disability: '', guardian: '', guardianPhone: '', origin: '' },
  { id: 'p10', name: '李娜', gender: '女', phone: '13800006001', houseId: 'h-dongmen-1', roomId: 'r-dongmen-802', address: '东门公寓5栋1单元802', category: '流动', specialTags: [], disability: '', guardian: '', guardianPhone: '', origin: '贵州遵义' },
]

export function createDemoArchive(): StreetArchive {
  return {
    communities: DEMO_COMMUNITIES.map((item) => ({ ...item, path: item.path.map((point) => [...point] as LngLatTuple) })),
    grids: DEMO_GRIDS.map((item) => ({ ...item, path: item.path.map((point) => [...point] as LngLatTuple), stats: { ...item.stats } })),
    boxes: DEMO_BOXES.map((item) => ({ ...item, path: item.path.map((point) => [...point] as LngLatTuple), stats: { ...item.stats } })),
    houses: DEMO_HOUSES.map((item) => ({ ...item })),
    rooms: DEMO_ROOMS.map((item) => ({ ...item })),
    people: DEMO_PEOPLE.map((item) => ({ ...item, specialTags: [...item.specialTags] })),
  }
}

export function roomLabel(room: RoomRecord, house?: HouseRecord): string {
  if (!house || house.kind === 'selfBuilt') {
    return house?.doorNo || ''
  }
  return `${house.compoundName}${room.building}${room.unit}${room.room}`
}
