import { computed, nextTick, onUnmounted, ref, shallowRef } from 'vue'
import {
  BUILDING_STORAGE_KEY,
  cloneDefaultBuildings,
  cloneDefaultGrids,
  createDefaultFloors,
  GRID_COLORS,
  GRID_STORAGE_KEY,
  LEGACY_BUILDING_STORAGE_KEY,
  MAP_CENTER,
  MAP_MAX_ZOOM,
  MAP_MIN_PITCH,
  MAP_MIN_ZOOM,
  MAP_MIN_ZOOM_2D,
  MAP_PITCH,
  MAP_REGION_NAME,
  MAP_ROTATION,
  MAP_ZOOM,
  XIMEN_ADCODE,
  XIMEN_BOUNDARY,
} from '../data/community'
import type {
  AdminDistrict,
  BuildingFormTab,
  GridDisplayStat,
  GridRecord,
  GridView,
  LayerKey,
  LayerVisibility,
  LngLatTuple,
  MapMode,
  NativeBuilding,
  ResidentRecord,
  SearchTip,
} from '../types/community'
import { loadAMap } from '../utils/amapLoader'
import {
  buildingLabelText,
  cloneBuilding,
  createResident,
  normalizeBuilding,
  occupiedFloorCount,
  residentCount,
} from '../utils/buildingArchive'
import { isNativeBuildingHit, readMapPixel, waitForMapPaint } from '../utils/buildingHit'
import { findNearbyBuildingLabel, isBuildingNumberName } from '../utils/buildingLabel'
import { toLngLatPath } from '../utils/district'
import { asPathTuples, pointInRing, ringCentroid, squareAround, toLngLatTuple } from '../utils/geo'

type AMapOverlay = any

interface GridOverlay {
  record: GridRecord
  polygon: AMapOverlay
  label: AMapOverlay
}

interface HotspotEvent {
  id?: string
  name?: string
  lnglat?: {
    lng?: number
    lat?: number
    getLng?: () => number
    getLat?: () => number
  }
  pixel?: {
    x?: number
    y?: number
    getX?: () => number
    getY?: () => number
  }
}

interface MapClickEvent {
  lnglat?: HotspotEvent['lnglat']
  pixel?: HotspotEvent['pixel']
}

function gridInsideXimen(path: LngLatTuple[]): boolean {
  const center = ringCentroid(path)
  return !!center && pointInRing(center, XIMEN_BOUNDARY)
}

function loadStoredGrids(): GridRecord[] {
  try {
    const raw = localStorage.getItem(GRID_STORAGE_KEY)
    if (!raw) {
      return cloneDefaultGrids()
    }
    const parsed = JSON.parse(raw) as GridRecord[]
    const inside = Array.isArray(parsed) ? parsed.filter((grid) => gridInsideXimen(grid.path)) : []
    return inside.length > 0 ? inside : cloneDefaultGrids()
  } catch {
    return cloneDefaultGrids()
  }
}

function archivesFromList(list: NativeBuilding[]): Record<string, NativeBuilding> {
  return Object.fromEntries(list.map((building) => [buildingKey(building), cloneBuilding(building)]))
}

function loadBuildingArchives(): Record<string, NativeBuilding> {
  const read = (key: string): Record<string, NativeBuilding> | null => {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) {
        return null
      }
      const parsed = JSON.parse(raw) as Record<string, Partial<NativeBuilding>>
      if (!parsed || typeof parsed !== 'object') {
        return null
      }
      const next: Record<string, NativeBuilding> = {}
      for (const [keyName, value] of Object.entries(parsed)) {
        const building = normalizeBuilding(value)
        if (building) {
          next[keyName] = building
        }
      }
      return next
    } catch {
      return null
    }
  }

  return read(BUILDING_STORAGE_KEY) ?? read(LEGACY_BUILDING_STORAGE_KEY) ?? archivesFromList(cloneDefaultBuildings())
}

function hexToBuildingColor(hex: string, roof: boolean): string {
  const normalized = hex.replace('#', '')
  const prefix = roof ? 'cc' : 'ee'
  return `${prefix}${normalized}`
}

const ACTIVE_BUILDING_ROOF = '#fde047'
const ACTIVE_BUILDING_WALL = '#ea580c'
const BUILDING_HIGHLIGHT_DELTAS = [0.00016, 0.00026, 0.00038, 0.00052]

