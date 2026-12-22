<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useStreetDemo } from './composables/useStreetDemo'
import { roomLabel } from './data/streetDemo'
import type { GridStats, SpecialTag } from './types/street'

const {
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
} = useStreetDemo()

const roomKeyword = ref('')
const photoInput = ref<HTMLInputElement | null>(null)
const statFields: Array<{ key: keyof GridStats; label: string }> = [
  { key: 'households', label: '户数' },
  { key: 'people', label: '人数' },
  { key: 'disabled', label: '残疾人' },
  { key: 'poor', label: '贫困户' },
  { key: 'floating', label: '流动人口' },
]
const specialTags: SpecialTag[] = ['贫困户', '残疾人', '低保']

const houseRooms = computed(() =>
  selectedHouse.value ? rooms.value.filter((room) => room.houseId === selectedHouse.value?.id) : [],
)
const filteredRooms = computed(() => {
  const keyword = roomKeyword.value.trim()
  if (!keyword) {
    return houseRooms.value
  }
  return houseRooms.value.filter((room) =>
    `${selectedHouse.value?.compoundName ?? ''}${room.building}${room.unit}${room.room}`.includes(keyword),
  )
})

function styleName(style?: string) {
  if (style === 'highrise') return '高层小区'
  if (style === 'villa') return '别墅小区'
  return '老街自建房'
}

function onPhotoChange(event: Event) {
  const input = event.target as HTMLInputElement
  void replaceHousePhoto(input.files?.[0])
  input.value = ''
}

onMounted(() => {
  if (containerRef.value && infoRef.value) {
    void initMap()
  }
})
</script>

