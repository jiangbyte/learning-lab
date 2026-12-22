import * as AMapLoaderNS from '@amap/amap-jsapi-loader'
import { enablePersistentWebGLBuffer } from './buildingHit'

interface AMapLoaderLike {
  load: (options: {
    key: string
    version: string
    plugins?: string[]
  }) => Promise<any>
}

function resolveLoader(): AMapLoaderLike {
  const mod = AMapLoaderNS as unknown as AMapLoaderLike & {
    default?: AMapLoaderLike
  }
  if (typeof mod.load === 'function') {
    return mod
  }
  if (mod.default && typeof mod.default.load === 'function') {
    return mod.default
  }
  throw new Error('无法解析高德地图 Loader')
}

export async function loadAMap(plugins: string[]): Promise<any> {
  const key = import.meta.env.VITE_AMAP_KEY
  const securityJsCode = import.meta.env.VITE_AMAP_SECURITY_CODE
  if (!key || !securityJsCode) {
    throw new Error('缺少 VITE_AMAP_KEY 或 VITE_AMAP_SECURITY_CODE')
  }

  window._AMapSecurityConfig = { securityJsCode }
  window.forceWebGL = true
  enablePersistentWebGLBuffer()

  return resolveLoader().load({
    key,
    version: '2.0',
    plugins,
  })
}
