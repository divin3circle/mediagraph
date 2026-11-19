"use client"

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import {
  BookmarkPlus,
  Compass,
  Headphones,
  Moon,
  Network,
  Sun,
  Users,
} from "lucide-react"
import { NotchNav, type NotchItemData } from "@/components/ui/adaptive-notch-navigation-bar"
import { PlatformLogo } from "@/components/onboarding/PlatformLogos"
import type { LandingMediaBundle } from "@/lib/landingMedia"
import { EASEL_CSS } from "./easelFontCss"

// #region motion
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a))
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
export const stageProgress = (top: number, stageH: number, pinH: number) => clamp(-top / Math.max(1, stageH - pinH))

export type Pose = { x: number; y: number; s: number; r: number; ry: number; o: number }
export const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  s: lerp(a.s, b.s, t),
  r: lerp(a.r, b.r, t),
  ry: lerp(a.ry, b.ry, t),
  o: lerp(a.o, b.o, t),
})
export const unit = (w: number) => (w >= 1024 ? w / 1440 : w >= 768 ? w / 1180 : Math.max(0.5, w / 640))
export const unitWH = (w: number, h: number) => Math.min(unit(w), Math.max(0.5, h / 862))

export const DECK = 8
export function fanPose(i: number, n: number, w: number, h: number): Pose {
  const u = unitWH(w, h)
  const d = i - (n - 1) / 2
  const step = w < 768 ? Math.min(40, (w - 150) / (n - 1)) : 120 * u
  return { x: w / 2 + d * step, y: h * (w < 768 ? 0.6 : 0.65) + d * d * 1.2 * u, s: 0.92 * u, r: d * 2.4, ry: -18, o: 1 }
}
export function stackPose(i: number, n: number, cx: number, cy: number, w: number, h: number): Pose {
  const u = unitWH(w, h)
  const d = i - (n - 1) / 2
  return { x: cx + d * 2.5 * u, y: cy - d * 1.8 * u, s: 0.84 * u, r: d * 1.6 - 5, ry: -10, o: 1 }
}
export function stairPose(i: number, w: number, h: number): Pose {
  const u = unitWH(w, h)
  if (w < 768) return { x: w * 0.27 + i * w * 0.13, y: h * 0.66 + i * h * 0.035, s: 0.62 * u, r: 0, ry: -8, o: 1 }
  return { x: w * 0.473 + i * 155 * u, y: h * 0.62 + i * 40 * u, s: u, r: 0, ry: -12, o: 1 }
}

export const DECK2 = 7
export function stair2Pose(j: number, w: number, h: number): Pose {
  const u = unitWH(w, h)
  if (w < 768) return { x: w * 0.2 + j * w * 0.1, y: h * 0.3 + j * h * 0.075, s: 0.55 * u, r: 0, ry: -6, o: 1 }
  return { x: 190 * u + j * 172 * u, y: h * 0.22 + j * h * 0.1, s: u, r: 0, ry: -8, o: 1 }
}
export function folderBox(w: number, h: number) {
  const u = unitWH(w, h)
  if (w < 768) {
    const fw = w * 0.88
    const gap = 8
    const cell = (fw - 2 * gap) / 3
    return { x: w * 0.06, y: h * 0.42, w: fw, cell, gap, head: 92 }
  }
  const fw = 606 * u
  return { x: w - 102 * u - fw, y: h / 2 - 290 * u, w: fw, cell: 192 * u, gap: 12 * u, head: 140 * u }
}
export const FOLDER_SLOT = [3, -1, 0, 1, 2, 4, 5]
export function folderPose(j: number, w: number, h: number): Pose {
  const f = folderBox(w, h)
  const slot = Math.max(0, FOLDER_SLOT[j])
  const c = slot % 3
  const r = Math.floor(slot / 3)
  return {
    x: f.x + f.cell / 2 + c * (f.cell + f.gap),
    y: f.y + f.head + f.cell / 2 + r * (f.cell + f.gap),
    s: f.cell / 230,
    r: 0,
    ry: 0,
    o: FOLDER_SLOT[j] < 0 ? 0 : 1,
  }
}

export const inkAt = (q: number, i: number, n: number) => 0.18 + 0.82 * clamp((q * (n + 2) - i) / 2)

export function bannerRect(p: number, w: number, h: number) {
  const u = unitWH(w, h)
  const t = easeInOut(seg(p, 0, 0.5))
  const cw = Math.min(390 * u, w * 0.62)
  const ch = cw * (460 / 390)
  const a = { x: w * 0.03, y: h * 0.76, w: w * 0.94, h: h * 0.9 }
  const b = { x: w / 2 - cw / 2, y: h * 0.53 - ch / 2, w: cw, h: ch }
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t), rad: lerp(18, 16, t) }
}
export function wallPose(k: number, w: number, h: number) {
  const u = unitWH(w, h)
  const cols = w < 768 ? 3 : 5
  const c = k % cols
  const r = Math.floor(k / cols)
  const pitch = w < 768 ? w * 0.33 : 246 * u
  return { x: w / 2 + (c - (cols - 1) / 2) * pitch, y: h * [0.21, 0.53, 0.86][r] }
}

export type Ball = { x: number; y: number; vx: number; vy: number; a: number; r: number }
export function stepBalls(bs: Ball[], W: number, H: number, dt: number, g = 2600) {
  for (const b of bs) {
    b.vy += g * dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    if (b.y + b.r > H) {
      b.y = H - b.r
      b.vy = -b.vy * 0.28
      b.vx *= 0.92
      if (Math.abs(b.vy) < 30) b.vy = 0
    }
    if (b.x - b.r < 0) {
      b.x = b.r
      b.vx = Math.abs(b.vx) * 0.4
    }
    if (b.x + b.r > W) {
      b.x = W - b.r
      b.vx = -Math.abs(b.vx) * 0.4
    }
    b.a += (b.vx * dt * 180) / (Math.PI * b.r)
  }
  for (let i = 0; i < bs.length; i++) {
    for (let j = i + 1; j < bs.length; j++) {
      const p = bs[i]
      const q = bs[j]
      const dx = q.x - p.x
      const dy = q.y - p.y
      const d = Math.hypot(dx, dy) || 0.001
      const min = p.r + q.r
      if (d >= min) continue
      const nx = dx / d
      const ny = dy / d
      const push = (min - d) / 2
      p.x -= nx * push
      p.y -= ny * push
      q.x += nx * push
      q.y += ny * push
      const rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny
      if (rel < 0) {
        const imp = (-(1 + 0.25) * rel) / 2
        p.vx -= imp * nx
        p.vy -= imp * ny
        q.vx += imp * nx
        q.vy += imp * ny
      }
    }
  }
}
export const settled = (bs: Ball[]) => bs.every((b) => Math.abs(b.vx) < 6 && Math.abs(b.vy) < 6)
// #endregion

const IMG_BASE = "https://kedhar-components.pages.dev/easel-showcase-template/"

