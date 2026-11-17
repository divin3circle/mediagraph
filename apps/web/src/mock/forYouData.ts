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

export const FOR_YOU_ITEMS: ForYouRecommendation[] = [
  {
    id: "rec-br2049",
    mediaType: "movie",
    eyebrow: "ABOUT FILM",
    title: "Blade Runner 2049",
    synopsis:
      "Thirty years after the events of the first film, a new blade runner, LAPD Officer K, unearths a long-buried secret that has the potential to plunge what's left of society into chaos—leading him on a quest to find Rick Deckard.",
    aiMatchPercent: 97,
    ratingScore: "8.5",
    ratingLabel: "IMDB RATING",
    classificationCode: "R",
    durationPill: "2h 44m",
    platformPill: "MUBI",
    contextActionLabel: "Online cinema",
    heroImage: pic("b4"),
    contextImage: pic("gate"),
    cardAccentBg: "#b84a27",
    listHeading: "STARRING",
    listItems: [
      "Ryan Gosling",
      "Harrison Ford",
      "Ana de Armas",
      "Sylvia Hoeks",
      "Robin Wright",
    ],
    statNumber: "5",
    statLabel: "OSCAR",
    creatorRole: "DIRECTOR",
    creatorName: "DENIS VILLENEUVE",
    creatorAvatar: pic("v4"),
    playLabel: "Play Trailer",
    playDuration: "2:34",
    addButtonLabel: "Add to Watchlist",
    addedButtonLabel: "In Watchlist",
    matchReason: "Matched from your Dune & Neuromancer taste nodes",
  },
  {
    id: "rec-dune-book",
    mediaType: "book",
    eyebrow: "ABOUT BOOK",
    title: "Dune",
    synopsis:
      "Set on the desert planet Arrakis, Dune is the story of the boy Paul Atreides, heir to a noble family tasked with ruling an inhospitable world where the only thing of value is the 'spice' melange—a drug capable of extending life and enhancing consciousness.",
    aiMatchPercent: 98,
    ratingScore: "4.6",
    ratingLabel: "GOODREADS",
    classificationCode: "HC",
    durationPill: "688p",
    platformPill: "Kindle",
    contextActionLabel: "Reading score",
    heroImage: pic("a1"),
    contextImage: pic("c3"),
    cardAccentBg: "#9a3b26",
    listHeading: "THEMES & VIBES",
    listItems: [
      "Desert Mysticism",
      "Ecological Epic",
      "Imperial Intrigue",
      "Prophetic Dread",
      "Slow-Burn Worldbuilding",
    ],
    statNumber: "9",
    statLabel: "BRIDGES",
    creatorRole: "AUTHOR",
    creatorName: "FRANK HERBERT",
    creatorAvatar: pic("v12"),
    playLabel: "Play Reading Score",
    playDuration: "4:18",
    addButtonLabel: "Add to Reading List",
    addedButtonLabel: "In Reading List",
    matchReason: "Bridges your Brian Eno & Denis Villeneuve nodes",
  },
  {
    id: "rec-in-rainbows",
    mediaType: "music",
    eyebrow: "ABOUT ALBUM & ARTIST",
    title: "In Rainbows",
    synopsis:
      "Radiohead's seventh studio album trades cold digital paranoia for warm, intimate guitar arpeggios, propulsive live percussion, and falsetto vulnerability—creating a nocturnal sonic architecture that pairs effortlessly with rainy-night fiction.",
    aiMatchPercent: 96,
    ratingScore: "9.3",
    ratingLabel: "PITCHFORK",
    classificationCode: "LP",
    durationPill: "42m",
    platformPill: "Spotify",
    contextActionLabel: "Open in Spotify",
    heroImage: pic("b6"),
    contextImage: pic("c4"),
    cardAccentBg: "#a8382b",
    listHeading: "STANDOUT TRACKS",
    listItems: [
      "15 Step",
      "Nude",
      "Weird Fishes / Arpeggi",
      "All I Need",
      "Reckoner",
    ],
    statNumber: "10",
    statLabel: "TRACKS",
    creatorRole: "ARTIST",
    creatorName: "RADIOHEAD",
    creatorAvatar: pic("w3"),
    playLabel: "Play Album Preview",
    playDuration: "0:30",
    addButtonLabel: "Add to Playlist",
    addedButtonLabel: "Added to Playlist",
    matchReason: "Synced with your Spotify rotation & Murakami books",
  },
  {
    id: "rec-past-lives",
    mediaType: "movie",
    eyebrow: "ABOUT FILM",
    title: "Past Lives",
    synopsis:
      "Nora and Hae Sung, two deeply connected childhood friends, are wrested apart after Nora's family emigrates from South Korea. Two decades later, they are reunited in New York for one fateful week as they confront notions of destiny, love, and the choices that make a life.",
    aiMatchPercent: 95,
    ratingScore: "8.4",
    ratingLabel: "IMDB RATING",
    classificationCode: "PG",
    durationPill: "1h 46m",
    platformPill: "Apple TV+",
    contextActionLabel: "Online cinema",
    heroImage: pic("a4"),
    contextImage: pic("muse"),
    cardAccentBg: "#8f392c",
    listHeading: "STARRING",
    listItems: [
      "Greta Lee",
      "Teo Yoo",
      "John Magaro",
      "Moon Seung-ah",
      "Ji Hye Yoon",
    ],
    statNumber: "2",
    statLabel: "OSCAR NOM",
    creatorRole: "DIRECTOR",
    creatorName: "CELINE SONG",
    creatorAvatar: pic("v9"),
    playLabel: "Play Trailer",
    playDuration: "2:21",
    addButtonLabel: "Add to Watchlist",
    addedButtonLabel: "In Watchlist",
    matchReason: "Matched from your Norwegian Wood & Bill Evans nodes",
  },
  {
    id: "rec-piranesi",
    mediaType: "book",
    eyebrow: "ABOUT BOOK",
    title: "Piranesi",
    synopsis:
      "Piranesi's house is no ordinary building: its rooms are infinite, its corridors endless, its walls are lined with thousands upon thousands of statues. Within the labyrinth of halls an ocean is imprisoned; waves thunder up staircases, rooms are flooded in an instant.",
    aiMatchPercent: 94,
    ratingScore: "4.4",
    ratingLabel: "GOODREADS",
    classificationCode: "HC",
    durationPill: "272p",
    platformPill: "Apple Books",
    contextActionLabel: "Reading score",
    heroImage: pic("a5"),
    contextImage: pic("c5"),
    cardAccentBg: "#9b4228",
    listHeading: "THEMES & VIBES",
    listItems: [
      "Liminal Architecture",
      "Cosmic Solitude",
      "Tidal Labyrinth",
      "Classical Statuary",
      "Quiet Wonder",
    ],
    statNumber: "6",
    statLabel: "BRIDGES",
    creatorRole: "AUTHOR",
    creatorName: "SUSANNA CLARKE",
    creatorAvatar: pic("w11"),
    playLabel: "Play Reading Score",
    playDuration: "3:45",
    addButtonLabel: "Add to Reading List",
    addedButtonLabel: "In Reading List",
    matchReason: "Matched from your Max Richter & Borges taste cluster",
  },
  {
    id: "rec-apollo",
    mediaType: "music",
    eyebrow: "ABOUT ALBUM & ARTIST",
    title: "Apollo: Atmospheres",
    synopsis:
      "Originally composed by Brian Eno, Daniel Lanois, and Roger Eno for Al Reinert's documentary on the Apollo moon missions, this landmark ambient work blends weightless pedal-steel guitar with cavernous synthesizer horizons—the ultimate companion score for speculative fiction.",
    aiMatchPercent: 99,
    ratingScore: "9.5",
    ratingLabel: "PITCHFORK",
    classificationCode: "LP",
    durationPill: "49m",
    platformPill: "Apple Music",
    contextActionLabel: "Listen now",
    heroImage: pic("a6"),
    contextImage: pic("b5"),
    cardAccentBg: "#a64526",
    listHeading: "STANDOUT TRACKS",
    listItems: [
      "An Ending (Ascent)",
      "Weightless",
      "Deep Blue Day",
      "Drift",
      "Always Returning",
    ],
    statNumber: "12",
    statLabel: "TRACKS",
    creatorRole: "ARTIST",
    creatorName: "BRIAN ENO",
    creatorAvatar: pic("v14"),
    playLabel: "Play Track Preview",
    playDuration: "0:30",
    addButtonLabel: "Add to Playlist",
    addedButtonLabel: "Added to Playlist",
    matchReason: "99% Vibe Resonance with your Dune reading session",
  },
]