function colorDistance(
  a: [number, number, number] | null,
  b: [number, number, number] | null,
): number {
  if (!a || !b) {
    return 0
  }
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

function isActiveBuildingColor(color: [number, number, number] | null): boolean {
  if (!color) {
    return false
  }
  return color[0] > 190 && color[1] > 80 && color[1] < 190 && color[2] < 90
}

function buildingKey(building: Pick<NativeBuilding, 'id' | 'lng' | 'lat'>): string {
  return building.id || `${building.lng.toFixed(5)},${building.lat.toFixed(5)}`
}

const DEFAULT_LAYERS: LayerVisibility = {
  district: true,
  grids: true,
  gridLabels: true,
  buildings: true,
  buildingLabels: true,
  residence: true,
  personnel: true,
}

export function useCommunityMap() {
  const containerRef = ref<HTMLDivElement | null>(null)
  const buildingInfoRef = ref<HTMLDivElement | null>(null)
  const loading = ref(true)
  const errorMessage = ref('')
  const mode = ref<MapMode>('idle')
  const is3D = ref(true)
  const grids = ref<GridRecord[]>(loadStoredGrids())
  const selectedGridId = ref<string | null>(grids.value[0]?.id ?? null)
  const selectedBuilding = ref<NativeBuilding | null>(null)
  const activeBuildingPath = ref<LngLatTuple[] | null>(null)
  const clickedBuildings = ref<NativeBuilding[]>([])
  const pendingName = ref('')
  const namingVisible = ref(false)
  const buildingFormVisible = ref(false)
  const buildingFormTab = ref<BuildingFormTab>('building')
  const layers = ref<LayerVisibility>({ ...DEFAULT_LAYERS })
  const currentCenter = ref<LngLatTuple>(MAP_CENTER)
  const hint = ref('三维用于展示浏览，切换二维后可标注网格和楼栋')
  const districts = ref<AdminDistrict[]>([])
  const selectedDistrictId = ref<string | null>(null)
  const cityBoundaryPolygons: AMapOverlay[] = []
  const searchKeyword = ref('')
  const searchTips = ref<SearchTip[]>([])
  const searchOpen = ref(false)
  const searching = ref(false)

  const mapRef = shallowRef<any>(null)
  const amapRef = shallowRef<any>(null)
  const mouseToolRef = shallowRef<any>(null)
  const editorRef = shallowRef<any>(null)
  const geocoderRef = shallowRef<any>(null)
  const autoCompleteRef = shallowRef<any>(null)
  const placeSearchRef = shallowRef<any>(null)
  const buildingLayerRef = shallowRef<any>(null)
  const pendingPolygonRef = shallowRef<any>(null)
  const markerRef = shallowRef<any>(null)
  const locationMarkerRef = shallowRef<any>(null)
  const searchMarkerRef = shallowRef<any>(null)
  const buildingInfoWindowRef = shallowRef<any>(null)
  const gridOverlays = new Map<string, GridOverlay>()
  const districtOverlays: AMapOverlay[] = []
  const buildingArchives = loadBuildingArchives()
  const annotatedBuildings = ref<NativeBuilding[]>(Object.values(buildingArchives).map(cloneBuilding))
  const buildingLabelMarkers = new Map<string, AMapOverlay>()
  let hotspotClicked = false
  let searchTimer = 0
  let clickToken = 0
  let activateToken = 0
  let keep3DTimer = 0

  const selectedGrid = computed<GridView | null>(() => {
    const grid = grids.value.find((item) => item.id === selectedGridId.value)
    if (!grid) {
      return null
    }
    return {
      ...grid,
      area: calcArea(grid.path),
    }
  })

  const gridViews = computed<GridView[]>(() =>
    grids.value.map((grid) => ({
      ...grid,
      area: calcArea(grid.path),
    })),
  )

  const buildingFormEditable = computed(() => !is3D.value)

  const displayStats = computed(() => {
    const buildings = annotatedBuildings.value
    const gridStats: GridDisplayStat[] = gridViews.value.map((grid) => {
      const members = buildings.filter((building) => building.gridName === grid.name)
      return {
        id: grid.id,
        name: grid.name,
        color: grid.color,
        buildings: members.length,
        residents: members.reduce((sum, building) => sum + residentCount(building), 0),
      }
    })
    const maxResidents = Math.max(1, ...gridStats.map((item) => item.residents))
    return {
      buildingCount: buildings.length,
      residentCount: buildings.reduce((sum, building) => sum + residentCount(building), 0),
      occupiedFloors: buildings.reduce((sum, building) => sum + occupiedFloorCount(building), 0),
      gridStats,
      maxResidents,
    }
  })

  function persistGrids() {
    localStorage.setItem(GRID_STORAGE_KEY, JSON.stringify(grids.value))
  }

  function persistBuildings() {
    localStorage.setItem(BUILDING_STORAGE_KEY, JSON.stringify(buildingArchives))
    annotatedBuildings.value = Object.values(buildingArchives).map(cloneBuilding)
  }

  function plainPath(path: LngLatTuple[]): LngLatTuple[] {
    return path.map((point) => [Number(point[0]), Number(point[1])])
  }

  function calcArea(path: LngLatTuple[]): number {
    const amap = amapRef.value
    if (!amap || path.length < 3) {
      return 0
    }
    return Math.abs(amap.GeometryUtil.ringArea(plainPath(path)))
  }

  function pointInGrid(point: LngLatTuple, grid: GridRecord): boolean {
    const amap = amapRef.value
    if (!amap || grid.path.length < 3) {
      return false
    }
    return amap.GeometryUtil.isPointInRing([point[0], point[1]], plainPath(grid.path))
  }

  function findGridByPoint(point: LngLatTuple): GridRecord | null {
    return [...grids.value].reverse().find((grid) => pointInGrid(point, grid)) ?? null
  }

  function nextGridColor(): string {
    return GRID_COLORS[grids.value.length % GRID_COLORS.length]
  }

  function styleGrid(polygon: AMapOverlay, color: string, selected: boolean) {
    polygon.setOptions({
      strokeColor: color,
      fillColor: color,
      strokeWeight: selected ? 4 : 2,
      strokeOpacity: 0.95,
      fillOpacity: selected ? 0.16 : 0.08,
    })
  }

  function refreshGridStyles() {
    for (const overlay of gridOverlays.values()) {
      styleGrid(overlay.polygon, overlay.record.color, overlay.record.id === selectedGridId.value)
    }
  }

  function applyBuildingStyles() {
    const layer = buildingLayerRef.value
    if (!layer) {
      return
    }

    const selectedId = selectedGridId.value
    layer.setStyle({
      hideWithoutStyle: false,
      areas: [
        {
          rejectTexture: true,
          visible: true,
          color1: hexToBuildingColor('#d7e6f0', true),
          color2: hexToBuildingColor('#9fb7c9', false),
          path: plainPath(XIMEN_BOUNDARY),
        },
        ...grids.value.map((grid) => {
          const selected = grid.id === selectedId
          return {
            rejectTexture: true,
            visible: true,
            color1: hexToBuildingColor(grid.color, true),
            color2: hexToBuildingColor(selected ? '#f59e0b' : grid.color, false),
            path: plainPath(grid.path),
          }
        }),
        ...(activeBuildingPath.value
          ? [
              {
                rejectTexture: true,
                visible: true,
                color1: hexToBuildingColor(ACTIVE_BUILDING_ROOF, true),
                color2: hexToBuildingColor(ACTIVE_BUILDING_WALL, false),
                path: plainPath(activeBuildingPath.value),
              },
            ]
          : []),
      ],
    })
  }

  function clearActiveBuilding() {
    activateToken += 1
    activeBuildingPath.value = null
    applyBuildingStyles()
  }

  function findBuildingAnchorPoint(
    pixel: HotspotEvent['pixel'] | null | undefined,
    fallback: LngLatTuple,
  ): LngLatTuple {
    const map = mapRef.value
    if (!map || !pixel) {
      return fallback
    }

    const seed = readMapPixel(map, pixel)
    const x = typeof pixel.getX === 'function' ? pixel.getX() : Number(pixel.x)
    const y = typeof pixel.getY === 'function' ? pixel.getY() : Number(pixel.y)
    if (!seed || !Number.isFinite(x) || !Number.isFinite(y)) {
      return fallback
    }

    let anchorY = y
    for (let nextY = y + 2; nextY <= y + 90; nextY += 2) {
      const color = readMapPixel(map, { x, y: nextY })
      if (!color || colorDistance(color, seed) > 58) {
        break
      }
      anchorY = nextY
    }

    const lnglat = map.containerToLngLat([x, anchorY])
    return lnglat ? toLngLatTuple(lnglat) : fallback
  }

  async function activateBuildingModel(
    building: NativeBuilding,
    pixel?: HotspotEvent['pixel'] | null,
  ) {
    const token = ++activateToken
    const center = findBuildingAnchorPoint(pixel, [building.lng, building.lat])
    for (const delta of BUILDING_HIGHLIGHT_DELTAS) {
      if (token !== activateToken) {
        return
      }
      activeBuildingPath.value = squareAround(center, delta)
      applyBuildingStyles()
      await waitForMapPaint()
      await waitForMapPaint()
      await new Promise((resolve) => window.setTimeout(resolve, 280))
      if (!pixel || isActiveBuildingColor(readMapPixel(mapRef.value, pixel))) {
        return
      }
    }
  }

  function createGridLabel(record: GridRecord): AMapOverlay {
    const amap = amapRef.value
    const center = ringCentroid(record.path)
    return new amap.Text({
      text: record.name,
      position: center ?? record.path[0],
      anchor: 'center',
      zIndex: 60,
      style: {
        padding: '3px 8px',
        'border-radius': '999px',
        'background-color': 'rgba(15, 23, 42, 0.82)',
        border: `1px solid ${record.color}`,
        color: '#f8fafc',
        'font-size': '12px',
        'font-weight': '600',
      },
    })
  }

  function createGridOverlay(record: GridRecord): GridOverlay {
    const amap = amapRef.value
    const map = mapRef.value
    if (!amap || !map) {
      throw new Error('地图尚未初始化')
    }

    const polygon = new amap.Polygon({
      path: record.path,
      strokeColor: record.color,
      strokeWeight: 2,
      strokeOpacity: 0.95,
      fillColor: record.color,
      fillOpacity: 0.08,
      zIndex: 20,
      bubble: true,
      cursor: 'pointer',
      extData: { type: 'grid', id: record.id },
    })
    const label = createGridLabel(record)
    map.add(polygon)
    map.add(label)
    const overlay = { record, polygon, label }
    gridOverlays.set(record.id, overlay)
    applyGridDisplay()
    return overlay
  }

  function renderStoredGrids() {
    for (const grid of grids.value) {
      createGridOverlay(grid)
    }
    refreshGridStyles()
    applyBuildingStyles()
    applyDisplayState()
  }

  function mergeArchive(building: NativeBuilding): NativeBuilding {
    const saved =
      buildingArchives[buildingKey(building)] ||
      Object.values(buildingArchives).find(
        (item) =>
          item.name === building.name ||
          (Math.abs(item.lng - building.lng) < 0.00018 && Math.abs(item.lat - building.lat) < 0.00018),
      )
    const base = normalizeBuilding(building) ?? {
      ...building,
      floors: createDefaultFloors(),
      residents: [],
    }
    if (!saved) {
      return {
        ...base,
        floors: base.floors.length > 0 ? base.floors : createDefaultFloors(),
        residents: base.residents ?? [],
      }
    }
    const savedName = String(saved.name || '').trim()
    const nextName =
      savedName && savedName !== '未命名楼栋' ? savedName : base.name || savedName || '未命名楼栋'
    return {
      ...base,
      id: saved.id || base.id,
      name: nextName,
      floors: saved.floors?.length ? saved.floors.map((item) => ({ ...item })) : createDefaultFloors(),
      residents: saved.residents?.map((item) => ({ ...item })) ?? [],
    }
  }

  function setOverlayVisible(overlay: AMapOverlay, visible: boolean) {
    if (!overlay) {
      return
    }
    if (visible) {
      overlay.show?.()
    } else {
      overlay.hide?.()
    }
  }

  function applyGridDisplay() {
    const showGrids = !is3D.value && layers.value.grids
    const showLabels = showGrids && layers.value.gridLabels
    for (const overlay of gridOverlays.values()) {
      setOverlayVisible(overlay.polygon, showGrids)
      setOverlayVisible(overlay.label, showLabels)
    }
  }

  function clearBuildingLabels() {
    for (const marker of buildingLabelMarkers.values()) {
      marker.setMap?.(null)
    }
    buildingLabelMarkers.clear()
  }

  function refreshBuildingLabels() {
    const amap = amapRef.value
    const map = mapRef.value
    clearBuildingLabels()
    if (!amap || !map || !layers.value.buildingLabels) {
      return
    }

    for (const building of annotatedBuildings.value) {
      const labelHtml = buildingLabelText(building, {
        residence: layers.value.residence,
        personnel: layers.value.personnel,
      })
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>')
      const marker = new amap.Marker({
        position: [building.lng, building.lat],
        anchor: 'bottom-center',
        offset: new amap.Pixel(0, 0),
        zIndex: 90,
        content: `<div class="map-building-callout"><div class="map-building-label">${labelHtml}</div><span class="map-building-stem"></span><i class="map-building-arrow"></i></div>`,
      })
      marker.on('click', () => {
        selectBuilding(building.id)
      })
      map.add(marker)
      buildingLabelMarkers.set(building.id, marker)
    }
  }

  function applyDisplayState() {
    const layer = buildingLayerRef.value
    if (layer) {
      if (layers.value.buildings) {
        layer.show?.()
      } else {
        layer.hide?.()
      }
    }
    for (const overlay of districtOverlays) {
      setOverlayVisible(overlay, layers.value.district)
    }
    applyGridDisplay()
    refreshBuildingLabels()
  }

  function setLayerVisible(key: LayerKey, visible: boolean) {
    layers.value = {
      ...layers.value,
      [key]: visible,
    }
    applyDisplayState()
  }

  function markBuilding(building: NativeBuilding) {
    const amap = amapRef.value
    const map = mapRef.value
    if (!amap || !map) {
      return
    }
    if (markerRef.value) {
      markerRef.value.setMap(null)
    }
    markerRef.value = new amap.Marker({
      position: [building.lng, building.lat],
      anchor: 'bottom-center',
    })
    map.add(markerRef.value)
  }

  function closeBuildingInfoWindow() {
    buildingInfoWindowRef.value?.close()
  }

  function hideBuildingForm() {
    buildingFormVisible.value = false
    closeBuildingInfoWindow()
  }

  async function openBuildingInfoWindow(building: NativeBuilding) {
    const amap = amapRef.value
    const map = mapRef.value
    if (!amap || !map) {
      return
    }

    buildingFormVisible.value = true
    await nextTick()
    const content = buildingInfoRef.value
    if (!content) {
      return
    }

    if (!buildingInfoWindowRef.value) {
      buildingInfoWindowRef.value = new amap.InfoWindow({
        isCustom: true,
        autoMove: true,
        closeWhenClickMap: false,
        offset: new amap.Pixel(0, -28),
        content,
      })
    } else {
      buildingInfoWindowRef.value.setContent(content)
    }

    buildingInfoWindowRef.value.open(map, [building.lng, building.lat])
  }

  function rememberBuilding(building: NativeBuilding, pixel?: HotspotEvent['pixel'] | null) {
    const merged = mergeArchive(building)
    selectedBuilding.value = merged
    clickedBuildings.value = [
      merged,
      ...clickedBuildings.value.filter((item) => item.id !== merged.id),
    ].slice(0, 8)
    const grid = findGridByPoint([merged.lng, merged.lat])
    if (grid) {
      selectedGridId.value = grid.id
      refreshGridStyles()
    }
    void activateBuildingModel(merged, pixel)
    markBuilding(merged)
    buildingFormTab.value = 'building'
    void openBuildingInfoWindow(merged)
    hint.value = is3D.value
      ? `正在浏览楼栋「${merged.name}」`
      : `已选中楼栋「${merged.name}」，请标注居住和人员信息`
  }

  function resolveBuildingName(
    labelName: string | undefined,
    hotspotName: string | undefined,
    geocodeBuilding: string | undefined,
    poiName: string | undefined,
    aoiName: string | undefined,
  ): string {
    const candidates = [labelName, hotspotName, geocodeBuilding, poiName]
    const numbered = candidates.find((name) => isBuildingNumberName(name))
    if (numbered) {
      return numbered.trim()
    }
    return (
      hotspotName?.trim() ||
      geocodeBuilding?.trim() ||
      aoiName?.trim() ||
      poiName?.trim() ||
      '未命名楼栋'
    )
  }

  function identifyBuilding(point: LngLatTuple, hotspot?: HotspotEvent, pixel?: HotspotEvent['pixel']) {
    const geocoder = geocoderRef.value
    const fallbackGrid = findGridByPoint(point)
    const map = mapRef.value
    const clickPixel =
      pixel ||
      (map
        ? map.lngLatToContainer(point)
        : null)
    const nearbyLabel = findNearbyBuildingLabel(map, clickPixel)
    const fallback: NativeBuilding = {
      id: hotspot?.id || `${point[0].toFixed(5)},${point[1].toFixed(5)}`,
      name: resolveBuildingName(nearbyLabel?.name, hotspot?.name, undefined, undefined, undefined),
      address: '',
      type: '楼栋',
      lng: point[0],
      lat: point[1],
      gridName: fallbackGrid?.name ?? '未划入网格',
      floors: createDefaultFloors(),
      residents: [],
    }

    if (!geocoder) {
      rememberBuilding(fallback, clickPixel)
      return
    }

    geocoder.getAddress(point, (status: string, result: any) => {
      if (status !== 'complete' || !result?.regeocode) {
        rememberBuilding(fallback, clickPixel)
        return
      }

      const regeocode = result.regeocode
      const poi = Array.isArray(regeocode.pois) ? regeocode.pois[0] : null
      const poiDistance = Number(poi?.distance)
      const nearbyPoi = Number.isFinite(poiDistance) && poiDistance <= 25 ? poi : null
      const aoi = Array.isArray(regeocode.aois) ? regeocode.aois[0] : null
      const buildingName = resolveBuildingName(
        nearbyLabel?.name,
        hotspot?.name,
        regeocode.addressComponent?.building,
        nearbyPoi?.name,
        aoi?.name,
      )

      rememberBuilding({
        id: hotspot?.id || nearbyPoi?.id || fallback.id,
        name: buildingName,
        address: regeocode.formattedAddress || nearbyPoi?.address || '',
        type: nearbyPoi?.type || '楼栋',
        lng: point[0],
        lat: point[1],
        gridName: fallbackGrid?.name ?? '未划入网格',
        floors: createDefaultFloors(),
        residents: [],
      }, clickPixel)
    })
  }

  async function handleBuildingPick(event: MapClickEvent, hotspot?: HotspotEvent) {
    if (mode.value !== 'idle' || !event.lnglat) {
      return
    }

    const token = ++clickToken
    const map = mapRef.value
    const pixel =
      event.pixel ||
      (map && event.lnglat
        ? map.lngLatToContainer(toLngLatTuple(event.lnglat))
        : null)
    const point = toLngLatTuple(event.lnglat)
    const hit = await isNativeBuildingHit(map, buildingLayerRef.value, pixel)
    if (token !== clickToken) {
      return
    }
    if (!hit) {
      hideBuildingForm()
      selectedBuilding.value = null
      clearActiveBuilding()
      hint.value = is3D.value ? '三维浏览中，点击楼栋可查看标注信息' : '请点击楼栋后再标注居住和人员信息'
      return
    }

    identifyBuilding(point, hotspot, pixel)
  }

  function handleHotspotClick(event: HotspotEvent) {
    if (mode.value !== 'idle' || !event.lnglat) {
      return
    }
    hotspotClicked = true
    closeSearchTips()
    void handleBuildingPick(event, event)
  }

  function handleMapClick(event: MapClickEvent) {
    if (mode.value !== 'idle' || !event.lnglat) {
      return
    }
    closeSearchTips()
    if (hotspotClicked) {
      hotspotClicked = false
      return
    }

    void handleBuildingPick(event)
  }

  function toSearchTip(item: any): SearchTip | null {
    const name = String(item?.name || '').trim()
    if (!name) {
      return null
    }
    const location = item?.location
    const lng = Number(location?.lng ?? location?.[0])
    const lat = Number(location?.lat ?? location?.[1])
    return {
      id: String(item.id || `${name}-${item.district || ''}`),
      name,
      district: String(item.district || item.cityname || ''),
      address: String(item.address || ''),
      location: Number.isFinite(lng) && Number.isFinite(lat) ? [lng, lat] : null,
    }
  }

  function closeSearchTips() {
    searchOpen.value = false
  }

  function markSearchResult(point: LngLatTuple, title: string) {
    const amap = amapRef.value
    const map = mapRef.value
    if (!amap || !map) {
      return
    }
    if (searchMarkerRef.value) {
      searchMarkerRef.value.setMap(null)
    }
    searchMarkerRef.value = new amap.Marker({
      position: point,
      anchor: 'bottom-center',
      title,
    })
    map.add(searchMarkerRef.value)
  }

  function flyToSearchResult(tip: SearchTip) {
    if (!tip.location) {
      return
    }
    const map = mapRef.value
    if (!map) {
      return
    }
    searchKeyword.value = tip.name
    searchOpen.value = false
    hideBuildingForm()
    map.setZoomAndCenter(clampZoom(Math.max(MAP_ZOOM, 17.2)), tip.location)
    applyViewMode()
    markSearchResult(tip.location, tip.name)
    hint.value = is3D.value
      ? `已定位到「${tip.name}」，可点击楼栋浏览标注`
      : `已定位到「${tip.name}」，点击楼栋可标注信息`
  }

  function querySearchTips(keyword: string) {
    const autoComplete = autoCompleteRef.value
    if (!autoComplete || !keyword) {
      searchTips.value = []
      searchOpen.value = false
      return
    }

    autoComplete.search(keyword, (status: string, result: any) => {
      if (searchKeyword.value.trim() !== keyword) {
        return
      }
      const tips = Array.isArray(result?.tips)
        ? result.tips.map(toSearchTip).filter((item: SearchTip | null): item is SearchTip => !!item)
        : []
      searchTips.value = tips.slice(0, 8)
      searchOpen.value = tips.length > 0
      if (status !== 'complete' && tips.length === 0) {
        hint.value = '没有找到匹配地点'
      }
    })
  }

  function onSearchInput() {
    window.clearTimeout(searchTimer)
    const keyword = searchKeyword.value.trim()
    if (!keyword) {
      searchTips.value = []
      searchOpen.value = false
      return
    }
    searchTimer = window.setTimeout(() => {
      querySearchTips(keyword)
    }, 220)
  }

  function chooseSearchTip(tip: SearchTip) {
    if (tip.location) {
      flyToSearchResult(tip)
      return
    }
    searchKeyword.value = tip.name
    submitSearch()
  }

  function submitSearch() {
    const keyword = searchKeyword.value.trim()
    const placeSearch = placeSearchRef.value
    if (!keyword || !placeSearch) {
      return
    }

    searching.value = true
    searchOpen.value = false
    placeSearch.search(keyword, (status: string, result: any) => {
      searching.value = false
      const pois = Array.isArray(result?.poiList?.pois) ? result.poiList.pois : []
      const first = pois.map(toSearchTip).find((item: SearchTip | null): item is SearchTip => !!item?.location)
      if (status === 'complete' && first) {
        flyToSearchResult(first)
        return
      }
      hint.value = `没有搜索到「${keyword}」`
    })
  }

  function selectBuilding(id: string) {
    if (mode.value !== 'idle') {
      return
    }
    const building =
      clickedBuildings.value.find((item) => item.id === id) ||
      annotatedBuildings.value.find((item) => item.id === id)
    if (!building) {
      return
    }
    rememberBuilding(building)
    mapRef.value?.setZoomAndCenter(clampZoom(Math.max(mapRef.value.getZoom(), 18)), [building.lng, building.lat])
    void activateBuildingModel(building)
  }

  function updateFloorCount(count: number) {
    const building = selectedBuilding.value
    if (!building || is3D.value) {
      return
    }
    const nextCount = Math.min(60, Math.max(1, Math.round(count) || 1))
    const existing = new Map(building.floors.map((item) => [item.floor, item.residence]))
    building.floors = Array.from({ length: nextCount }, (_, index) => {
      const floor = nextCount - index
      return {
        floor,
        residence: existing.get(floor) ?? '',
      }
    })
    building.residents = building.residents.filter((item) => item.floor <= nextCount)
  }

  function updateFloorContent(floor: number, residence: string) {
    const building = selectedBuilding.value
    if (!building || is3D.value) {
      return
    }
    const target = building.floors.find((item) => item.floor === floor)
    if (target) {
      target.residence = residence
    }
  }

  function addResident() {
    const building = selectedBuilding.value
    if (!building || is3D.value) {
      return
    }
    const topFloor = building.floors[0]?.floor ?? 1
    building.residents = [...building.residents, createResident(topFloor)]
  }

  function updateResident(id: string, patch: Partial<ResidentRecord>) {
    const building = selectedBuilding.value
    if (!building || is3D.value) {
      return
    }
    building.residents = building.residents.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    )
  }

  function removeResident(id: string) {
    const building = selectedBuilding.value
    if (!building || is3D.value) {
      return
    }
    building.residents = building.residents.filter((item) => item.id !== id)
  }

  function saveBuildingForm() {
    const building = selectedBuilding.value
    if (!building || is3D.value) {
      return
    }
    const saved = cloneBuilding({
      ...building,
      name: building.name.trim() || '未命名楼栋',
      gridName: findGridByPoint([building.lng, building.lat])?.name ?? building.gridName,
    })
    buildingArchives[buildingKey(saved)] = saved
    persistBuildings()
    selectedBuilding.value = cloneBuilding(saved)
    clickedBuildings.value = clickedBuildings.value.map((item) =>
      item.id === building.id ? cloneBuilding(saved) : item,
    )
    refreshBuildingLabels()
    hideBuildingForm()
    hint.value = `已保存「${saved.name}」的楼栋标注`
  }

  function closeBuildingForm() {
    hideBuildingForm()
  }

  function stopEditor() {
    editorRef.value?.close()
    editorRef.value = null
    if (mode.value === 'editing') {
      mode.value = 'idle'
    }
  }

  function startDraw() {
    const mouseTool = mouseToolRef.value
    if (!mouseTool) {
      return
    }
    if (is3D.value) {
      hint.value = '请先切换到二维，再标注社区网格'
      return
    }
    stopEditor()
    hideBuildingForm()
    mode.value = 'drawing'
    hint.value = '在地图上单击落点，双击结束绘制'
    mouseTool.polygon({
      strokeColor: nextGridColor(),
      strokeWeight: 2,
      fillColor: nextGridColor(),
      fillOpacity: 0.16,
      zIndex: 30,
    })
  }

  function cancelDraw() {
    mouseToolRef.value?.close(true)
    pendingPolygonRef.value = null
    namingVisible.value = false
    pendingName.value = ''
    mode.value = 'idle'
    hint.value = '已取消绘制'
  }

  function handleDrawComplete(event: { obj: AMapOverlay }) {
    mouseToolRef.value?.close(false)
    pendingPolygonRef.value = event.obj
    pendingName.value = `网格 ${grids.value.length + 1}`
    namingVisible.value = true
    hint.value = '请为新网格命名'
  }

  function confirmGridName() {
    const polygon = pendingPolygonRef.value
    const name = pendingName.value.trim()
    if (!polygon || !name) {
      return
    }

    const path = asPathTuples(polygon.getPath())
    polygon.setMap(null)
    if (!gridInsideXimen(path)) {
      namingVisible.value = false
      pendingName.value = ''
      pendingPolygonRef.value = null
      mode.value = 'idle'
      hint.value = '网格需要画在西门街道范围内'
      return
    }

    const record: GridRecord = {
      id: `grid-${Date.now()}`,
      name,
      color: nextGridColor(),
      path,
    }
    grids.value = [...grids.value, record]
    persistGrids()
    createGridOverlay(record)
    selectedGridId.value = record.id
    refreshGridStyles()
    applyBuildingStyles()
    pendingPolygonRef.value = null
    namingVisible.value = false
    pendingName.value = ''
    mode.value = 'idle'
    hint.value = `已保存网格「${name}」`
  }

  function discardPendingGrid() {
    pendingPolygonRef.value?.setMap(null)
    pendingPolygonRef.value = null
    namingVisible.value = false
    pendingName.value = ''
    mode.value = 'idle'
    hint.value = '已放弃本次绘制'
  }

  function startEdit() {
    const amap = amapRef.value
    const map = mapRef.value
    const gridId = selectedGridId.value
    if (is3D.value) {
      hint.value = '请先切换到二维，再编辑社区网格'
      return
    }
    if (!amap || !map || !gridId) {
      hint.value = '请先选择一个网格再编辑'
      return
    }
    const overlay = gridOverlays.get(gridId)
    if (!overlay) {
      return
    }

    mouseToolRef.value?.close(true)
    stopEditor()
    mode.value = 'editing'
    hint.value = `正在编辑「${overlay.record.name}」，拖动顶点后点击结束编辑`
    const editor = new amap.PolygonEditor(map, overlay.polygon)
    editor.open()
    editorRef.value = editor
  }

  function finishEdit() {
    const gridId = selectedGridId.value
    const overlay = gridId ? gridOverlays.get(gridId) : undefined
    editorRef.value?.close()
    editorRef.value = null
    mode.value = 'idle'

    if (!overlay) {
      return
    }

    const nextPath = asPathTuples(overlay.polygon.getPath())
    if (!gridInsideXimen(nextPath)) {
      overlay.polygon.setPath(overlay.record.path)
      hint.value = '网格需要保持在西门街道范围内'
      return
    }
    overlay.record.path = nextPath
    const center = ringCentroid(nextPath)
    if (center) {
      overlay.label.setPosition?.(center)
    }
    overlay.label.setText?.(overlay.record.name)
    grids.value = grids.value.map((grid) =>
      grid.id === overlay.record.id ? { ...overlay.record } : grid,
    )
    persistGrids()
    refreshGridStyles()
    applyBuildingStyles()
    applyGridDisplay()
    hint.value = `已保存「${overlay.record.name}」的范围`
  }

  function deleteSelectedGrid() {
    const gridId = selectedGridId.value
    if (!gridId) {
      hint.value = '请先选择要删除的网格'
      return
    }
    stopEditor()
    const overlay = gridOverlays.get(gridId)
    overlay?.polygon.setMap(null)
    overlay?.label.setMap(null)
    gridOverlays.delete(gridId)
    grids.value = grids.value.filter((grid) => grid.id !== gridId)
    persistGrids()
    selectedGridId.value = grids.value[0]?.id ?? null
    refreshGridStyles()
    applyBuildingStyles()
    hint.value = '网格已删除'
  }

  function selectGrid(id: string) {
    if (mode.value !== 'idle') {
      return
    }
    selectedGridId.value = id
    hideBuildingForm()
    refreshGridStyles()
    applyBuildingStyles()
    const overlay = gridOverlays.get(id)
    if (overlay && mapRef.value) {
      const path = plainPath(overlay.record.path)
      const lng = path.reduce((sum, point) => sum + point[0], 0) / path.length
      const lat = path.reduce((sum, point) => sum + point[1], 0) / path.length
      mapRef.value.setZoomAndCenter(clampZoom(Math.max(MAP_ZOOM, MAP_MIN_ZOOM)), [lng, lat])
      applyViewMode()
    }
    hint.value = `已选中网格「${overlay?.record.name ?? ''}」`
  }

  function currentMinZoom() {
    return is3D.value ? MAP_MIN_ZOOM : MAP_MIN_ZOOM_2D
  }

  function clampZoom(zoom: number) {
    return Math.min(MAP_MAX_ZOOM, Math.max(currentMinZoom(), zoom))
  }

  function keep3DView() {
    const map = mapRef.value
    if (!map) {
      return
    }
    const minZoom = currentMinZoom()
    if (map.getZoom() < minZoom) {
      map.setZoom(minZoom)
    }
    if (is3D.value) {
      if (map.getPitch() < MAP_MIN_PITCH) {
        map.setPitch(MAP_MIN_PITCH)
      }
    } else if (map.getPitch() > 1) {
      map.setPitch(0)
    }
  }

  function applyViewMode() {
    const map = mapRef.value
    if (!map) {
      return
    }
    map.setZooms([currentMinZoom(), MAP_MAX_ZOOM])
    if (is3D.value) {
      map.setStatus?.({ pitchEnable: true, rotateEnable: true })
      map.setPitch(MAP_PITCH)
      map.setRotation(MAP_ROTATION)
    } else {
      map.setStatus?.({ pitchEnable: false, rotateEnable: true })
      map.setPitch(0)
      map.setRotation(0)
    }
    keep3DView()
  }

  function toggleViewMode() {
    if (is3D.value === false && (mode.value === 'drawing' || mode.value === 'editing')) {
      hint.value = '请先结束当前网格标注，再切换三维浏览'
      return
    }
    if (!is3D.value) {
      stopEditor()
      mouseToolRef.value?.close(true)
      mode.value = 'idle'
    }
    is3D.value = !is3D.value
    hideBuildingForm()
    applyViewMode()
    applyDisplayState()
    hint.value = is3D.value
      ? '已切换到三维浏览，可查看楼栋和标注'
      : '已切换到二维标注，可绘制网格并填写楼栋信息'
  }

  function markCurrentLocation(point: LngLatTuple) {
    const amap = amapRef.value
    const map = mapRef.value
    if (!amap || !map) {
      return
    }
    if (locationMarkerRef.value) {
      locationMarkerRef.value.setMap(null)
    }
    locationMarkerRef.value = new amap.Marker({
      position: point,
      anchor: 'bottom-center',
      title: MAP_REGION_NAME,
    })
    map.add(locationMarkerRef.value)
  }

  function moveToLocation(point: LngLatTuple) {
    currentCenter.value = point
    const map = mapRef.value
    if (!map) {
      return
    }
    map.setZoomAndCenter(clampZoom(MAP_ZOOM), point)
    applyViewMode()
    markCurrentLocation(point)
  }

  function locateAndCenter() {
    moveToLocation(MAP_CENTER)
    hint.value = is3D.value
      ? `已定位到${MAP_REGION_NAME}，三维用于展示浏览`
      : `已定位到${MAP_REGION_NAME}，二维可标注网格和楼栋`
  }

  function resetView() {
    locateAndCenter()
  }

  function clearDistrictOverlays() {
    for (const overlay of districtOverlays) {
      overlay.setMap?.(null)
    }
    districtOverlays.length = 0
    cityBoundaryPolygons.length = 0
  }

  function drawDistrictBoundaries(
    boundaries: unknown,
    options: { color: string; weight: number; fillOpacity: number; zIndex: number },
  ) {
    const amap = amapRef.value
    const map = mapRef.value
    if (!amap || !map || !Array.isArray(boundaries)) {
      return [] as LngLatTuple[][]
    }

    const rings: LngLatTuple[][] = []
    for (const boundary of boundaries) {
      const path = toLngLatPath(boundary)
      if (path.length < 3) {
        continue
      }
      rings.push(path)
      const polygon = new amap.Polygon({
        path,
        strokeColor: options.color,
        strokeWeight: options.weight,
        strokeOpacity: 0.95,
        fillColor: options.color,
        fillOpacity: options.fillOpacity,
        zIndex: options.zIndex,
        bubble: true,
        clickable: false,
      })
      map.add(polygon)
      districtOverlays.push(polygon)
      if (options.zIndex === 8) {
        cityBoundaryPolygons.push(polygon)
      }
    }
    return rings
  }

  function drawBoundaryEmphasis() {
    const amap = amapRef.value
    const map = mapRef.value
    if (!amap || !map) {
      return
    }

    const path = plainPath(XIMEN_BOUNDARY)
    const halo = new amap.Polyline({
      path,
      strokeColor: '#f8fafc',
      strokeWeight: 10,
      strokeOpacity: 0.95,
      lineJoin: 'round',
      lineCap: 'round',
      zIndex: 50,
      bubble: true,
      clickable: false,
    })
    const line = new amap.Polyline({
      path,
      strokeColor: '#0284c7',
      strokeWeight: 5,
      strokeOpacity: 1,
      lineJoin: 'round',
      lineCap: 'round',
      zIndex: 51,
      bubble: true,
      clickable: false,
    })
    map.add(halo)
    map.add(line)
    districtOverlays.push(halo, line)
  }

  function drawDistrictLabel(name: string, center: LngLatTuple | null) {
    const amap = amapRef.value
    const map = mapRef.value
    if (!amap || !map || !center) {
      return
    }
    const label = new amap.Text({
      text: name,
      position: center,
      anchor: 'center',
      clickable: false,
      style: {
        padding: '2px 6px',
        'border-radius': '8px',
        'background-color': 'rgba(15, 23, 42, 0.72)',
        border: '1px solid rgba(125, 211, 252, 0.45)',
        color: '#e2e8f0',
        'font-size': '12px',
      },
    })
    map.add(label)
    districtOverlays.push(label)
  }

  function loadXimenDistrict() {
    const map = mapRef.value
    if (!map) {
      return
    }

    clearDistrictOverlays()
    const rings = drawDistrictBoundaries([XIMEN_BOUNDARY], {
      color: '#38bdf8',
      weight: 0,
      fillOpacity: 0.03,
      zIndex: 8,
    })
    if (rings.length > 0) {
      drawBoundaryEmphasis()
    }

    const district: AdminDistrict = {
      id: `${XIMEN_ADCODE}-${MAP_REGION_NAME}`,
      adcode: XIMEN_ADCODE,
      name: MAP_REGION_NAME,
      level: 'street',
      center: MAP_CENTER,
    }
    drawDistrictLabel(district.name, district.center)
    districts.value = [district]
    selectedDistrictId.value = district.id
    applyDisplayState()
    hint.value = is3D.value ? '已显示西门街道，当前为三维浏览' : '已显示西门街道，当前为二维标注'
  }

  function showXimenDistrict() {
    const map = mapRef.value
    if (!map || cityBoundaryPolygons.length === 0) {
      return
    }
    map.setZoom(clampZoom(map.getZoom()))
    applyViewMode()
    hint.value = is3D.value ? '已保持三维视角显示西门街道' : '已显示西门街道范围'
  }

  function selectDistrict(id: string) {
    const district = districts.value.find((item) => item.id === id)
    if (!district) {
      return
    }
    selectedDistrictId.value = id
    hideBuildingForm()
    if (district.center && mapRef.value) {
      mapRef.value.setZoomAndCenter(clampZoom(mapRef.value.getZoom()), district.center)
      applyViewMode()
    }
    hint.value = `已选中西门街道行政区划「${district.name}」`
  }

  function restoreDemo() {
    stopEditor()
    mouseToolRef.value?.close(true)
    for (const overlay of gridOverlays.values()) {
      overlay.polygon.setMap(null)
      overlay.label.setMap(null)
    }
    gridOverlays.clear()
    grids.value = cloneDefaultGrids()
    persistGrids()
    const defaults = archivesFromList(cloneDefaultBuildings())
    for (const key of Object.keys(buildingArchives)) {
      delete buildingArchives[key]
    }
    Object.assign(buildingArchives, defaults)
    persistBuildings()
    selectedGridId.value = grids.value[0]?.id ?? null
    selectedBuilding.value = null
    clickedBuildings.value = []
    hideBuildingForm()
    renderStoredGrids()
    locateAndCenter()
    hint.value = '已恢复西门街道示例网格和楼栋标注'
  }

  async function initMap() {
    if (!containerRef.value) {
      return
    }

    loading.value = true
    errorMessage.value = ''

    try {
      const amap = await loadAMap([
        'AMap.Scale',
        'AMap.ToolBar',
        'AMap.ControlBar',
        'AMap.MouseTool',
        'AMap.PolygonEditor',
        'AMap.Geocoder',
        'AMap.AutoComplete',
        'AMap.PlaceSearch',
      ])
      amapRef.value = amap

      const center = MAP_CENTER
      currentCenter.value = center

      const buildingLayer = new amap.Buildings({
        zooms: [MAP_MIN_ZOOM_2D, MAP_MAX_ZOOM],
        zIndex: 12,
        heightFactor: 1.4,
        wallColor: '#9fb7c9',
        roofColor: '#d7e6f0',
      })

      const map = new amap.Map(containerRef.value, {
        viewMode: '3D',
        zoom: MAP_ZOOM,
        zooms: [MAP_MIN_ZOOM, MAP_MAX_ZOOM],
        center,
        pitch: MAP_PITCH,
        rotation: MAP_ROTATION,
        pitchEnable: true,
        rotateEnable: true,
        showBuildingBlock: false,
        showIndoorMap: false,
        isHotspot: true,
        features: ['bg', 'road', 'point'],
        mapStyle: 'amap://styles/normal',
        layers: [amap.createDefaultLayer(), buildingLayer],
      })

      map.addControl(new amap.Scale())
      map.addControl(new amap.ToolBar({ position: { left: '160px', bottom: '24px' } }))
      map.addControl(new amap.ControlBar({ position: { left: '160px', top: '120px' } }))

      const mouseTool = new amap.MouseTool(map)
      mouseTool.on('draw', handleDrawComplete)

      map.on('hotspotclick', handleHotspotClick)
      map.on('click', handleMapClick)
      map.on('zoomend', keep3DView)
      map.on('moveend', keep3DView)
      map.on('mouseup', keep3DView)
      map.on('touchend', keep3DView)
      window.clearInterval(keep3DTimer)
      keep3DTimer = window.setInterval(keep3DView, 160)
      map.on('complete', () => {
        applyViewMode()
        applyBuildingStyles()
      })

      mapRef.value = map
      mouseToolRef.value = mouseTool
      geocoderRef.value = new amap.Geocoder({ radius: 30 })
      autoCompleteRef.value = new amap.AutoComplete({
        city: '凯里',
        citylimit: true,
      })
      placeSearchRef.value = new amap.PlaceSearch({
        city: '凯里',
        citylimit: true,
        pageSize: 8,
        pageIndex: 1,
      })
      buildingLayerRef.value = buildingLayer

      renderStoredGrids()
      markCurrentLocation(center)
      applyViewMode()
      loading.value = false
      hint.value = `已定位到${MAP_REGION_NAME}，正在加载行政区划`
      loadXimenDistrict()
    } catch (error) {
      loading.value = false
      errorMessage.value = error instanceof Error ? error.message : '地图加载失败'
    }
  }

  function destroyMap() {
    stopEditor()
    mouseToolRef.value?.close(true)
    markerRef.value?.setMap(null)
    locationMarkerRef.value?.setMap(null)
    searchMarkerRef.value?.setMap(null)
    closeBuildingInfoWindow()
    buildingInfoWindowRef.value = null
    clearBuildingLabels()
    mapRef.value?.destroy()
    mapRef.value = null
    mouseToolRef.value = null
    geocoderRef.value = null
    autoCompleteRef.value = null
    placeSearchRef.value = null
    buildingLayerRef.value = null
    searchMarkerRef.value = null
    window.clearTimeout(searchTimer)
    window.clearInterval(keep3DTimer)
    keep3DTimer = 0
    gridOverlays.clear()
    districtOverlays.length = 0
  }

  onUnmounted(() => {
    destroyMap()
  })

  return {
    containerRef,
    buildingInfoRef,
    loading,
    errorMessage,
    mode,
    is3D,
    grids: gridViews,
    selectedGrid,
    selectedBuilding,
    selectedGridId,
    clickedBuildings,
    annotatedBuildings,
    pendingName,
    namingVisible,
    buildingFormVisible,
    buildingFormTab,
    buildingFormEditable,
    layers,
    displayStats,
    hint,
    searchKeyword,
    searchTips,
    searchOpen,
    searching,
    districts,
    selectedDistrictId,
    initMap,
    selectDistrict,
    showXimenDistrict,
    onSearchInput,
    submitSearch,
    chooseSearchTip,
    closeSearchTips,
    startDraw,
    cancelDraw,
    confirmGridName,
    discardPendingGrid,
    startEdit,
    finishEdit,
    deleteSelectedGrid,
    selectGrid,
    selectBuilding,
    resetView,
    toggleViewMode,
    restoreDemo,
    locateAndCenter,
    updateFloorCount,
    updateFloorContent,
    addResident,
    updateResident,
    removeResident,
    setLayerVisible,
    saveBuildingForm,
    closeBuildingForm,
  }
}