const DECK_IMG = ["a5", "b6", "a3", "a4", "a2", "b4", "a6", "a1"]
const DECK_LABELS = [
  { badge: "BOOK", title: "Piranesi", vibe: "Liminal Architecture" },
  { badge: "MUSIC", title: "In Rainbows", vibe: "Analog Warmth" },
  { badge: "BOOK", title: "Norwegian Wood", vibe: "Rainy Tokyo" },
  { badge: "FILM", title: "Past Lives", vibe: "Quiet Longing" },
  { badge: "BOOK", title: "Neuromancer", vibe: "Neon Noir" },
  { badge: "FILM", title: "Blade Runner 2049", vibe: "Brutalist Scale" },
  { badge: "MUSIC", title: "Apollo • Brian Eno", vibe: "Cosmic Solitude" },
  { badge: "BOOK", title: "Dune", vibe: "Desert Mysticism" },
]

const DECK2_IMG = ["b6", "", "b1", "b2", "b3", "b4", "b5"]
const AV_TOP = ["v1", "v2", "v3", "v4", "v5", "v6", "v7", "v8", "v9", "v10", "v11", "v12", "v13", "v14", "v15", "v16"]
const AV_BOT = ["w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8", "w9", "w10", "w11", "w12", "w13", "w14", "w15", "w16"]
const WALL = ["w3", "v5", "w9", "v12", "w14", "v2", "w6", "", "v9", "w11", "v14", "w1", "v7", "w16", "v11"]
const ARCHIVE = [
  { k: "c3", t: "Dune ↔ Brian Eno (Apollo)" },
  { k: "c4", t: "Blade Runner ↔ Neuromancer" },
  { k: "c5", t: "Past Lives ↔ Norwegian Wood" },
  { k: "c6", t: "Piranesi ↔ Max Richter" },
  { k: "a4", t: "In the Mood for Love ↔ Sakamoto" },
  { k: "b5", t: "Solaris ↔ Biosphere (Substrata)" },
  { k: "a6", t: "Arrival ↔ Ted Chiang" },
  { k: "b2", t: "Cure (1997) ↔ Burial (Untrue)" },
]
const SLIDES = ["gate", "muse", "meet"]
const SLIDE_META = [
  {
    title: "01 • Universal Smart Capture",
    subtitle: "Paste any messy TikTok caption, YouTube link, or group-chat recommendation — organized into your library automatically.",
    href: "#story",
  },
  {
    title: "02 • Reading Soundtracks & Vibe Matcher",
    subtitle: "Select any saved novel or film to generate ambient reading scores and beyond-genre mood connections — even offline.",
    href: "#archive",
  },
  {
    title: "03 • Social Circles & Group Consensus",
    subtitle: "Create a shared Watch Night or Book Club room and blend everyone's taste profiles into top compromise picks.",
    href: "#pricing",
  },
]
const FORMAT_PILLARS = [
  "Cinema & Auteur Film",
  "Literature & Speculative Fiction",
  "Ambient & Album Scores",
  "Cross-Format Vibe Mapping",
  "Watch Night Consensus",
  "Book Club Curation",
]

const CTA_PLATFORM_LOGOS = [
  "youtube-music",
  "spotify",
  "prime",
  "netflix",
  "apple-music",
  "letterboxd",
  "kindle",
  "goodreads",
  "criterion",
  "mubi",
  "apple-tv",
  "tidal",
  "soundcloud",
  "storygraph",
] as const

const DOODLES = [
  "M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9L3.5 9.2l5.9-.8z",
  "M12 3l7 9-7 9-7-9z M5 12h14",
  "M12 8a4 4 0 1 0 .01 0 M8 15a4 4 0 1 0 .01 0 M16 15a4 4 0 1 0 .01 0",
  "M4 12l16-7-6 16-3-7z",
  "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  "M6 18c0-8 5-12 12-12 0 7-4 12-12 12z M6 18l7-7",
  "M13 3L5 13h6l-1 8 8-10h-6z",
  "M12 3l6 4v10l-6 4-6-4V7z M12 3v18 M6 7l12 10 M18 7L6 17",
  "M12 4a8 8 0 1 0 .01 0 M12 4v16 M4 12h16 M6.5 6.5l11 11",
  "M5 19l4-12 4 8 3-5 3 9z",
  "M12 5v14 M5 12h14 M7 7l10 10 M17 7L7 17",
  "M8 4h8l3 6-7 10L5 10z M5 10h14 M10 4l2 6 2-6",
  "M4 16c4-8 12-8 16 0 M8 16a4 4 0 0 0 8 0",
  "M6 6h12v12H6z M9 9h6v6H9z",
]

const ICON = {
  eye: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  left: "M14 6l-6 6 6 6",
  right: "M10 6l6 6-6 6",
  up: "M6 14l6-6 6 6",
  down: "M6 10l6 6 6-6",
  play: "M8 5v14l11-7z",
  heart: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  spark: "M12 3v6M12 15v6M3 12h6M15 12h6",
  pen: "M4 20l4-1 11-11-3-3L5 16zM14 6l3 3",
}

const NOTCH_ITEMS: NotchItemData[] = [
  { id: "explore", label: "Explore", icon: Compass },
  { id: "capture", label: "Smart Capture", icon: BookmarkPlus },
  { id: "soundtracks", label: "Soundtracks", icon: Headphones },
  { id: "circles", label: "Social Circles", icon: Users, badge: "Live" },
  { id: "bridges", label: "Taste Bridges", icon: Network },
]

function Svg({ d, size = 16, stroke = 1.6, fill = "none" }: { d: string; size?: number; stroke?: number; fill?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill={fill} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

export function MediaGraphBrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="#189e52" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <line x1="12" y1="50" x2="22" y2="21" />
        <line x1="12" y1="50" x2="24" y2="37" />
        <line x1="22" y1="21" x2="24" y2="37" />
        <line x1="22" y1="21" x2="32" y2="28" />
        <line x1="22" y1="21" x2="32" y2="44" />
        <line x1="24" y1="37" x2="32" y2="28" />
        <line x1="24" y1="37" x2="32" y2="44" />
        <line x1="32" y1="28" x2="43" y2="17" />
        <line x1="32" y1="28" x2="41" y2="35" />
        <line x1="32" y1="44" x2="43" y2="17" />
        <line x1="32" y1="44" x2="41" y2="35" />
        <line x1="43" y1="17" x2="41" y2="35" />
        <line x1="43" y1="17" x2="52" y2="50" />
        <line x1="41" y1="35" x2="52" y2="50" />
        <line x1="35" y1="38" x2="52" y2="50" />
      </g>
      <circle cx="12" cy="50" r="4.2" fill="#189e52" />
      <circle cx="22" cy="21" r="4.4" fill="#189e52" />
      <circle cx="24" cy="37" r="3.4" fill="#189e52" />
      <circle cx="32" cy="28" r="3.5" fill="#189e52" />
      <circle cx="32" cy="44" r="4.3" fill="#189e52" />
      <circle cx="41" cy="35" r="3.4" fill="#189e52" />
      <circle cx="43" cy="17" r="4.5" fill="#189e52" />
      <circle cx="52" cy="50" r="4.2" fill="#189e52" />
    </svg>
  )
}

type Part = string | [string, string]
function Words({ parts, at = 0 }: { parts: Part[]; at?: number }) {
  let i = at
  const out: ReactNode[] = []
  parts.forEach((p, pi) => {
    const txt = typeof p === "string" ? p : p[0]
    const cls = typeof p === "string" ? "" : p[1]
    if (txt === "\n") {
      out.push(<br key={"br" + pi} />)
      return
    }
    txt
      .split(" ")
      .filter(Boolean)
      .forEach((w, wi) => {
        out.push(
          <span key={pi + "-" + wi} className={"ea-w" + (cls ? " " + cls : "")} style={{ ["--i" as string]: i++ } as CSSProperties}>
            {w}
          </span>,
          " ",
        )
      })
  })
  return <>{out}</>
}

