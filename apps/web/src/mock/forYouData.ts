const IMG_BASE = "https://kedhar-components.pages.dev/easel-showcase-template/"
const pic = (k: string) => `${IMG_BASE}${k}.webp`

export interface ForYouRecommendation {
  id: string
  mediaType: "movie" | "book" | "music"
  eyebrow: string
  title: string
  synopsis: string
  aiMatchPercent: number
  ratingScore: string
  ratingLabel: string
  classificationCode: string
  durationPill: string
  platformPill: string
  contextActionLabel: string
  heroImage: string
  contextImage: string
  cardAccentBg: string
  listHeading: string
  listItems: string[]
  statNumber: string
  statLabel: string
  creatorRole: string
  creatorName: string
  creatorAvatar: string
  playLabel: string
  playDuration: string
  addButtonLabel: string
  addedButtonLabel: string
  matchReason: string
}
