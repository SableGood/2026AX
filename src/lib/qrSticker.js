import QRCode from 'qrcode'

// 선박 QR 스티커 (기관실 입구 부착용) · PNG 저장 · 인쇄
// 구성: 상단 '배탈' + 선박명 · 가운데 QR (선주 주소 /v/{코드}) · 하단 안내 · 코드
export async function stickerDataUrl({ name, code, url }) {
  const W = 600
  const H = 780
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, W, H)
  g.strokeStyle = '#43C6DB'
  g.lineWidth = 12
  g.strokeRect(6, 6, W - 12, H - 12)
  g.textAlign = 'center'
  g.fillStyle = '#0b2530'
  g.font = '900 44px "Pretendard", "Apple SD Gothic Neo", sans-serif'
  g.fillText('배탈 Vetal', W / 2, 78)
  g.font = '800 34px "Pretendard", "Apple SD Gothic Neo", sans-serif'
  g.fillText(`${name} · ${code}`, W / 2, 128)
  const qr = document.createElement('canvas')
  await QRCode.toCanvas(qr, url, { width: 440, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b2530', light: '#ffffff' } })
  g.drawImage(qr, (W - 440) / 2, 160, 440, 440)
  g.font = '800 28px "Pretendard", "Apple SD Gothic Neo", sans-serif'
  g.fillText('휴대폰 카메라로 비추면 바로 열림', W / 2, 650)
  g.font = '600 22px "Pretendard", "Apple SD Gothic Neo", sans-serif'
  g.fillStyle = '#4a6572'
  g.fillText(url.replace(/^https?:\/\//, ''), W / 2, 692)
  g.fillText('앱 설치 · 로그인 없음', W / 2, 728)
  return c.toDataURL('image/png')
}

export async function downloadSticker(v) {
  const a = document.createElement('a')
  a.href = await stickerDataUrl(v)
  a.download = `vetal-qr-${v.code}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export async function printSticker(v) {
  const src = await stickerDataUrl(v)
  const w = window.open('', '_blank')
  if (!w) return false
  w.document.title = `배탈 QR · ${v.name}`
  const img = w.document.createElement('img')
  img.src = src
  img.style.cssText = 'width:70mm;display:block;margin:10mm auto'
  img.onload = () => {
    w.focus()
    w.print()
  }
  w.document.body.style.margin = '0'
  w.document.body.appendChild(img)
  return true
}
