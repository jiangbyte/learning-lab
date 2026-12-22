export function placeholderPhoto(label: string, color: string): string {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="640" height="400">
      <rect width="640" height="400" fill="${color}" />
      <rect x="24" y="24" width="592" height="352" fill="none" stroke="#f8fafc" stroke-width="6" />
      <text x="320" y="210" text-anchor="middle" fill="#f8fafc" font-size="36" font-family="sans-serif">${label}</text>
    </svg>
  `
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function readImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('照片读取失败'))
    reader.readAsDataURL(file)
  })
}
