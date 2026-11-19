import MediaGraphLanding from "@/components/landing/MediaGraphLanding"
import { getLandingMedia } from "@/lib/landingMedia"

export const revalidate = 86400

export default async function HomePage() {
  const media = await getLandingMedia()
  return <MediaGraphLanding media={media} />
}
