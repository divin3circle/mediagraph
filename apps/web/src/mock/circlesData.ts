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
  simulated?: boolean
}

export interface SocialCircle {
  id: string
  name: string
  roomType: SocialCircleRoomType
  inviteCode: string
  members: CircleMember[]
  lockedTitle?: string
  votes?: Record<string, string[]>
  simulationEnabled?: boolean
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

export const ROOM_META: Record<
  SocialCircleRoomType,
  { label: string; listLabel: string; icon: React.ComponentType<{ className?: string }> }
> = {
  watch_night: { label: "Watch Night", listLabel: "Watchlist", icon: Film },
  book_club: { label: "Book Club", listLabel: "Reading List", icon: BookOpen },
  listening_circle: { label: "Listening Circle", listLabel: "Playlist", icon: Headphones },
  mixed: { label: "Cross-Media", listLabel: "Curated Bundle", icon: Layers },
}