<template>
  <div class="app-shell">
    <div ref="containerRef" class="map-container" />

    <form class="search-box" @submit.prevent="submitSearch">
      <span class="search-icon" aria-hidden="true">⌕</span>
      <input
        v-model="searchKeyword"
        type="search"
        maxlength="40"
        placeholder="门牌 / 住户 / 地点"
        @input="onSearchInput"
        @focus="searchKeyword.trim() && onSearchInput()"
      />
      <button type="submit" :disabled="searching || !searchKeyword.trim()">
        {{ searching ? '…' : '搜索' }}
      </button>
      <ul v-if="searchOpen && searchHits.length > 0" class="search-tips">
        <li v-for="hit in searchHits" :key="hit.id">
          <button type="button" @click="chooseSearchHit(hit)">
            <strong>{{ hit.title }}</strong>
            <small>{{ hit.source === 'map' ? '地图地点' : '街道档案' }} · {{ hit.subtitle }}</small>
          </button>
        </li>
      </ul>
    </form>

    <aside class="toolbar">
      <p class="hint">{{ hint }}</p>
      <button type="button" class="ghost" :disabled="drillLevel === 'street'" @click="goBack">返回上一级</button>
      <button type="button" class="ghost" @click="enterStreet">街道总览</button>
      <button type="button" class="ghost" @click="toggleViewMode">{{ is3D ? '切换二维' : '切换三维' }}</button>
      <button type="button" @click="locateNearby">定位看周边</button>
      <button type="button" class="ghost" @click="restoreDemo">恢复演示</button>
    </aside>

    <aside class="panel">
      <section>
        <h2>下钻路径</h2>
        <p class="crumb">
          <button type="button" @click="enterStreet">西门街道</button>
          <span v-if="selectedCommunity"> / {{ selectedCommunity.name }}</span>
          <span v-if="selectedGrid"> / {{ selectedGrid.name }}</span>
        </p>
      </section>

      <section v-if="drillLevel === 'street'">
        <h2>7 个社区</h2>
        <button
          v-for="community in communities"
          :key="community.id"
          type="button"
          class="list-item"
          @click="enterCommunity(community.id)"
        >
          <span class="swatch" :style="{ background: community.color }" />
          <span>
            <strong>{{ community.name }}</strong>
            <small>点击进入网格</small>
          </span>
        </button>
      </section>

      <section v-else>
        <h2>{{ selectedCommunity?.name }}网格</h2>
        <button
          v-for="grid in visibleGrids"
          :key="grid.id"
          type="button"
          class="list-item"
          :class="{ active: grid.id === selectedGrid?.id }"
          @click="enterGrid(grid.id)"
        >
          <span class="swatch" :style="{ background: grid.color }" />
          <span>
            <strong>{{ grid.name }}</strong>
            <small>{{ grid.stats.households }} 户 · {{ grid.stats.people }} 人</small>
          </span>
        </button>
      </section>

      <section v-if="selectedGrid">
        <h2>网格 / 子框数据</h2>
        <p class="empty">街道可自行填写，保存后留在本地。</p>
        <div class="stat-grid">
          <label v-for="field in statFields" :key="`grid-${field.key}`">
            {{ field.label }}
            <input
              type="number"
              min="0"
              :value="selectedGrid.stats[field.key]"
              @change="updateGridStats('grid', field.key, Number(($event.target as HTMLInputElement).value))"
            />
          </label>
        </div>
        <button
          v-for="box in visibleBoxes"
          :key="box.id"
          type="button"
          class="list-item"
          :class="{ active: box.id === selectedBox?.id }"
        >
          <span>
            <strong>{{ box.name }}</strong>
            <small>{{ box.stats.households }} 户 · {{ box.stats.people }} 人</small>
          </span>
        </button>
        <div v-if="selectedBox" class="box-card">
          <strong>{{ selectedBox.name }}</strong>
          <div class="stat-grid">
            <label v-for="field in statFields" :key="`box-${field.key}`">
              {{ field.label }}
              <input
                type="number"
                min="0"
                :value="selectedBox.stats[field.key]"
                @change="updateGridStats('box', field.key, Number(($event.target as HTMLInputElement).value))"
              />
            </label>
          </div>
        </div>
      </section>

      <section>
        <h2>已登记房屋</h2>
        <button
          v-for="house in visibleHouses"
          :key="house.id"
          type="button"
          class="list-item"
          :class="{ active: house.id === selectedHouse?.id }"
          @click="openHouse(house.id)"
        >
          <span>
            <strong>{{ house.name }}</strong>
            <small>{{ styleName(house.style) }} · {{ house.doorNo }}</small>
          </span>
        </button>
      </section>

      <section v-if="nearbyHouses.length > 0">
        <h2>定位周边</h2>
        <button
          v-for="house in nearbyHouses"
          :key="`near-${house.id}`"
          type="button"
          class="list-item"
          @click="openHouse(house.id)"
        >
          <span>
            <strong>{{ house.name }}</strong>
            <small>查看立体房屋与档案</small>
          </span>
        </button>
      </section>

      <section>
        <div class="tab-row">
          <button type="button" :class="{ active: panelTab === 'overview' }" @click="panelTab = 'overview'">总览</button>
          <button type="button" :class="{ active: panelTab === 'special' }" @click="panelTab = 'special'">特殊人群</button>
          <button type="button" :class="{ active: panelTab === 'floating' }" @click="panelTab = 'floating'">流动人口</button>
        </div>

        <div v-if="panelTab === 'special'">
          <button type="button" class="block-btn" @click="exportSpecialPeople()">导出全部 Word</button>
          <button
            v-for="person in specialPeople"
            :key="person.id"
            type="button"
            class="list-item"
            @click="exportSpecialPeople(person)"
          >
            <span>
              <strong>{{ person.name }}</strong>
              <small>{{ person.specialTags.join('、') }} · {{ person.address }}</small>
            </span>
          </button>
        </div>

        <div v-else-if="panelTab === 'floating'">
          <button type="button" class="block-btn" @click="addFloatingPerson">新增流动人口</button>
          <article v-for="person in floatingPeople" :key="person.id" class="person-card">
            <input :value="person.name" @change="updatePerson(person.id, { name: ($event.target as HTMLInputElement).value })" />
            <input :value="person.address" @change="updatePerson(person.id, { address: ($event.target as HTMLInputElement).value })" />
            <input :value="person.phone" placeholder="电话" @change="updatePerson(person.id, { phone: ($event.target as HTMLInputElement).value })" />
            <input :value="person.origin" placeholder="来源地" @change="updatePerson(person.id, { origin: ($event.target as HTMLInputElement).value })" />
            <button type="button" class="ghost" @click="removePerson(person.id)">删除</button>
          </article>
        </div>
      </section>
    </aside>

    <aside class="legend-panel">
      <h2>图例</h2>
      <p><i class="swatch highrise" />高层小区</p>
      <p><i class="swatch villa" />别墅小区</p>
      <p><i class="swatch self" />老街自建房</p>
      <p>社区用标志性色线划分，点击后下钻网格。</p>
    </aside>

    <div v-if="loading" class="status-mask">正在加载西门街道三维地图…</div>
    <div v-else-if="errorMessage" class="status-mask error">{{ errorMessage }}</div>

    <div
      v-show="infoVisible && selectedHouse"
      ref="infoRef"
      class="building-infowindow"
      @click.stop
      @mousedown.stop
    >
      <div v-if="selectedHouse" class="building-infowindow-card">
        <div class="building-infowindow-head">
          <h2>{{ selectedHouse.name }}</h2>
          <button type="button" class="ghost" @click="hideInfo">关闭</button>
        </div>
        <p class="building-meta">{{ selectedHouse.address }}</p>
        <p class="building-meta">{{ styleName(selectedHouse.style) }} · {{ selectedHouse.floors }} 层</p>
        <img class="house-photo" :src="selectedHouse.photo" :alt="selectedHouse.name" />
        <button type="button" class="block-btn" @click="photoInput?.click()">
          更换{{ selectedHouse.kind === 'compound' ? '大门' : '门头' }}照片
        </button>
        <input ref="photoInput" class="hidden-input" type="file" accept="image/*" @change="onPhotoChange" />

        <div v-if="selectedHouse.kind === 'compound'" class="room-search">
          <input v-model="roomKeyword" maxlength="30" placeholder="小区+栋+单元+号，如 1栋1单元1802" />
          <button
            v-for="room in filteredRooms"
            :key="room.id"
            type="button"
            class="list-item"
            :class="{ active: room.id === selectedRoom?.id }"
            @click="openHouse(selectedHouse.id, room.id)"
          >
            <span>
              <strong>{{ roomLabel(room, selectedHouse) }}</strong>
              <small>{{ room.building }} {{ room.unit }} {{ room.room }}</small>
            </span>
          </button>
        </div>

        <h3>住户信息</h3>
        <article v-for="person in selectedHousePeople" :key="person.id" class="person-card">
          <strong>{{ person.name }} · {{ person.category }}</strong>
          <small>{{ person.address }} · {{ person.phone || '无电话' }}</small>
          <div class="tag-row">
            <button
              v-for="tag in specialTags"
              :key="tag"
              type="button"
              :class="{ active: person.specialTags.includes(tag) }"
              @click="toggleSpecialTag(person.id, tag)"
            >
              {{ tag }}
            </button>
          </div>
          <input
            :value="person.disability"
            placeholder="残疾情况"
            @change="updatePerson(person.id, { disability: ($event.target as HTMLInputElement).value })"
          />
          <input
            :value="person.guardian"
            placeholder="监护人"
            @change="updatePerson(person.id, { guardian: ($event.target as HTMLInputElement).value })"
          />
          <button v-if="person.specialTags.length" type="button" class="ghost" @click="exportSpecialPeople(person)">
            导出 Word
          </button>
        </article>
      </div>
    </div>
  </div>
</template>
