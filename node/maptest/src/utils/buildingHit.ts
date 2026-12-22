type PixelLike = {
  x?: number
  y?: number
  getX?: () => number
  getY?: () => number
}

type MapLike = {
  getContainer?: () => HTMLElement
}

type BuildingLayerLike = {
  hide?: () => void
  show?: () => void
}

const PATCH_FLAG = '__maptestPreserveDrawingBuffer'

export function enablePersistentWebGLBuffer() {
  const proto = HTMLCanvasElement.prototype as typeof HTMLCanvasElement.prototype & {
    [PATCH_FLAG]?: boolean
  }
  if (proto[PATCH_FLAG]) {
    return
  }

  const rawGetContext = proto.getContext
  proto.getContext = function patchedGetContext(
    this: HTMLCanvasElement,
    type: string,
    attrs?: unknown,
  ) {
    if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
      const nextAttrs = {
        ...(typeof attrs === 'object' && attrs ? attrs : {}),
        preserveDrawingBuffer: true,
      }
      return rawGetContext.call(this, type as 'webgl', nextAttrs)
    }
    return rawGetContext.call(this, type as '2d', attrs as never)
  } as typeof proto.getContext

  proto[PATCH_FLAG] = true
}

function toPixel(pixel?: PixelLike | null): { x: number; y: number } | null {
  if (!pixel) {
    return null
  }
  const x = typeof pixel.getX === 'function' ? pixel.getX() : Number(pixel.x)
  const y = typeof pixel.getY === 'function' ? pixel.getY() : Number(pixel.y)
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null
  }
  return { x, y }
}

function getMapCanvas(map: MapLike): HTMLCanvasElement | null {
  const container = map.getContainer?.()
  return container?.querySelector('canvas.amap-layer') ?? document.querySelector('canvas.amap-layer')
}

function readPixel(
  canvas: HTMLCanvasElement,
  cssX: number,
  cssY: number,
): [number, number, number] | null {
  const gl =
    (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
    (canvas.getContext('webgl') as WebGLRenderingContext | null)
  if (!gl) {
    return null
  }

  const dprX = canvas.width / Math.max(canvas.clientWidth, 1)
  const dprY = canvas.height / Math.max(canvas.clientHeight, 1)
  const px = Math.min(canvas.width - 1, Math.max(0, Math.floor(cssX * dprX)))
  const py = Math.min(
    canvas.height - 1,
    Math.max(0, Math.floor((canvas.clientHeight - cssY) * dprY)),
  )
  const buf = new Uint8Array(4)
  gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf)
  if (buf[3] === 0 && buf[0] === 0 && buf[1] === 0 && buf[2] === 0) {
    return null
  }
  return [buf[0], buf[1], buf[2]]
}

function colorDistance(
  a: [number, number, number] | null,
  b: [number, number, number] | null,
): number {
  if (!a || !b) {
    return 0
  }
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

export function waitForMapPaint(): Promise<void> {
  return waitForPaint()
}

export function readMapPixel(
  map: MapLike,
  pixelLike?: PixelLike | null,
): [number, number, number] | null {
  const pixel = toPixel(pixelLike)
  const canvas = getMapCanvas(map)
  if (!pixel || !canvas) {
    return null
  }
  return readPixel(canvas, pixel.x, pixel.y)
}

function waitForPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.setTimeout(resolve, 40)
      })
    })
  })
}

function sampleAround(
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
): Array<[number, number, number] | null> {
  const offsets = [
    [0, 0],
    [3, 0],
    [-3, 0],
    [0, 3],
    [0, -3],
  ]
  return offsets.map(([dx, dy]) => readPixel(canvas, x + dx, y + dy))
}

export async function isNativeBuildingHit(
  map: MapLike,
  buildingLayer: BuildingLayerLike | null,
  pixelLike?: PixelLike | null,
): Promise<boolean> {
  const pixel = toPixel(pixelLike)
  const canvas = getMapCanvas(map)
  if (!pixel || !canvas || !buildingLayer?.hide || !buildingLayer.show) {
    return false
  }

  const before = sampleAround(canvas, pixel.x, pixel.y)
  if (before.every((item) => item === null)) {
    return false
  }

  buildingLayer.hide()
  try {
    await waitForPaint()
    const after = sampleAround(canvas, pixel.x, pixel.y)
    const centerChanged = colorDistance(before[0], after[0]) >= 18
    const changed = before.filter((color, index) => colorDistance(color, after[index]) >= 18)
    return centerChanged && changed.length >= 2
  } finally {
    buildingLayer.show()
    await waitForPaint()
  }
}
