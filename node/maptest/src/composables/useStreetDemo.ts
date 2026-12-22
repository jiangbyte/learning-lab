import { computed, nextTick, onUnmounted, ref, shallowRef } from 'vue'
import { MAP_CENTER, MAP_MAX_ZOOM, MAP_PITCH, MAP_REGION_NAME, MAP_ROTATION, XIMEN_BOUNDARY } from '../data/community'
import { createDemoArchive, roomLabel, STREET_STORAGE_KEY } from '../data/streetDemo'
import type { LngLatTuple } from '../types/community'
import type {
  BoxRecord,
  CommunityRecord,
  DrillLevel,
  GridRecord,
  GridStats,
  HouseRecord,
  PersonRecord,
  SearchHit,
  SpecialTag,
  StreetArchive,
} from '../types/street'
import { loadAMap } from '../utils/amapLoader'
import { isNativeBuildingHit } from '../utils/buildingHit'
import { pointInRing, ringCentroid, squareAround, toLngLatTuple } from '../utils/geo'
import { readImageFile } from '../utils/photo'
import { downloadSpecialPeopleWord } from '../utils/wordExport'

type AMapOverlay = any

const STYLE_COLORS: Record<HouseRecord['style'], { roof: string; wall: string }> = {
  highrise: { roof: '#93c5fd', wall: '#3b82f6' },
  villa: { roof: '#86efac', wall: '#16a34a' },
  selfBuilt: { roof: '#fdba74', wall: '#c2410c' },
}

function hexToBuildingColor(hex: string, roof: boolean): string {
  return `${roof ? 'cc' : 'ee'}${hex.replace('#', '')}`
}

function loadArchive(): StreetArchive {
  try {
    const raw = localStorage.getItem(STREET_STORAGE_KEY)
    if (!raw) {
      return createDemoArchive()
    }
    const parsed = JSON.parse(raw) as StreetArchive
    if (!parsed?.communities?.length || !parsed?.houses?.length) {
      return createDemoArchive()
    }
    return parsed
  } catch {
    return createDemoArchive()
  }
}

function distanceMeters(a: LngLatTuple, b: LngLatTuple): number {
  const dx = (a[0] - b[0]) * 96000
  const dy = (a[1] - b[1]) * 111000
  return Math.hypot(dx, dy)
}

