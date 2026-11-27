import { getDownloadURL, ref, uploadBytes } from "firebase/storage"
import { getFirebaseServices } from "./firebase"

export const PROFILE_IMAGE_MAX_BYTES = 2 * 1024 * 1024

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
}

export type ProfileImageKind = "avatar" | "banner"

export function validateProfileImage(file: File): string | null {
  if (!file.type.startsWith("image/")) return "That file is not an image."
  if (!(file.type in EXT_BY_MIME)) return "Use a JPG, PNG, WebP or GIF image."
  if (file.size > PROFILE_IMAGE_MAX_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1)
    return `Image is ${mb} MB - the limit is 2 MB.`
  }
  return null
}

export async function uploadProfileImage(
  uid: string,
  kind: ProfileImageKind,
  file: File,
): Promise<string> {
  const invalid = validateProfileImage(file)
  if (invalid) throw new Error(invalid)

  const { storage } = getFirebaseServices()
  if (!storage) throw new Error("Firebase Storage is not configured for this app.")

  const ext = EXT_BY_MIME[file.type]
  const path = `users/${uid}/${kind}.${ext}`
  await uploadBytes(ref(storage, path), file, { contentType: file.type })
  return getDownloadURL(ref(storage, path))
}
