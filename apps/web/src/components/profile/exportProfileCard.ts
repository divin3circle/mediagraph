export interface ProfileCardData {
  displayName: string
  plan: "explorer" | "pro" | "group"
  bio: string
  vibes: string[]
  stats: { label: string; value: number }[]
  accent: string
}

const CARD_W = 1200
const CARD_H = 630

function hashHue(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997
  }
  return hash
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function renderProfileCardCanvas(data: ProfileCardData): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = CARD_W
  canvas.height = CARD_H
  const ctx = canvas.getContext("2d")
  if (!ctx) return canvas

  const hueA = (hashHue(data.displayName || "media") * 47) % 360
  const hueB = (hueA + 60 + (hashHue(data.plan) * 29) % 120) % 360

  ctx.fillStyle = "#0b0b10"
  ctx.fillRect(0, 0, CARD_W, CARD_H)

  const band = ctx.createLinearGradient(0, 0, CARD_W, 260)
  band.addColorStop(0, `hsl(${hueA} 72% 38%)`)
  band.addColorStop(1, `hsl(${hueB} 70% 30%)`)
  ctx.fillStyle = band
  ctx.fillRect(0, 0, CARD_W, 250)
  ctx.globalAlpha = 0.25
  ctx.fillStyle = "#000"
  ctx.fillRect(0, 0, CARD_W, 250)
  ctx.globalAlpha = 1

  ctx.fillStyle = "#ffffff"
  ctx.font = "600 64px system-ui, -apple-system, sans-serif"
  ctx.textBaseline = "alphabetic"
  ctx.fillText(data.displayName || "Curator", 64, 150)

  ctx.font = "500 24px system-ui, -apple-system, sans-serif"
  ctx.fillStyle = "rgba(255,255,255,0.85)"
  const planLabel =
    data.plan === "pro" ? "Media Graph Pro" : data.plan === "group" ? "Circle Group" : "Explorer"
  ctx.fillText(planLabel, 64, 196)

  let chipX = 64
  const vibeY = 330
  ctx.font = "600 22px system-ui, -apple-system, sans-serif"
  for (const vibe of data.vibes.slice(0, 5)) {
    const label = `#${vibe}`
    const width = ctx.measureText(label).width + 32
    if (chipX + width > CARD_W - 64) break
    roundRect(ctx, chipX, vibeY - 28, width, 40, 20)
    ctx.fillStyle = "rgba(16,185,129,0.14)"
    ctx.fill()
    ctx.strokeStyle = "rgba(16,185,129,0.5)"
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = "#34d399"
    ctx.fillText(label, chipX + 16, vibeY)
    chipX += width + 12
  }

  if (data.bio) {
    ctx.fillStyle = "rgba(255,255,255,0.78)"
    ctx.font = "400 26px system-ui, -apple-system, sans-serif"
    const bio = data.bio.length > 90 ? `${data.bio.slice(0, 87)}...` : data.bio
    ctx.fillText(bio, 64, vibeY + 66)
  }

  const statsY = CARD_H - 130
  const colW = (CARD_W - 128) / Math.max(1, data.stats.length)
  data.stats.forEach((stat, i) => {
    const x = 64 + i * colW
    ctx.fillStyle = "#ffffff"
    ctx.font = "700 44px system-ui, -apple-system, sans-serif"
    ctx.fillText(String(stat.value), x, statsY)
    ctx.fillStyle = "rgba(255,255,255,0.6)"
    ctx.font = "500 20px system-ui, -apple-system, sans-serif"
    ctx.fillText(stat.label.toUpperCase(), x, statsY + 34)
  })

  ctx.fillStyle = data.accent
  ctx.font = "700 22px system-ui, -apple-system, sans-serif"
  ctx.textAlign = "right"
  ctx.fillText("MEDIA GRAPH", CARD_W - 64, CARD_H - 48)
  ctx.textAlign = "left"

  return canvas
}

export function downloadProfileCard(data: ProfileCardData): void {
  const canvas = renderProfileCardCanvas(data)
  const link = document.createElement("a")
  link.download = `mediagraph-card-${(data.displayName || "curator").toLowerCase().replace(/\s+/g, "-")}.png`
  link.href = canvas.toDataURL("image/png")
  link.click()
}
