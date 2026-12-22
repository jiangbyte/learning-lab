/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AMAP_KEY: string
  readonly VITE_AMAP_SECURITY_CODE: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

interface Window {
  forceWebGL?: boolean
  _AMapSecurityConfig?: {
    securityJsCode?: string
    serviceHost?: string
  }
}