export interface MediaGraphLandingProps {
  height?: string
  assetBase?: string
  media?: LandingMediaBundle
  className?: string
  style?: CSSProperties
}

export default function MediaGraphLanding({
  height = "100svh",
  assetBase,
  media,
  className,
  style,
}: MediaGraphLandingProps) {
  const pic = (k: string) => (assetBase ? assetBase.replace(/\/?$/, "/") : IMG_BASE) + k + ".webp"

  const rootRef = useRef(null as HTMLDivElement | null)
  const s1 = useRef(null as HTMLDivElement | null)
  const pin1 = useRef(null as HTMLDivElement | null)
  const heroText = useRef(null as HTMLDivElement | null)
  const showText = useRef(null as HTMLDivElement | null)
  const deck = useRef([] as (HTMLDivElement | null)[])
  const s2 = useRef(null as HTMLDivElement | null)
  const pin2 = useRef(null as HTMLDivElement | null)
  const whether = useRef(null as HTMLDivElement | null)
  const vision = useRef(null as HTMLDivElement | null)
  const folder = useRef(null as HTMLDivElement | null)
  const deck2 = useRef([] as (HTMLDivElement | null)[])
  const s3 = useRef(null as HTMLDivElement | null)
  const pin3 = useRef(null as HTMLDivElement | null)
  const banner = useRef(null as HTMLDivElement | null)
  const appRow = useRef(null as HTMLDivElement | null)
  const wall = useRef([] as (HTMLDivElement | null)[])
  const bands = useRef(null as HTMLElement | null)
  const bandA = useRef(null as HTMLDivElement | null)
  const bandB = useRef(null as HTMLDivElement | null)
  const limeRef = useRef(null as HTMLDivElement | null)
  const limeTrack = useRef(null as HTMLDivElement | null)
  const pile = useRef(null as HTMLDivElement | null)
  const balls = useRef([] as (HTMLSpanElement | null)[])

  const [slide, setSlide] = useState(0)
  const [arc, setArc] = useState(0)
  const [liked, setLiked] = useState(false)
  const [dark, setDark] = useState(false)
  const [activeNavId, setActiveNavId] = useState<string>("explore")

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId)
    if (el) el.scrollIntoView({ behavior: "smooth" })
  }

  const handleNavChange = (id: string) => {
    setActiveNavId(id)
    if (id === "explore") {
      window.scrollTo({ top: 0, behavior: "smooth" })
    } else if (id === "capture") {
      scrollToSection("gateway")
    } else if (id === "soundtracks") {
      scrollToSection("story")
    } else if (id === "circles") {
      scrollToSection("pricing")
    } else if (id === "bridges") {
      scrollToSection("archive")
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") return
    const saved = window.localStorage.getItem("mediagraph_theme")
    const initialDark = saved
      ? saved === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches
    setDark(initialDark)
    document.documentElement.classList.toggle("dark", initialDark)
  }, [])

  const toggleTheme = () => {
    setDark((prev) => {
      const next = !prev
      if (typeof window !== "undefined") {
        window.localStorage.setItem("mediagraph_theme", next ? "dark" : "light")
        document.documentElement.classList.toggle("dark", next)
      }
      return next
    })
  }

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    let reduced = mq.matches
    const onMq = () => {
      reduced = mq.matches
      root.classList.toggle("ea-reduce", reduced)
      kick()
    }
    root.classList.toggle("ea-reduce", reduced)
    root.classList.add("ea-ready")
    const t0 = performance.now()
    let raf = 0
    let lastT = t0

    const sim = { on: false, bs: [] as Ball[], W: 0, H: 0, started: false }
    const startPile = () => {
      const box = pile.current
      if (!box || sim.started) return
      sim.started = true
      sim.W = box.clientWidth
      sim.H = box.clientHeight
      const n = balls.current.length
      const r = sim.W < 500 ? 24 : 36
      sim.bs = balls.current.map((_, i) => ({
        x: r + sim.W * 0.04 + ((i * 0.618 * sim.W * 0.3) % (sim.W * 0.3)),
        y: -60 - i * 70 - (i % 3) * 30,
        vx: (i % 2 ? 1 : -1) * (40 + (i * 37) % 90),
        vy: 0,
        a: (i * 47) % 360,
        r,
      }))
      if (reduced || n === 0) {
        for (let k = 0; k < 900; k++) stepBalls(sim.bs, sim.W, sim.H, 1 / 120)
      } else sim.on = true
    }
    const drawPile = () => {
      sim.bs.forEach((b, i) => {
        const el = balls.current[i]
        if (el) el.style.transform = "translate3d(" + (b.x - b.r).toFixed(1) + "px," + (b.y - b.r).toFixed(1) + "px,0) rotate(" + b.a.toFixed(1) + "deg)"
      })
    }

    const setPose = (el: HTMLElement | null, p: Pose, bw: number, bh: number) => {
      if (!el) return
      el.style.transform =
        "translate3d(" + (p.x - bw / 2).toFixed(1) + "px," + (p.y - bh / 2).toFixed(1) + "px,0) perspective(1400px) rotateY(" + p.ry.toFixed(2) + "deg) rotate(" + p.r.toFixed(2) + "deg) scale(" + p.s.toFixed(4) + ")"
      el.style.opacity = p.o.toFixed(3)
    }
    const flag = (el: HTMLElement | null, cls: string, on: boolean) => el && el.classList.toggle(cls, on)

    const frame = (now: number) => {
      raf = 0
      const dt = Math.min(0.05, (now - lastT) / 1000)
      lastT = now
      const t = reduced ? 99 : (now - t0) / 1000
      const w = root.clientWidth
      let again = false

      // ---- stage 1: hero fan → stack → showcase staircase
      const st1 = s1.current
      const pn1 = pin1.current
      if (st1 && pn1) {
        const h = pn1.clientHeight
        const r = st1.getBoundingClientRect()
        const p = stageProgress(r.top, st1.offsetHeight, h)
        const fanIn = easeInOut(seg(t, 1.35, 2.35))
        const k1 = easeInOut(seg(p, 0.06, 0.28))
        const fanAmt = fanIn * (1 - k1)
        const cy = lerp(h * (w < 768 ? 0.6 : 0.65), h * 0.8, easeInOut(seg(p, 0.1, 0.34)))
        const m2 = easeInOut(seg(p, 0.34, 0.46))
        const s0 = stairPose(0, w, h)
        const cx = lerp(w / 2, s0.x, m2)
        const cyy = lerp(cy, s0.y, m2)
        const rise = easeOut(seg(t, 0.35, 1.25))
        for (let i = 0; i < DECK; i++) {
          let pose = mixPose(stackPose(i, DECK, cx, cyy, w, h), fanPose(i, DECK, w, h), fanAmt)
          const ti = easeInOut(seg(p, 0.44 + i * 0.02, 0.62 + i * 0.02))
          if (ti > 0) pose = mixPose(pose, stairPose(i, w, h), ti)
          if (i === DECK - 1 && t < 1.6) {
            pose = { ...pose, y: lerp(h + 260, pose.y, rise), r: lerp(-32, pose.r, easeInOut(seg(t, 0.6, 1.6))), ry: lerp(0, pose.ry, rise) }
          } else if (i < DECK - 1) pose.o = seg(t, 0.95, 1.15)
          setPose(deck.current[i], pose, 260, 282)
        }
        const ht = heroText.current
        if (ht) {
          const foot = ht.querySelector(".ea-hero-foot") as HTMLElement | null
          if (foot) {
            const f = fanPose(0, DECK, w, h)
            foot.style.top = (fanPose(3, DECK, w, h).y + 141 * f.s + 26 - ht.offsetTop).toFixed(1) + "px"
            foot.style.opacity = (1 - seg(p, 0.03, 0.12)).toFixed(3)
          }
          const a = easeInOut(seg(p, 0.04, 0.3))
          ht.style.transform = "translate3d(0," + (-a * h * 0.42).toFixed(1) + "px,0)"
          ht.style.opacity = (1 - seg(p, 0.2, 0.34)).toFixed(3)
          ht.style.visibility = p > 0.36 ? "hidden" : "visible"
        }
        flag(showText.current, "ea-in", p > 0.4)
        if (t < 2.6) again = true
      }

      // ---- stage 2: inked paragraph + riffling deck → staircase → folder
      const st2 = s2.current
      const pn2 = pin2.current
      if (st2 && pn2) {
        const h = pn2.clientHeight
        const r = st2.getBoundingClientRect()
        const p = stageProgress(r.top, st2.offsetHeight, h)
        const q = seg(p, 0, 0.32)
        const u = unitWH(w, h)
        const cx = w < 768 ? w * 0.5 : w * 0.52
        const cy = w < 768 ? h * 0.3 : h * 0.33
        for (let j = 0; j < DECK2; j++) {
          const d = j - (DECK2 - 1) / 2
          const lift = Math.max(0, Math.sin(clamp(q * 6 - (DECK2 - 1 - j) * 0.7, 0, 1) * Math.PI))
          let pose: Pose = {
            x: cx + d * 7 * u + lift * 40 * u * (j % 2 ? 1 : -1),
            y: cy - d * 3 * u - lift * 70 * u,
            s: (w < 768 ? 0.62 : 1.05) * u,
            r: d * 5 + Math.sin(q * 7 + j) * 5 + lift * 12,
            ry: -6,
            o: j === 1 ? 0 : 1,
          }
          const tj = easeInOut(seg(p, 0.34 + j * 0.015, 0.52 + j * 0.015))
          if (tj > 0) pose = mixPose(pose, stair2Pose(j, w, h), tj)
          if (j === 1) pose.o = seg(p, 0.36, 0.46) * (1 - seg(p, 0.58, 0.66))
          const order = Math.max(0, FOLDER_SLOT[j])
          const fj = easeInOut(seg(p, 0.6 + order * 0.015, 0.78 + order * 0.015))
          if (fj > 0 && j !== 1) pose = mixPose(pose, folderPose(j, w, h), fj)
          setPose(deck2.current[j], pose, 230, j === 1 ? 280 : 230)
        }
        const words = pn2.querySelectorAll(".ea-sw")
        words.forEach((el, i) => {
          ;(el as HTMLElement).style.opacity = inkAt(reduced ? 1 : q, i, words.length).toFixed(3)
        })
        const wt = whether.current
        if (wt) {
          const a = seg(p, 0.3, 0.4)
          wt.style.opacity = (1 - a).toFixed(3)
          wt.style.transform = "translate3d(0," + (-a * 60).toFixed(1) + "px,0)"
          wt.style.visibility = p > 0.42 ? "hidden" : "visible"
        }
        const fd = folder.current
        if (fd) {
          const f = folderBox(w, h)
          const a = easeOut(seg(p, 0.6, 0.74))
          fd.style.left = f.x.toFixed(1) + "px"
          fd.style.top = f.y.toFixed(1) + "px"
          fd.style.width = f.w.toFixed(1) + "px"
          fd.style.height = (f.head + 2 * f.cell + f.gap + (w < 768 ? 10 : 28 * u)).toFixed(1) + "px"
          fd.style.opacity = a.toFixed(3)
          fd.style.transform = "translate3d(0," + ((1 - a) * 40).toFixed(1) + "px,0)"
        }
        flag(vision.current, "ea-in", p > 0.66)
        flag(pn2, "ea-doodled", p > 0.7)
      }

      // ---- stage 3: banner shrinks into the centre of a portrait wall
      const st3 = s3.current
      const pn3 = pin3.current
      if (st3 && pn3) {
        const h = pn3.clientHeight
        const r = st3.getBoundingClientRect()
        const p = stageProgress(r.top, st3.offsetHeight, h)
        const b = bannerRect(p, w, h)
        const bn = banner.current
        if (bn) {
          bn.style.left = b.x.toFixed(1) + "px"
          bn.style.top = b.y.toFixed(1) + "px"
          bn.style.width = b.w.toFixed(1) + "px"
          bn.style.height = b.h.toFixed(1) + "px"
          bn.style.borderRadius = b.rad.toFixed(1) + "px"
        }
        flag(pn3, "ea-card-on", p > 0.52)
        const ar = appRow.current
        if (ar) {
          ar.style.transform = "translate3d(-50%," + (-seg(p, 0, 0.4) * h * 0.4).toFixed(1) + "px,0)"
          ar.style.opacity = (1 - seg(p, 0.12, 0.32)).toFixed(3)
        }
        const u = unitWH(w, h)
        const tw = w < 768 ? w * 0.27 : 195 * u
        const th = tw * (210 / 195)
        wall.current.forEach((el, k) => {
          if (!el) return
          const wp = wallPose(k, w, h)
          const a = easeOut(seg(p, 0.35 + (k % 5) * 0.03, 0.55 + (k % 5) * 0.03))
          const dx = (wp.x - w / 2) * (1 - a) * 0.5
          const dy = (wp.y - h * 0.53) * (1 - a) * 0.5
          el.style.width = tw.toFixed(1) + "px"
          el.style.height = th.toFixed(1) + "px"
          el.style.transform = "translate3d(" + (wp.x - tw / 2 + dx).toFixed(1) + "px," + (wp.y - th / 2 + dy).toFixed(1) + "px,0) scale(" + (0.7 + 0.3 * a).toFixed(3) + ")"
          el.style.opacity = a.toFixed(3)
        })
      }

      // ---- avatar bands drift apart with scroll
      const bd = bands.current
      if (bd) {
        const r = bd.getBoundingClientRect()
        const vh = window.innerHeight
        const pr = clamp((vh - r.top) / (vh + r.height))
        const u = unit(w)
        if (bandA.current) bandA.current.style.transform = "translate3d(" + (40 * u - pr * 420 * u).toFixed(1) + "px,0,0)"
        if (bandB.current) bandB.current.style.transform = "translate3d(" + (-380 * u + pr * 420 * u).toFixed(1) + "px,0,0)"
      }

      // ---- lime marquee + falling doodles
      const lm = limeRef.current
      if (lm) {
        const r = lm.getBoundingClientRect()
        const vh = window.innerHeight
        const tr = limeTrack.current
        if (tr) {
          const half = tr.scrollWidth / 2 || 1
          const x = ((window.scrollY * 0.6 + (reduced ? 0 : t * 40)) % half + half) % half
          tr.style.transform = "translate3d(" + (-x).toFixed(1) + "px,0,0)"
          if (!reduced && r.bottom > 0 && r.top < vh) again = true
        }
        if (r.top < vh * 0.7 && r.bottom > 0) startPile()
      }
      if (sim.on) {
        const sub = 4
        for (let k = 0; k < sub; k++) stepBalls(sim.bs, sim.W, sim.H, dt / sub)
        if (settled(sim.bs) && sim.bs.every((b) => b.y > 0)) sim.on = false
        else again = true
      }
      if (sim.started) drawPile()

      if (again) raf = requestAnimationFrame(frame)
    }
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame)
    }
    kick()

    const onPile = (e: PointerEvent) => {
      const box = pile.current
      if (!box || !sim.started || reduced) return
      const rb = box.getBoundingClientRect()
      const mx = e.clientX - rb.left
      const my = e.clientY - rb.top
      let hit = false
      for (const b of sim.bs) {
        const dx = b.x - mx
        const dy = b.y - my
        const d = Math.hypot(dx, dy)
        if (d < b.r * 2.2) {
          b.vx += (dx / (d || 1)) * 520
          b.vy -= 520 + Math.random() * 300
          hit = true
        }
      }
      if (hit) {
        sim.on = true
        kick()
      }
    }
    const pileEl = pile.current
    pileEl?.addEventListener("pointermove", onPile)

    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) if (e.isIntersecting) (e.target as HTMLElement).classList.add("ea-in")
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 },
    )
    root.querySelectorAll("[data-rv]").forEach((el) => io.observe(el))

    const onResize = () => {
      if (pile.current && sim.started) {
        sim.W = pile.current.clientWidth
        sim.H = pile.current.clientHeight
        sim.on = true
      }
      kick()
    }
    window.addEventListener("scroll", kick, { passive: true })
    window.addEventListener("resize", onResize)
    mq.addEventListener("change", onMq)
    const heroIn = window.setTimeout(() => heroText.current?.classList.add("ea-in"), reduced ? 0 : 150)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(heroIn)
      io.disconnect()
      pileEl?.removeEventListener("pointermove", onPile)
      window.removeEventListener("scroll", kick)
      window.removeEventListener("resize", onResize)
      mq.removeEventListener("change", onMq)
    }
  }, [])

  const stage = (n: number) => ({ height: "calc(" + height + " * " + n + ")" })

  const LogoSlot = (
    <a
      href="#top"
      onClick={(e) => {
        e.preventDefault()
        window.scrollTo({ top: 0, behavior: "smooth" })
      }}
      className="flex items-center h-8.5"
    >
      {/*<div className="flex size-7 items-center justify-center rounded-lg overflow-hidden shadow-xs">
        <img src="/logo.png" alt="Media Graph Logo" className="size-6 object-cover" />
      </div>*/}
      <span className="hidden sm:inline text-xs sm:text-sm font-bold tracking-tight">
        Media Graph
      </span>
    </a>
  )

  const RightContentSlot = (
    <div className="flex items-center gap-2 h-8.5">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-zinc-800 text-zinc-200 hover:bg-zinc-700 dark:bg-zinc-300 dark:text-zinc-900 transition-colors"
      >
        {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
      </button>

      <a
        href="/signin"
        className="cursor-pointer items-center gap-1.5 rounded-full bg-background px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-background/90 flex transition-colors outline-none"
      >
        <span>Sign In</span>
      </a>
    </div>
  )

  return (
    <NotchNav
      mode="overlay"
      items={NOTCH_ITEMS}
      activeId={activeNavId}
      position="top"
      logo={LogoSlot}
      rightContent={RightContentSlot}
      onActiveChange={handleNavChange}
    >
      <div ref={rootRef} className={"ea-root" + (dark ? " ea-dark" : "") + (className ? " " + className : "")} style={style}>
        <style>{EASEL_CSS}</style>

        {/* ---------- stage 1: hero → showcase ---------- */}
        <section ref={s1} id="top" className="ea-stage" style={stage(3.4)} aria-label="Introduction">
          <div ref={pin1} className="ea-pin" style={{ height }}>
            <div ref={heroText} className="ea-hero">
              <h1 className="ea-h1">
                <Words parts={["Every movie, book & song", "\n", "in one living taste graph."]} />
              </h1>
              <div className="ea-hero-foot">
                <p className="ea-fade" style={{ ["--d" as string]: "1.9s" } as CSSProperties}>
                  Save recommendations from anywhere, map your personal vibe across formats, and discover what to watch or read next with friends.
                </p>
                <div className="ea-btns ea-fade" style={{ ["--d" as string]: "2.05s" } as CSSProperties}>
                  <a className="ea-btn" href="/signup">
                    Get Started
                  </a>
                  <a className="ea-ghost" href="#work">
                    Explore the Graph
                  </a>
                </div>
              </div>
            </div>

            <div ref={showText} id="work" className="ea-show">
              <p className="ea-eyebrow">
                <Words parts={["CROSS-FORMAT DISCOVERY"]} />
              </p>
              <h2 className="ea-h2 ea-big">
                <Words parts={["Capture, match,", "\n", ["& blend taste", "ea-red"], "\n", "across every medium."]} at={2} />
              </h2>
              <p className="ea-body ea-wrapp">
                <Words
                  parts={[
                    "Save messy links from group chats, generate custom reading soundtracks offline, and find instant group consensus for Watch Night.",
                  ]}
                  at={9}
                />
              </p>
              <div className="ea-btns ea-late">
                <a className="ea-btn" href="/signup">
                  Start Your Graph
                </a>
                <a className="ea-ghost" href="#story">
                  Read More
                </a>
              </div>
            </div>

            <div className="ea-updown" aria-hidden="true">
              <Svg d={ICON.up} size={12} />
              <Svg d={ICON.down} size={12} />
            </div>

            <div className="ea-deck" aria-hidden="true">
              {DECK_IMG.map((k, i) => {
                const meta = DECK_LABELS[i]
                return (
                  <div key={k} ref={(el) => { deck.current[i] = el }} className="ea-card ea-c1">
                    <img src={media?.heroDeck[i] ?? pic(k)} alt="" width={260} height={282} draggable={false} />
                    <div
                      style={{
                        position: "absolute",
                        inset: "auto 0 0 0",
                        padding: "28px 14px 12px",
                        background: "linear-gradient(180deg, transparent, rgba(10,10,12,0.86) 65%)",
                        color: "#fff",
                        display: "flex",
                        flexDirection: "column",
                        gap: 2,
                      }}
                    >
                      <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: "0.1em", color: "#a6e8c1" }}>
                        {meta.badge}
                      </span>
                      <b style={{ fontSize: 14, fontWeight: 600 }}>{meta.title}</b>
                      <small style={{ fontSize: 11, opacity: 0.8 }}>{meta.vibe}</small>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* ---------- gateway banner ---------- */}
        <section id="gateway" className="ea-sec ea-gate" aria-label="Featured capabilities">
          <div className="ea-wrap">
            <div data-rv className="ea-gate-head">
              <p className="ea-eyebrow">
                <Words parts={["HOW IT WORKS"]} />
              </p>
              <h2 className="ea-h2">
                <Words parts={["Gateway to", "\n", "cross-media intelligence."]} at={4} />
              </h2>
            </div>
            <div className="ea-banner" data-rv>
              {SLIDES.map((k, i) => (
                <img
                  key={k}
                  src={media?.slides[i] ?? pic(k)}
                  alt={i === slide ? SLIDE_META[i].title : ""}
                  className={i === slide ? "on" : ""}
                  width={1400}
                  height={560}
                  draggable={false}
                />
              ))}
              <div
                style={{
                  position: "absolute",
                  left: 24,
                  right: 120,
                  bottom: 66,
                  color: "#fff",
                  textShadow: "0 2px 16px rgba(0,0,0,0.65)",
                  pointerEvents: "none",
                }}
              >
                <div style={{ fontSize: "clamp(18px, 2.2vw, 28px)", fontWeight: 600 }}>
                  {SLIDE_META[slide].title}
                </div>
                <div style={{ fontSize: 13.5, opacity: 0.9, maxWidth: 560, marginTop: 4 }}>
                  {SLIDE_META[slide].subtitle}
                </div>
              </div>
              <span className="ea-switch" aria-hidden="true">
                <i />
                <i />
              </span>
              <span className="ea-more" aria-hidden="true">
                <Svg d={ICON.dots} size={18} stroke={3} />
              </span>
              <a className="ea-watch" href={SLIDE_META[slide].href}>
                <Svg d={ICON.play} size={9} fill="currentColor" stroke={0} />
                Explore
              </a>
              <div className="ea-arrows">
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() => setSlide((s) => (s + SLIDES.length - 1) % SLIDES.length)}
                >
                  <Svg d={ICON.left} size={12} stroke={2} />
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => setSlide((s) => (s + 1) % SLIDES.length)}
                >
                  <Svg d={ICON.right} size={12} stroke={2} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- format pillars marquee ---------- */}
        <section className="ea-sec ea-trust" aria-label="Connected Formats">
          <div className="ea-wrap" data-rv>
            <div className="ea-trust-head">
              <div>
                <h2 className="ea-h3">
                  <Words parts={["Designed for", ["deep taste.", "ea-grey"]]} />
                </h2>
                <p className="ea-small ea-late">
                  Go beyond rigid genre labels—connect cinema, literature, and music by mood, pacing, and atmosphere.
                </p>
              </div>
              <div className="ea-mini-arrows" aria-hidden="true">
                <Svg d={ICON.left} size={11} stroke={2} />
                <Svg d={ICON.right} size={11} stroke={2} />
              </div>
            </div>
          </div>
          <div className="ea-logos" aria-label="Connected Formats">
            <div className="ea-logos-track">
              {[0, 1].map((rep) =>
                FORMAT_PILLARS.map((c, i) => (
                  <span key={rep + c} className="ea-logo-item" aria-hidden={rep === 1}>
                    <Svg d={[ICON.spark, ICON.globe, ICON.grid, ICON.eye, ICON.heart, ICON.pen][i]} size={18} />
                    {c}
                  </span>
                )),
              )}
            </div>
          </div>
        </section>

        {/* ---------- stage 2: whether → staircase → folder ---------- */}
        <section ref={s2} id="process" className="ea-stage" style={stage(3.8)} aria-label="How Media Graph works">
          <div ref={pin2} className="ea-pin" style={{ height }}>
            <div ref={whether} className="ea-whether">
              <p className="ea-ink-text">
                {"Whether you're saving a messy link from a group chat".split(" ").map((w, i) => (
                  <span key={"a" + i} className="ea-sw">
                    {w}{" "}
                  </span>
                ))}
                <br />
                {"/ or curating an".split(" ").map((w, i) => (
                  <span key={"b" + i} className="ea-sw">
                    {w}{" "}
                  </span>
                ))}
                <span className="ea-sw ea-mintw">ambient </span>
                <span className="ea-sw">soundtrack </span>
                <span className="ea-chip ea-sw">
                  <img src={pic("a3")} alt="" width={44} height={44} />
                </span>{" "}
                <span className="ea-sw">Media Graph </span>
                <br />
                {"maps your taste across movies, books".split(" ").map((w, i) => (
                  <span key={"c" + i} className="ea-sw">
                    {w}{" "}
                  </span>
                ))}
                <span className="ea-chip ea-sw">
                  <img src={pic("b3")} alt="" width={44} height={44} />
                </span>{" "}
                <span className="ea-sw">and </span>
                <span className="ea-sw">music.</span>
              </p>
              <div className="ea-iconrow" aria-hidden="true">
                <Svg d={ICON.eye} size={14} />
                <Svg d={ICON.grid} size={14} />
                <Svg d={ICON.spark} size={14} />
              </div>
            </div>

            <div ref={folder} className="ea-folder" aria-hidden="true">
              <div className="ea-folder-tab">
                <span>Social Circles</span>
                <b>
                  <i className="ea-dot" /> + Capture
                </b>
              </div>
              <div className="ea-folder-bar">
                <span>Personal Taste Vault</span>
              </div>
            </div>

            <div ref={vision} className="ea-vision">
              <span className="ea-eye">
                <Svg d={ICON.eye} size={16} />
              </span>
              <h2 className="ea-h2 ea-mid">
                <Words parts={["Zero silos.", "\n", "Private by default, social when you choose."]} />
              </h2>
              <p className="ea-small ea-wrapv">
                <Words
                  parts={[
                    "Every recommendation you save is enriched with cover art, categorized by emotional pacing, and filed into your offline-ready library.",
                  ]}
                  at={6}
                />
              </p>
              <a className="ea-textlink ea-late" href="#story">
                Read more
              </a>
            </div>
            <div className="ea-doodles" aria-hidden="true">
              {DOODLES.slice(0, 9).map((d, i) => (
                <span key={i} className="ea-doodle" style={{ ["--i" as string]: i } as CSSProperties}>
                  <Svg d={d} size={40} stroke={1.3} />
                </span>
              ))}
            </div>

            <div className="ea-deck" aria-hidden="true">
              {DECK2_IMG.map((k, j) =>
                j === 1 ? (
                  <div key="info" ref={(el) => { deck2.current[j] = el }} className="ea-card ea-info">
                    <span className="ea-info-dot" />
                    <b>
                      Where Privacy
                      <br />
                      Meets Discovery
                    </b>
                    <small>Media Graph</small>
                    <p>Your personal viewing and reading habits stay yours, while shared rooms blend vibes effortlessly.</p>
                  </div>
                ) : (
                  <div key={k + j} ref={(el) => { deck2.current[j] = el }} className="ea-card ea-c2">
                    <img
                      src={media?.privacyDeck[j > 1 ? j - 1 : 0] ?? pic(k)}
                      alt=""
                      width={230}
                      height={230}
                      draggable={false}
                    />
                  </div>
                ),
              )}
            </div>
          </div>
        </section>

        {/* ---------- avatar bands ---------- */}
        <section ref={bands} className="ea-bands" aria-label="Community Curators">
          <div ref={bandA} className="ea-band ea-band-a" aria-hidden="true">
            {AV_TOP.map((k, i) => (
              <span key={k} className="ea-av" style={{ ["--y" as string]: ((i * 37) % 5) * 12 - 24 + "px" } as CSSProperties}>
                <img src={media?.artistsTop[i] ?? pic(k)} alt="" width={88} height={88} />
              </span>
            ))}
          </div>
          <div className="ea-bands-mid" data-rv>
            <span className="ea-spark" aria-hidden="true">
              <MediaGraphBrandMark size={24} />
            </span>
            <h2 className="ea-h2 ea-center">
              <Words parts={["Break your taste out", "\n", "of platform silos"]} />
            </h2>
            <p className="ea-small ea-center">
              <Words
                parts={[
                  "Readers, cinephiles, and music lovers curating Watch Nights and Book Clubs together.",
                ]}
                at={7}
              />
            </p>
          </div>
          <div ref={bandB} className="ea-band ea-band-b" aria-hidden="true">
            {AV_BOT.map((k, i) => (
              <span key={k} className="ea-av" style={{ ["--y" as string]: ((i * 53) % 5) * 12 - 24 + "px" } as CSSProperties}>
                <img src={media?.artistsBot[i] ?? pic(k)} alt="" width={88} height={88} />
              </span>
            ))}
          </div>
        </section>

        {/* ---------- story bento (4 product features) ---------- */}
        <section id="story" className="ea-sec ea-story" aria-label="Core Features">
          <div className="ea-wrap">
            <div data-rv className="ea-center-head">
              <p className="ea-eyebrow">
                <Words parts={["PRODUCT", ["EXPERIENCE", "ea-bluew"]]} />
              </p>
              <h2 className="ea-h2 ea-center">
                <Words parts={["One graph for", "\n", "every medium you love"]} at={3} />
              </h2>
            </div>
            <div className="ea-bento">
              <div className="ea-col">
                <article className="ea-bcard ea-b1" data-rv>
                  <span className="ea-label">
                    <Svg d={ICON.play} size={8} fill="currentColor" stroke={0} /> Instant Capture
                  </span>
                  <div className="ea-pile" aria-hidden="true">
                    <img src={media?.storyPile[0] ?? pic("b3")} alt="" width={150} height={150} />
                    <img src={media?.storyPile[1] ?? pic("b1")} alt="" width={150} height={150} />
                    <img src={media?.storyPile[2] ?? pic("a6")} alt="" width={150} height={150} />
                  </div>
                  <h3 className="ea-h4">01 — Universal Smart Capture</h3>
                  <p className="ea-small">
                    Paste any messy URL, social caption, or chat recommendation. Media Graph extracts the title, creator, cover art, and mood tags automatically.
                  </p>
                  <a className="ea-chipbtn" href="#archive">
                    How it works?
                  </a>
                </article>
                <article className="ea-bcard ea-img" data-rv>
                  <div className="ea-photo">
                    <img src={media?.storyCircles ?? pic("c2")} alt="Social Circles & Group Consensus" width={550} height={300} />
                  </div>
                  <h3 className="ea-h4">03 — Social Circles & Consensus Picker</h3>
                  <p className="ea-small">
                    Create a Watch Night or Book Club room with friends and get ranked compromise picks that bridge everyone&apos;s taste profiles.
                  </p>
                  <a className="ea-chipbtn" href="#pricing">
                    See plans
                  </a>
                </article>
              </div>
              <div className="ea-col ea-col-r">
                <article className="ea-bcard ea-img" data-rv>
                  <div className="ea-photo ea-blueph">
                    <img src={media?.storySoundtracks ?? pic("c1")} alt="Cross-Media Vibe & Soundtrack Matcher" width={550} height={300} />
                  </div>
                  <h3 className="ea-h4">02 — Reading Soundtracks & Vibe Matcher</h3>
                  <p className="ea-small">
                    Select any saved book to generate matching instrumental reading scores or search your library by natural-language mood—even offline.
                  </p>
                  <a className="ea-chipbtn" href="#archive">
                    Explore bridges
                  </a>
                </article>
                <article className="ea-bcard ea-phone-wrap" data-rv>
                  <span className="ea-pen" aria-hidden="true">
                    <Svg d={ICON.spark} size={13} />
                  </span>
                  <div className="ea-phone">
                    <small>Interactive Graph</small>
                    <em>Connected by Vibe</em>
                    <b>Movies · Books · Music</b>
                    <em>Offline-First Library</em>
                    <small>Explore Your Taste Nodes</small>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- archive carousel (Cross-Media Vibe Bridges) ---------- */}
        <section id="archive" className="ea-sec ea-market" aria-label="Cross-Media Bridges">
          <div className="ea-wrap">
            <div className="ea-market-grid">
              <div data-rv className="ea-market-head">
                <p className="ea-eyebrow">
                  <Words parts={["CROSS-MEDIA", ["SYNAPSES", "ea-purplew"]]} />
                </p>
                <h2 className="ea-h2">
                  <Words parts={["Vibe Bridges", "\n", "Across Formats"]} at={2} />
                </h2>
                <p className="ea-small ea-wrapm">
                  <Words
                    parts={[
                      "Books linked to ambient soundtracks and nocturnal cinema by shared emotional pacing.",
                    ]}
                    at={5}
                  />
                </p>
                <div className="ea-mini-arrows ea-arc-arrows">
                  <button
                    type="button"
                    aria-label="Previous bridge"
                    onClick={() => setArc((a) => Math.max(0, a - 1))}
                    disabled={arc === 0}
                  >
                    <Svg d={ICON.left} size={11} stroke={2} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next bridge"
                    onClick={() => setArc((a) => Math.min(ARCHIVE.length - 4, a + 1))}
                    disabled={arc >= ARCHIVE.length - 4}
                  >
                    <Svg d={ICON.right} size={11} stroke={2} />
                  </button>
                </div>
              </div>
              <div className="ea-market-right" data-rv>
                <a className="ea-viewall" href="#archive">
                  View All
                </a>
                <div className="ea-rail">
                  <div className="ea-rail-track" style={{ ["--ci" as string]: arc } as CSSProperties}>
                    {ARCHIVE.map((a, i) => (
                      <figure
                        key={a.k}
                        className="ea-arc"
                        style={{ ["--i" as string]: i } as CSSProperties}
                      >
                        <div>
                          <img src={media?.archive[i] ?? pic(a.k)} alt={a.t} width={220} height={220} />
                        </div>
                        <figcaption>{a.t}</figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
                <div className="ea-progress" aria-hidden="true">
                  <i style={{ ["--ci" as string]: arc } as CSSProperties} />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- stage 3: banner → portrait wall ---------- */}
        <section ref={s3} className="ea-stage" style={stage(3)} aria-label="Featured taste cluster">
          <div ref={pin3} className="ea-pin" style={{ height }}>
            <div ref={appRow} className="ea-lead">
              <p className="ea-eyebrow">
                TASTE CLUSTER <span className="ea-orangew">UP CLOSE</span>
              </p>
              <h2 className="ea-h2 ea-center">
                Dune × Brian Eno,
                <br />
                mapped in real time.
              </h2>
              <p className="ea-small ea-center">
                Watch how a single book node pulls in ambient scores and brutalist sci-fi cinema around it.
              </p>
            </div>
            {WALL.map((k, i) =>
              k ? (
                <div key={k} ref={(el) => { wall.current[i] = el }} className="ea-wall" aria-hidden="true">
                  <img src={media?.wallArtists[i > 7 ? i - 1 : i] ?? pic(k)} alt="" width={195} height={210} />
                </div>
              ) : null,
            )}
            <div ref={banner} className="ea-orange">
              <img src={media?.duneBanner ?? pic("muse")} alt="Featured Taste Node — Dune & Apollo" width={780} height={920} />
              <div className="ea-orange-ui">
                <button
                  type="button"
                  className={"ea-like" + (liked ? " on" : "")}
                  aria-pressed={liked}
                  onClick={() => setLiked((l) => !l)}
                >
                  <Svg d={ICON.heart} size={10} fill={liked ? "currentColor" : "none"} stroke={2} />
                  Save Node
                </button>
                <div className="ea-by">
                  <img src={media?.curatorAvatar ?? pic("v4")} alt="" width={28} height={28} />
                  <span>
                    <b>Arrakis Reading Score</b>
                    <small>Curated Pairing</small>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- membership / plans ---------- */}
        <section id="pricing" className="ea-sec ea-price" aria-label="Plans">
          <div className="ea-wrap ea-price-grid">
            <div data-rv>
              <span className="ea-eye">
                <MediaGraphBrandMark size={20} />
              </span>
              <h2 className="ea-h3">
                <Words parts={["Start Mapping"]} />
              </h2>
              <p className="ea-small ea-wrapp">
                <Words
                  parts={[
                    "Start free with your personal offline-capable vault, or host unlimited Watch Night and Book Club rooms with friends.",
                  ]}
                  at={1}
                />
              </p>
            </div>
            <div className="ea-plans" data-rv>
              <div className="ea-plan ea-p1">
                <small>Solo Vault</small>
                <b>
                  <sup>$</sup>0<small>/mo</small>
                </b>
                <em>Unlimited personal capture &amp; offline soundtracks</em>
              </div>
              <div className="ea-plan ea-p2">
                <small>Social Club</small>
                <span className="ea-pop-pill">Popular</span>
                <b>
                  <sup>$</sup>6<small>/mo</small>
                </b>
                <em>Unlimited Watch Night &amp; Book Club rooms</em>
              </div>
              <div className="ea-plan ea-p3">
                <small>Curator Pro</small>
                <b>
                  <sup>$</sup>12<small>/mo</small>
                </b>
                <em>Public taste graph domain &amp; deep analytics</em>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- lime marquee + falling doodles ---------- */}
        <section ref={limeRef} className="ea-sec ea-lime-sec" aria-label="Interactive Vibe Pile">
          <div className="ea-lime">
            <span className="ea-water" aria-hidden="true">
              MGR
            </span>
            <div className="ea-marquee">
              <div ref={limeTrack} className="ea-mtrack">
                {[0, 1].map((rep) => (
                  <span key={rep} className="ea-mrun" aria-hidden={rep === 1}>
                    Movies · Books · Music
                    <span className="ea-mthumbs">
                      <i style={{ background: "#189e52" }} />
                      <img src={media?.ctaThumbs[0] ?? pic("a2")} alt="" width={44} height={44} />
                      <img src={media?.ctaThumbs[1] ?? pic("b4")} alt="" width={44} height={44} />
                      <small>TASTE GRAPH</small>
                    </span>
                    Reading Soundtracks
                    <span className="ea-mthumbs">
                      <img src={media?.ctaThumbs[2] ?? pic("a3")} alt="" width={44} height={44} />
                    </span>
                    Social Watch Rooms
                    <span className="ea-mthumbs">
                      <img src={media?.ctaThumbs[3] ?? pic("b6")} alt="" width={44} height={44} />
                    </span>
                    Media Graph · Curate Together
                    <span className="ea-mthumbs">
                      <img src={media?.ctaThumbs[4] ?? pic("a1")} alt="" width={44} height={44} />
                    </span>
                  </span>
                ))}
              </div>
            </div>
            <div ref={pile} className="ea-pilebox" aria-hidden="true">
              {CTA_PLATFORM_LOGOS.map((logoId, i) => (
                <span key={logoId} ref={(el) => { balls.current[i] = el }} className="ea-ball">
                  <PlatformLogo id={logoId} className="w-9 h-9" />
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- duo cards ---------- */}
        <section className="ea-sec ea-duo" aria-label="Get Started">
          <div className="ea-wrap ea-duo-grid">
            <article className="ea-meet" data-rv>
              <img src={media?.duoVault ?? pic("meet")} alt="Personal Taste Vault" width={590} height={650} />
              <div>
                <Svg d={ICON.spark} size={14} />
                <h3 className="ea-h3">
                  Build
                  <br />
                  <span>your taste vault</span>
                </h3>
                <p className="ea-small">
                  Save recommendations from anywhere, generate custom reading soundtracks, and explore your cross-media graph.
                </p>
                <a className="ea-btn ea-btn-w" href="/signup">
                  Get Started
                </a>
              </div>
            </article>
            <article className="ea-arch" data-rv>
              <img src={media?.duoWatchlist ?? pic("archive")} alt="Social Circles & Consensus" width={575} height={650} />
              <div>
                <Svg d={ICON.grid} size={14} />
                <h3 className="ea-h3">
                  Social Circles
                  <br />
                  &amp; Consensus
                </h3>
                <p className="ea-small">
                  Blend your friends&apos; libraries in real time and get the top 3 Watch Night or Book Club picks for the whole group.
                </p>
                <a className="ea-btn" href="#archive">
                  Explore Bridges
                </a>
              </div>
            </article>
          </div>
        </section>

        {/* ---------- footer ---------- */}
        <footer className="ea-foot">
          <div className="ea-wrap ea-foot-grid">
            <div>
              <h2 className="ea-h4">
                <img src="/logo.png" alt="" width={24} height={24} style={{ borderRadius: 6 }} />
                Media Graph
              </h2>
              <p className="ea-small">
                Private taste mapping and social discovery across movies, books, and music.
              </p>
              <a className="ea-mail" href="mailto:hello@mediagraph.app">
                hello@mediagraph.app
              </a>
              <div className="ea-socials">
                {[ICON.spark, ICON.globe, ICON.grid, ICON.eye].map((d, i) => (
                  <a
                    key={i}
                    href="#top"
                    aria-label={["Explore", "Web", "Graph", "Vision"][i]}
                  >
                    <Svg d={d} size={12} />
                  </a>
                ))}
              </div>
            </div>
            <ul>
              <li>
                <a href="/signin">Sign In</a>
              </li>
              <li>
                <a href="/signup">Create Account</a>
              </li>
              <li>
                <i className="ea-dot" /> <a href="#story">Reading Soundtracks</a> <span className="ea-new">New</span>
              </li>
              <li>
                <a href="#pricing">Pricing</a>
              </li>
              <li>
                <a href="#process">How It Works</a>
              </li>
              <li>
                <a href="#archive">Taste Bridges</a>
              </li>
            </ul>
            <ul>
              <li>Chrome Extension</li>
              <li>
                <i className="ea-dot" /> Offline Vault
              </li>
              <li>
                iOS &amp; Android <span className="ea-soon">Soon</span>
              </li>
            </ul>
            <ul>
              <li>Privacy &amp; Policy</li>
              <li>
                <a href="mailto:hello@mediagraph.app">Contact Us</a>
              </li>
              <li>
                API <span className="ea-soon">Soon</span>
              </li>
            </ul>
            <p className="ea-copy">© 2026 Media Graph. All rights reserved.</p>
          </div>
        </footer>
      </div>
    </NotchNav>
  )
}
