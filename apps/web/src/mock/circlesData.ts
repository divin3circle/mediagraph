import type React from "react"
import { BookOpen, Film, Headphones, Layers } from "lucide-react"
import type {
  RoomConsensusPick,
  RoomMemberProfile,
  SocialCircleRoomType,
} from "@media-graph/shared"

export interface CircleMember extends Omit<RoomMemberProfile, "userId" | "avatarPic"> {
  uid: string
  userId?: string
  avatarPic?: string
  initials: string
  accent: string
  activeTonight: boolean
}

export interface SocialCircle {
  id: string
  name: string
  roomType: SocialCircleRoomType
  inviteCode: string
  members: CircleMember[]
  lockedTitle?: string
}

export interface ConsensusCard extends RoomConsensusPick {
  id: string
  coverUrl: string
  votes: number
  userVoted: boolean
}

export const CIRCLE_DEFAULT_COVERS: string[] = [
  "https://image.tmdb.org/t/p/w500/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg",
  "https://image.tmdb.org/t/p/w500/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg",
  "https://image.tmdb.org/t/p/w500/pEzNVQfdzYDzVK0XqxERIw2x2se.jpg",
  "https://image.tmdb.org/t/p/w500/8BgGbbWiLNhPtkMkN0gGTnbtvBv.jpg",
  "https://image.tmdb.org/t/p/w500/eCOtqtfvn7mxGl6nfmq4b1exJRc.jpg",
  "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/dd/50/c7/dd50c790-99ac-d3d0-f688-167c4c4f4c84/634904032463.png/600x600bb.jpg",
  "https://is1-ssl.mzstatic.com/image/thumb/Music128/v4/99/3b/d1/993bd1fa-13ab-7898-6993-bc4da32be961/00724356364752.rgb.jpg/600x600bb.jpg",
  "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/9b/dc/4e/9bdc4ea6-89dc-bd60-2252-63ec068eed66/5050580665347.png/600x600bb.jpg",
  "https://image.tmdb.org/t/p/w500/iiZZdoQBEYBv6id8su7ImL0oCbD.jpg",
  "https://image.tmdb.org/t/p/w500/RYMX2wcKCBAr24UyPD7xwmjaTn.jpg",
]

export const SEED_CIRCLES: SocialCircle[] = [
  {
    id: "circle-watch",
    name: "Friday Watch Night",
    roomType: "watch_night",
    inviteCode: "MG-WATCH-42",
    members: [
      {
        uid: "u-you",
        displayName: "You",
        initials: "YO",
        accent: "#10b981",
        topVibes: ["slow-burn", "liminal-architecture"],
        sampleTitles: ["Dune", "Past Lives"],
        activeTonight: true,
      },
      {
        uid: "u-maya",
        displayName: "Maya",
        initials: "MY",
        accent: "#8b5cf6",
        topVibes: ["quiet-longing", "analog-warmth"],
        sampleTitles: ["Her", "Before Sunrise"],
        activeTonight: true,
      },
      {
        uid: "u-tariq",
        displayName: "Tariq",
        initials: "TQ",
        accent: "#f59e0b",
        topVibes: ["neon-noir", "cosmic-solitude"],
        sampleTitles: ["Blade Runner 2049", "Arrival"],
        activeTonight: true,
      },
      {
        uid: "u-elena",
        displayName: "Elena",
        initials: "EL",
        accent: "#ec4899",
        topVibes: ["in-yun-destiny", "measured"],
        sampleTitles: ["After Yang", "In the Mood for Love"],
        activeTonight: true,
      },
    ],
  },
  {
    id: "circle-books",
    name: "Sunday Spine Club",
    roomType: "book_club",
    inviteCode: "MG-BOOKS-19",
    members: [
      {
        uid: "u-you",
        displayName: "You",
        initials: "YO",
        accent: "#10b981",
        topVibes: ["desert-mysticism", "philosophical-wonder"],
        sampleTitles: ["Dune", "Piranesi"],
        activeTonight: true,
      },
      {
        uid: "u-sam",
        displayName: "Sam",
        initials: "SM",
        accent: "#3b82f6",
        topVibes: ["neon-noir", "liminal-architecture"],
        sampleTitles: ["The City & The City", "Neuromancer"],
        activeTonight: true,
      },
      {
        uid: "u-nora",
        displayName: "Nora",
        initials: "NR",
        accent: "#f43f5e",
        topVibes: ["quiet-longing", "poetic"],
        sampleTitles: ["Invisible Cities", "Never Let Me Go"],
        activeTonight: true,
      },
    ],
  },
  {
    id: "circle-listen",
    name: "Late-Night Vinyl",
    roomType: "listening_circle",
    inviteCode: "MG-VINYL-88",
    members: [
      {
        uid: "u-you",
        displayName: "You",
        initials: "YO",
        accent: "#10b981",
        topVibes: ["analog-warmth", "cosmic-solitude"],
        sampleTitles: ["Promises", "Async"],
        activeTonight: true,
      },
      {
        uid: "u-kofi",
        displayName: "Kofi",
        initials: "KF",
        accent: "#14b8a6",
        topVibes: ["hypnotic-pulse", "rain-soaked"],
        sampleTitles: ["Selected Ambient Works", "Untrue"],
        activeTonight: true,
      },
      {
        uid: "u-maya",
        displayName: "Maya",
        initials: "MY",
        accent: "#8b5cf6",
        topVibes: ["quiet-longing", "autumnal"],
        sampleTitles: ["For Emma, Forever Ago", "Moon Safari"],
        activeTonight: true,
      },
    ],
  },
  {
    id: "circle-mixed",
    name: "Weekend Salon",
    roomType: "mixed",
    inviteCode: "MG-SALON-07",
    members: [
      {
        uid: "u-you",
        displayName: "You",
        initials: "YO",
        accent: "#10b981",
        topVibes: ["liminal-architecture", "slow-burn"],
        sampleTitles: ["Dune", "Piranesi"],
        activeTonight: true,
      },
      {
        uid: "u-elena",
        displayName: "Elena",
        initials: "EL",
        accent: "#ec4899",
        topVibes: ["quiet-longing", "analog-warmth"],
        sampleTitles: ["After Yang", "Async"],
        activeTonight: true,
      },
    ],
  },
]

export const ROOM_META: Record<
  SocialCircleRoomType,
  { label: string; listLabel: string; icon: React.ComponentType<{ className?: string }> }
> = {
  watch_night: { label: "Watch Night", listLabel: "Watchlist", icon: Film },
  book_club: { label: "Book Club", listLabel: "Reading List", icon: BookOpen },
  listening_circle: { label: "Listening Circle", listLabel: "Playlist", icon: Headphones },
  mixed: { label: "Cross-Media", listLabel: "Curated Bundle", icon: Layers },
}
