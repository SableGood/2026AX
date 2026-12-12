// 사진을 긴 변 800px JPEG 로 줄입니다. (기획: 5MB → 약 80KB)
// 바다 위 느린 LTE 에서도 빨리 보내고, Gemini 토큰도 아끼기 위해서입니다.
export const MAX_SIDE = 800

export async function compressImage(file, maxSide = MAX_SIDE, quality = 0.8) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('사진 열기 실패 · JPG / PNG 로 다시 시도'))
      el.src = url
    })
    // 최신 브라우저는 <img> 에 EXIF 회전을 자동 적용하므로 세로 사진도 바로 섭니다.
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.round(img.naturalWidth * scale)
    const h = Math.round(img.naturalHeight * scale)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff' // PNG 투명 배경 → 흰색
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    const dataUrl = canvas.toDataURL('image/jpeg', quality)
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
    return {
      name: file.name || '사진.jpg',
      mimeType: 'image/jpeg',
      base64,
      dataUrl,
      width: w,
      height: h,
      originalBytes: file.size,
      bytes: Math.round((base64.length * 3) / 4),
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function formatBytes(n) {
  if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + 'MB'
  return Math.max(1, Math.round(n / 1024)) + 'KB'
}

// 정비소 전송용 작은 썸네일 (긴 변 320px, 약 15~30KB data URL)
export function makeThumb(dataUrl, maxSide = 320, quality = 0.6) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
      const c = document.createElement('canvas')
      c.width = Math.round(img.naturalWidth * scale)
      c.height = Math.round(img.naturalHeight * scale)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      resolve(c.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => resolve(null)
    img.src = dataUrl
  })
}
