import crypto from "crypto"
import { NextResponse } from "next/server"

function base64Url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input
  return buf
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
}

export async function GET() {
  const teamId = process.env.APPLE_TEAM_ID
  const keyId = process.env.APPLE_KEY_ID
  const rawPrivateKey = process.env.APPLE_PRIVATE_KEY

  if (!teamId || !keyId || !rawPrivateKey) {
    return NextResponse.json({
      configured: false,
      developerToken: null,
    })
  }

  try {
    const privateKey = rawPrivateKey.replace(/\\n/g, "\n")
    const now = Math.floor(Date.now() / 1000)
    const exp = now + 60 * 60 * 24 * 30 // 30 days

    const header = base64Url(JSON.stringify({ alg: "ES256", kid: keyId }))
    const payload = base64Url(JSON.stringify({ iss: teamId, iat: now, exp }))
    const signingInput = `${header}.${payload}`

    const signature = crypto.sign("sha256", Buffer.from(signingInput), {
      key: privateKey,
      dsaEncoding: "ieee-p1363",
    })

    const developerToken = `${signingInput}.${base64Url(signature)}`

    return NextResponse.json({
      configured: true,
      developerToken,
    })
  } catch (err) {
    return NextResponse.json(
      {
        configured: false,
        error: err instanceof Error ? err.message : "Failed to mint Apple Music token",
      },
      { status: 500 },
    )
  }
}