export function useStreetDemo() {
  const containerRef = ref<HTMLDivElement | null>(null)
  const infoRef = ref<HTMLDivElement | null>(null)
  const loading = ref(true)
  const errorMessage = ref('')
  const hint = ref('三维展示西门街道，点击社区可下钻到网格')
  const is3D = ref(true)
  const drillLevel = ref<DrillLevel>('street')
  const archive = ref<StreetArchive>(loadArchive())
  const selectedCommunityId = ref<string | null>(null)
  const selectedGridId = ref<string | null>(null)
  const selectedBoxId = ref<string | null>(null)
  const selectedHouseId = ref<string | null>(null)
  const selectedRoomId = ref<string | null>(null)
  const infoVisible = ref(false)
  const searchKeyword = ref('')
  const searchHits = ref<SearchHit[]>([])
  const searchOpen = ref(false)
  const searching = ref(false)
  const nearbyHouseIds = ref<string[]>([])
  const locatedPoint = ref<LngLatTuple | null>(null)
  const panelTab = ref<'overview' | 'people' | 'floating' | 'special'>('overview')

  const mapRef = shallowRef<any>(null)
  const amapRef = shallowRef<any>(null)
  const buildingLayerRef = shallowRef<any>(null)
  const geolocationRef = shallowRef<any>(null)
  const autoCompleteRef = shallowRef<any>(null)
  const placeSearchRef = shallowRef<any>(null)
  const infoWindowRef = shallowRef<any>(null)
  const locationMarkerRef = shallowRef<any>(null)
  const searchMarkerRef = shallowRef<any>(null)
  let searchTimer = 0
  const overlays: AMapOverlay[] = []
  const houseMarkers = new Map<string, AMapOverlay>()

  const communities = computed(() => archive.value.communities)
  const grids = computed(() => archive.value.grids)
  const boxes = computed(() => archive.value.boxes)
  const houses = computed(() => archive.value.houses)
  const people = computed(() => archive.value.people)
  const rooms = computed(() => archive.value.rooms)

  const selectedCommunity = computed(() => communities.value.find((item) => item.id === selectedCommunityId.value) ?? null)
  const selectedGrid = computed(() => grids.value.find((item) => item.id === selectedGridId.value) ?? null)
  const selectedBox = computed(() => boxes.value.find((item) => item.id === selectedBoxId.value) ?? null)
  const selectedHouse = computed(() => houses.value.find((item) => item.id === selectedHouseId.value) ?? null)
  const selectedRoom = computed(() => rooms.value.find((item) => item.id === selectedRoomId.value) ?? null)

  const visibleGrids = computed(() =>
    selectedCommunityId.value ? grids.value.filter((item) => item.communityId === selectedCommunityId.value) : [],
  )
  const visibleBoxes = computed(() =>
    selectedGridId.value ? boxes.value.filter((item) => item.gridId === selectedGridId.value) : [],
  )
  const visibleHouses = computed(() => {
    if (selectedGridId.value) {
      return houses.value.filter((item) => item.gridId === selectedGridId.value)
    }
    if (selectedCommunityId.value) {
      return houses.value.filter((item) => item.communityId === selectedCommunityId.value)
    }
    return houses.value
  })
  const selectedHousePeople = computed(() => {
    if (!selectedHouse.value) {
      return []
    }
    return people.value.filter((person) => {
      if (person.houseId !== selectedHouse.value?.id) {
        return false
      }
      return !selectedRoomId.value || person.roomId === selectedRoomId.value
    })
  })
  const specialPeople = computed(() => people.value.filter((person) => person.specialTags.length > 0))
  const floatingPeople = computed(() => people.value.filter((person) => person.category === '流动'))
  const nearbyHouses = computed(() => houses.value.filter((house) => nearbyHouseIds.value.includes(house.id)))

  function persist() {
    localStorage.setItem(STREET_STORAGE_KEY, JSON.stringify(archive.value))
  }

  function clearOverlays() {
    for (const overlay of overlays) {
      overlay.setMap?.(null)
    }
    overlays.length = 0
    for (const marker of houseMarkers.values()) {
      marker.setMap?.(null)
    }
    houseMarkers.clear()
  }

  function addOverlay(overlay: AMapOverlay) {
    mapRef.value?.add(overlay)
    overlays.push(overlay)
    return overlay
  }

  function applyBuildingStyles() {
    const layer = buildingLayerRef.value
    if (!layer) {
      return
    }
    layer.setStyle({
      hideWithoutStyle: false,
      areas: [
        {
          rejectTexture: true,
          visible: true,
          color1: hexToBuildingColor('#d7e6f0', true),
          color2: hexToBuildingColor('#9fb7c9', false),
          path: XIMEN_BOUNDARY,
        },
        ...houses.value.map((house) => ({
          rejectTexture: true,
          visible: true,
          color1: hexToBuildingColor(STYLE_COLORS[house.style].roof, true),
          color2: hexToBuildingColor(STYLE_COLORS[house.style].wall, false),
          path: squareAround([house.lng, house.lat], house.style === 'highrise' ? 0.00028 : 0.00018),
        })),
      ],
    })
  }

  function drawStreetBoundary() {
    const amap = amapRef.value
    if (!amap) {
      return
    }
    addOverlay(
      new amap.Polygon({
        path: XIMEN_BOUNDARY,
        strokeWeight: 0,
        fillColor: '#38bdf8',
        fillOpacity: 0.04,
        bubble: true,
        clickable: false,
        zIndex: 8,
      }),
    )
    addOverlay(
      new amap.Polyline({
        path: XIMEN_BOUNDARY,
        strokeColor: '#f8fafc',
        strokeWeight: 10,
        strokeOpacity: 0.95,
        zIndex: 40,
        bubble: true,
      }),
    )
    addOverlay(
      new amap.Polyline({
        path: XIMEN_BOUNDARY,
        strokeColor: '#0284c7',
        strokeWeight: 5,
        zIndex: 41,
        bubble: true,
      }),
    )
  }

  function drawCommunity(community: CommunityRecord, active: boolean) {
    const amap = amapRef.value
    if (!amap) {
      return
    }
    const polygon = addOverlay(
      new amap.Polygon({
        path: community.path,
        strokeColor: community.color,
        strokeWeight: active ? 5 : 3,
        strokeOpacity: 0.95,
        fillColor: community.color,
        fillOpacity: active ? 0.18 : 0.1,
        zIndex: 20,
        bubble: false,
        cursor: 'pointer',
      }),
    )
    polygon.on('click', () => enterCommunity(community.id))
    addOverlay(
      new amap.Text({
        text: community.name,
        position: community.center,
        anchor: 'center',
        zIndex: 60,
        style: {
          padding: '3px 8px',
          'border-radius': '999px',
          'background-color': 'rgba(15, 23, 42, 0.84)',
          border: `1px solid ${community.color}`,
          color: '#f8fafc',
          'font-size': '12px',
        },
      }),
    )
  }

  function drawGrid(grid: GridRecord, active: boolean) {
    const amap = amapRef.value
    if (!amap) {
      return
    }
    const polygon = addOverlay(
      new amap.Polygon({
        path: grid.path,
        strokeColor: grid.color,
        strokeWeight: active ? 4 : 2,
        fillColor: grid.color,
        fillOpacity: active ? 0.2 : 0.1,
        zIndex: 24,
        bubble: false,
        cursor: 'pointer',
      }),
    )
    polygon.on('click', () => enterGrid(grid.id))
    const center = ringCentroid(grid.path)
    if (center) {
      addOverlay(
        new amap.Text({
          text: grid.name,
          position: center,
          anchor: 'center',
          style: {
            padding: '2px 6px',
            'border-radius': '8px',
            'background-color': 'rgba(15, 23, 42, 0.8)',
            border: `1px solid ${grid.color}`,
            color: '#e2e8f0',
            'font-size': '12px',
          },
        }),
      )
    }
  }

  function drawBox(box: BoxRecord, active: boolean) {
    const amap = amapRef.value
    if (!amap) {
      return
    }
    const polygon = addOverlay(
      new amap.Polygon({
        path: box.path,
        strokeColor: '#f8fafc',
        strokeWeight: active ? 3 : 2,
        strokeStyle: 'dashed',
        fillColor: '#f8fafc',
        fillOpacity: active ? 0.12 : 0.05,
        zIndex: 28,
        bubble: false,
        cursor: 'pointer',
      }),
    )
    polygon.on('click', () => {
      selectedBoxId.value = box.id
      hint.value = `已选中子框「${box.name}」，可在右侧填写户数人数`
      renderMap()
    })
  }

  function houseCallout(house: HouseRecord): string {
    const styleName = house.style === 'highrise' ? '高层小区' : house.style === 'villa' ? '别墅小区' : '老街自建房'
    return `<div class="map-building-callout"><div class="map-building-label">${house.name}<br>${styleName}<br>${house.floors} 层</div><span class="map-building-stem"></span><i class="map-building-arrow"></i></div>`
  }

  function drawHouses(list: HouseRecord[]) {
    const amap = amapRef.value
    const map = mapRef.value
    if (!amap || !map) {
      return
    }
    for (const house of list) {
      const marker = new amap.Marker({
        position: [house.lng, house.lat],
        anchor: 'bottom-center',
        zIndex: 90,
        content: houseCallout(house),
      })
      marker.on('click', () => openHouse(house.id))
      map.add(marker)
      houseMarkers.set(house.id, marker)
    }
  }

  function renderMap() {
    if (!mapRef.value) {
      return
    }
    clearOverlays()
    drawStreetBoundary()

    if (drillLevel.value === 'street') {
      for (const community of communities.value) {
        drawCommunity(community, community.id === selectedCommunityId.value)
      }
      drawHouses(houses.value)
    } else if (drillLevel.value === 'community' && selectedCommunity.value) {
      drawCommunity(selectedCommunity.value, true)
      for (const grid of visibleGrids.value) {
        drawGrid(grid, grid.id === selectedGridId.value)
      }
      drawHouses(visibleHouses.value)
    } else if (selectedGrid.value) {
      if (selectedCommunity.value) {
        drawCommunity(selectedCommunity.value, true)
      }
      drawGrid(selectedGrid.value, true)
      for (const box of visibleBoxes.value) {
        drawBox(box, box.id === selectedBoxId.value)
      }
      drawHouses(visibleHouses.value)
    }
    applyBuildingStyles()
  }

  function applyViewMode() {
    const map = mapRef.value
    if (!map) {
      return
    }
    if (is3D.value) {
      map.setStatus?.({ pitchEnable: true, rotateEnable: true })
      map.setPitch(MAP_PITCH)
      map.setRotation(MAP_ROTATION)
    } else {
      map.setStatus?.({ pitchEnable: false, rotateEnable: true })
      map.setPitch(0)
      map.setRotation(0)
    }
  }

  function flyTo(point: LngLatTuple, zoom: number) {
    mapRef.value?.setZoomAndCenter(zoom, point)
    applyViewMode()
  }

  function enterStreet() {
    drillLevel.value = 'street'
    selectedCommunityId.value = null
    selectedGridId.value = null
    selectedBoxId.value = null
    hideInfo()
    flyTo(MAP_CENTER, 14.8)
    renderMap()
    hint.value = '当前为街道总览，点击社区下钻到网格'
  }

  function enterCommunity(id: string) {
    const community = communities.value.find((item) => item.id === id)
    if (!community) {
      return
    }
    drillLevel.value = 'community'
    selectedCommunityId.value = id
    selectedGridId.value = null
    selectedBoxId.value = null
    hideInfo()
    flyTo(community.center, 16.6)
    renderMap()
    hint.value = `已进入「${community.name}」，点击网格继续下钻`
  }

  function enterGrid(id: string) {
    const grid = grids.value.find((item) => item.id === id)
    if (!grid) {
      return
    }
    drillLevel.value = 'grid'
    selectedCommunityId.value = grid.communityId
    selectedGridId.value = id
    selectedBoxId.value = boxes.value.find((item) => item.gridId === id)?.id ?? null
    hideInfo()
    const center = ringCentroid(grid.path) ?? MAP_CENTER
    flyTo(center, 17.6)
    renderMap()
    hint.value = `已进入「${grid.name}」，可查看房屋、子框和人员`
  }

  function goBack() {
    if (drillLevel.value === 'grid' && selectedCommunityId.value) {
      enterCommunity(selectedCommunityId.value)
      return
    }
    enterStreet()
  }

  function toggleViewMode() {
    is3D.value = !is3D.value
    applyViewMode()
    hint.value = is3D.value ? '已切换三维浏览' : '已切换二维查看'
  }

  async function openInfoWindow(house: HouseRecord) {
    const amap = amapRef.value
    const map = mapRef.value
    if (!amap || !map) {
      return
    }
    infoVisible.value = true
    await nextTick()
    const content = infoRef.value
    if (!content) {
      return
    }
    if (!infoWindowRef.value) {
      infoWindowRef.value = new amap.InfoWindow({
        isCustom: true,
        autoMove: true,
        closeWhenClickMap: false,
        offset: new amap.Pixel(0, -28),
        content,
      })
    } else {
      infoWindowRef.value.setContent(content)
    }
    infoWindowRef.value.open(map, [house.lng, house.lat])
  }

  function hideInfo() {
    infoVisible.value = false
    infoWindowRef.value?.close()
  }

  function openHouse(id: string, roomId?: string) {
    const house = houses.value.find((item) => item.id === id)
    if (!house) {
      return
    }
    selectedHouseId.value = id
    selectedCommunityId.value = house.communityId
    selectedGridId.value = house.gridId
    selectedRoomId.value = roomId ?? rooms.value.find((item) => item.houseId === id)?.id ?? null
    void openInfoWindow(house)
    hint.value = `已打开「${house.name}」`
  }

  function findNearestHouse(point: LngLatTuple): HouseRecord | null {
    let best: HouseRecord | null = null
    let bestDistance = 80
    for (const house of houses.value) {
      const distance = distanceMeters(point, [house.lng, house.lat])
      if (distance < bestDistance) {
        best = house
        bestDistance = distance
      }
    }
    return best
  }

  async function handleMapClick(event: { lnglat?: any; pixel?: any }) {
    if (!event.lnglat) {
      return
    }
    const point = toLngLatTuple(event.lnglat)
    const hit = await isNativeBuildingHit(mapRef.value, buildingLayerRef.value, event.pixel)
    searchOpen.value = false
    if (!hit) {
      const community = [...communities.value].reverse().find((item) => pointInRing(point, item.path))
      if (drillLevel.value === 'street' && community) {
        enterCommunity(community.id)
        return
      }
      hideInfo()
      return
    }
    const house = findNearestHouse(point)
    if (house) {
      openHouse(house.id)
      return
    }
    hint.value = '这栋房屋还没有采集档案，可先在演示数据中查看已登记房屋'
  }

  function insideStreet(point: LngLatTuple | null): boolean {
    return !!point && pointInRing(point, XIMEN_BOUNDARY)
  }

  function toMapHit(item: any): SearchHit | null {
    const name = String(item?.name || '').trim()
    if (!name) {
      return null
    }
    const location = item?.location
    const lng = Number(location?.lng ?? location?.[0])
    const lat = Number(location?.lat ?? location?.[1])
    const point = Number.isFinite(lng) && Number.isFinite(lat) ? ([lng, lat] as LngLatTuple) : null
    if (!insideStreet(point)) {
      return null
    }
    return {
      id: `map-${item.id || name}-${point?.[0]}-${point?.[1]}`,
      title: name,
      subtitle: String(item.address || item.district || '西门街道地点'),
      source: 'map',
      houseId: '',
      roomId: '',
      location: point,
    }
  }

  function collectArchiveHits(keyword: string): SearchHit[] {
    const hits: SearchHit[] = []
    for (const house of houses.value) {
      const houseRooms = rooms.value.filter((room) => room.houseId === house.id)
      const houseText = `${house.name}${house.doorNo}${house.address}${house.compoundName}`
      if (houseText.includes(keyword)) {
        hits.push({
          id: house.id,
          title: house.doorNo || house.name,
          subtitle: house.address,
          source: 'archive',
          houseId: house.id,
          roomId: houseRooms[0]?.id ?? '',
          location: [house.lng, house.lat],
        })
      }
      for (const room of houseRooms) {
        const label = roomLabel(room, house)
        if (label.includes(keyword) || `${house.compoundName}${room.building}${room.unit}${room.room}`.includes(keyword)) {
          hits.push({
            id: room.id,
            title: label,
            subtitle: house.address,
            source: 'archive',
            houseId: house.id,
            roomId: room.id,
            location: [house.lng, house.lat],
          })
        }
      }
    }
    for (const person of people.value) {
      if (person.name.includes(keyword) || person.address.includes(keyword)) {
        const house = houses.value.find((item) => item.id === person.houseId)
        hits.push({
          id: person.id,
          title: person.name,
          subtitle: person.address,
          source: 'archive',
          houseId: person.houseId,
          roomId: person.roomId,
          location: house ? [house.lng, house.lat] : null,
        })
      }
    }
    return hits
  }

  function mergeHits(localHits: SearchHit[], mapHits: SearchHit[]): SearchHit[] {
    const seen = new Set(localHits.map((item) => item.title))
    return [...localHits, ...mapHits.filter((item) => !seen.has(item.title))].slice(0, 8)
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

  function queryMapTips(keyword: string) {
    const autoComplete = autoCompleteRef.value
    const placeSearch = placeSearchRef.value
    const pending: any[] = []
    let remaining = Number(Boolean(autoComplete)) + Number(Boolean(placeSearch))
    if (remaining === 0) {
      return
    }

    const finish = (items: any[]) => {
      pending.push(...items)
      remaining -= 1
      if (remaining > 0 || searchKeyword.value.trim() !== keyword) {
        return
      }
      const mapHits = pending.map(toMapHit).filter((item: SearchHit | null): item is SearchHit => !!item)
      searchHits.value = mergeHits(collectArchiveHits(keyword), mapHits)
      searchOpen.value = searchHits.value.length > 0
    }

    autoComplete?.search(keyword, (_status: string, result: any) => {
      finish(Array.isArray(result?.tips) ? result.tips : [])
    })
    placeSearch?.search(keyword, (_status: string, result: any) => {
      finish(Array.isArray(result?.poiList?.pois) ? result.poiList.pois : [])
    })
  }

  function onSearchInput() {
    window.clearTimeout(searchTimer)
    const keyword = searchKeyword.value.trim()
    if (!keyword) {
      searchHits.value = []
      searchOpen.value = false
      return
    }
    const localHits = collectArchiveHits(keyword)
    searchHits.value = localHits.slice(0, 8)
    searchOpen.value = localHits.length > 0
    searchTimer = window.setTimeout(() => {
      queryMapTips(keyword)
    }, 220)
  }

  function submitSearch() {
    const keyword = searchKeyword.value.trim()
    if (!keyword) {
      return
    }
    const localHit = collectArchiveHits(keyword)[0]
    if (localHit) {
      chooseSearchHit(localHit)
      return
    }
    const placeSearch = placeSearchRef.value
    if (!placeSearch) {
      hint.value = `没有找到「${keyword}」`
      return
    }
    searching.value = true
    searchOpen.value = false
    placeSearch.search(keyword, (status: string, result: any) => {
      searching.value = false
      const pois = Array.isArray(result?.poiList?.pois) ? result.poiList.pois : []
      const first = pois.map(toMapHit).find((item: SearchHit | null): item is SearchHit => !!item)
      if (status === 'complete' && first) {
        chooseSearchHit(first)
        return
      }
      hint.value = `西门街道内没有找到「${keyword}」`
    })
  }

  function chooseSearchHit(hit: SearchHit) {
    searchKeyword.value = hit.title
    searchOpen.value = false
    if (hit.source === 'archive') {
      const house = houses.value.find((item) => item.id === hit.houseId)
      if (!house) {
        return
      }
      enterGrid(house.gridId)
      openHouse(house.id, hit.roomId)
      flyTo([house.lng, house.lat], 18)
      return
    }
    if (!hit.location || !insideStreet(hit.location)) {
      hint.value = '该地点不在西门街道范围内'
      return
    }
    hideInfo()
    flyTo(hit.location, 17.6)
    markSearchResult(hit.location, hit.title)
    hint.value = `已定位到西门街道内的「${hit.title}」`
  }

  function locateNearby() {
    const geolocation = geolocationRef.value
    if (!geolocation) {
      hint.value = '定位能力尚未就绪'
      return
    }
    hint.value = '正在定位并查看周边房屋'
    geolocation.getCurrentPosition((status: string, result: any) => {
      const point =
        status === 'complete' && result?.position
          ? toLngLatTuple(result.position)
          : MAP_CENTER
      locatedPoint.value = point
      if (locationMarkerRef.value) {
        locationMarkerRef.value.setMap(null)
      }
      locationMarkerRef.value = new amapRef.value.Marker({
        position: point,
        anchor: 'bottom-center',
        title: '当前位置',
      })
      mapRef.value.add(locationMarkerRef.value)
      nearbyHouseIds.value = houses.value
        .filter((house) => distanceMeters(point, [house.lng, house.lat]) <= 800)
        .map((house) => house.id)
      is3D.value = true
      flyTo(point, 17.4)
      hint.value =
        status === 'complete'
          ? `已定位，周边 ${nearbyHouseIds.value.length} 栋已登记房屋可查看立体效果`
          : '定位失败，已回到西门街道并展示周边房屋'
    })
  }

  async function replaceHousePhoto(file: File | undefined) {
    const house = selectedHouse.value
    if (!house || !file) {
      return
    }
    house.photo = await readImageFile(file)
    persist()
    hint.value = `已更新「${house.name}」的${house.kind === 'compound' ? '大门' : '门头'}照片`
  }

  function updateGridStats(target: 'grid' | 'box', key: keyof GridStats, value: number) {
    const record = target === 'grid' ? selectedGrid.value : selectedBox.value
    if (!record) {
      return
    }
    record.stats[key] = Math.max(0, Math.round(value) || 0)
    persist()
  }

  function addFloatingPerson() {
    const house = selectedHouse.value ?? houses.value[0]
    if (!house) {
      return
    }
    const room = rooms.value.find((item) => item.houseId === house.id)
    archive.value.people = [
      {
        id: `p-${Date.now()}`,
        name: '新登记人员',
        gender: '男',
        phone: '',
        houseId: house.id,
        roomId: room?.id ?? '',
        address: house.address,
        category: '流动',
        specialTags: [],
        disability: '',
        guardian: '',
        guardianPhone: '',
        origin: '',
      },
      ...archive.value.people,
    ]
    persist()
    panelTab.value = 'floating'
  }

  function updatePerson(id: string, patch: Partial<PersonRecord>) {
    archive.value.people = archive.value.people.map((person) =>
      person.id === id ? { ...person, ...patch, specialTags: patch.specialTags ?? person.specialTags } : person,
    )
    persist()
  }

  function removePerson(id: string) {
    archive.value.people = archive.value.people.filter((person) => person.id !== id)
    persist()
  }

  function toggleSpecialTag(id: string, tag: SpecialTag) {
    const person = people.value.find((item) => item.id === id)
    if (!person) {
      return
    }
    const next = person.specialTags.includes(tag)
      ? person.specialTags.filter((item) => item !== tag)
      : [...person.specialTags, tag]
    updatePerson(id, { specialTags: next })
  }

  function exportSpecialPeople(person?: PersonRecord) {
    downloadSpecialPeopleWord(person ? [person] : specialPeople.value, person ? `${person.name}特殊人群登记表` : '特殊人群登记表')
    hint.value = '已生成特殊人群 Word 表格'
  }

  function restoreDemo() {
    archive.value = createDemoArchive()
    persist()
    enterStreet()
    hint.value = '已恢复演示数据'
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
        'AMap.Geocoder',
        'AMap.Geolocation',
        'AMap.AutoComplete',
        'AMap.PlaceSearch',
      ])
      amapRef.value = amap
      const buildingLayer = new amap.Buildings({
        zooms: [14, MAP_MAX_ZOOM],
        zIndex: 12,
        heightFactor: 1.6,
        wallColor: '#9fb7c9',
        roofColor: '#d7e6f0',
      })
      const map = new amap.Map(containerRef.value, {
        viewMode: '3D',
        zoom: 14.8,
        zooms: [13.6, MAP_MAX_ZOOM],
        center: MAP_CENTER,
        pitch: MAP_PITCH,
        rotation: MAP_ROTATION,
        pitchEnable: true,
        rotateEnable: true,
        showBuildingBlock: false,
        showIndoorMap: false,
        features: ['bg', 'road', 'point'],
        layers: [amap.createDefaultLayer(), buildingLayer],
      })
      map.addControl(new amap.Scale())
      map.addControl(new amap.ToolBar({ position: { left: '16px', bottom: '24px' } }))
      map.addControl(new amap.ControlBar({ position: { left: '160px', top: '16px' } }))
      map.on('click', (event: any) => {
        void handleMapClick(event)
      })
      map.on('complete', () => {
        applyViewMode()
        applyBuildingStyles()
      })
      mapRef.value = map
      buildingLayerRef.value = buildingLayer
      geolocationRef.value = new amap.Geolocation({
        enableHighAccuracy: true,
        timeout: 8000,
        convert: true,
      })
      autoCompleteRef.value = new amap.AutoComplete({
        city: '凯里',
        citylimit: true,
      })
      placeSearchRef.value = new amap.PlaceSearch({
        city: '凯里',
        citylimit: true,
        pageSize: 12,
        pageIndex: 1,
      })
      renderMap()
      applyViewMode()
      loading.value = false
      hint.value = `已加载${MAP_REGION_NAME}三维辖区，点击社区下钻`
    } catch (error) {
      loading.value = false
      errorMessage.value = error instanceof Error ? error.message : '地图加载失败'
    }
  }

  function destroyMap() {
    hideInfo()
    clearOverlays()
    locationMarkerRef.value?.setMap(null)
    searchMarkerRef.value?.setMap(null)
    window.clearTimeout(searchTimer)
    mapRef.value?.destroy()
    mapRef.value = null
  }

  onUnmounted(() => {
    destroyMap()
  })

  return {
    containerRef,
    infoRef,
    loading,
    errorMessage,
    hint,
    is3D,
    drillLevel,
    communities,
    visibleGrids,
    visibleBoxes,
    visibleHouses,
    selectedCommunity,
    selectedGrid,
    selectedBox,
    selectedHouse,
    selectedRoom,
    selectedHousePeople,
    specialPeople,
    floatingPeople,
    nearbyHouses,
    infoVisible,
    searchKeyword,
    searchHits,
    searchOpen,
    searching,
    panelTab,
    rooms,
    initMap,
    enterStreet,
    enterCommunity,
    enterGrid,
    goBack,
    toggleViewMode,
    openHouse,
    hideInfo,
    onSearchInput,
    submitSearch,
    chooseSearchHit,
    locateNearby,
    replaceHousePhoto,
    updateGridStats,
    addFloatingPerson,
    updatePerson,
    removePerson,
    toggleSpecialTag,
    exportSpecialPeople,
    restoreDemo,
  }
}
