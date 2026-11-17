import { getApps, initializeApp, type FirebaseApp } from "firebase/app"
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check"
import {
  getAuth,
  signInAnonymously,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  type Auth,
} from "firebase/auth"
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getFirestore,
  type Firestore,
} from "firebase/firestore"
import { fetchAndActivate, getRemoteConfig, getValue, type RemoteConfig } from "firebase/remote-config"
import type { HybridRoutingMode } from "@media-graph/shared"

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
)

let appInstance: FirebaseApp | null = null
let dbInstance: Firestore | null = null
let authInstance: Auth | null = null
let rcInstance: RemoteConfig | null = null
let appCheckInitialized = false

export function getFirebaseServices(): {
  app: FirebaseApp | null
  db: Firestore | null
  auth: Auth | null
  remoteConfig: RemoteConfig | null
  appCheckReady: boolean
} {
  if (!isFirebaseConfigured) {
    return {
      app: null,
      db: null,
      auth: null,
      remoteConfig: null,
      appCheckReady: false,
    }
  }

  if (!appInstance) {
    appInstance = getApps().length ? getApps()[0] : initializeApp(firebaseConfig)
  }

  if (typeof window !== "undefined" && !appCheckInitialized && appInstance) {
    try {
      const debugToken = process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN
      if (debugToken) {
        ;(self as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN =
          debugToken === "true" ? true : debugToken
      }
      const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY
      if (siteKey) {
        initializeAppCheck(appInstance, {
          provider: new ReCaptchaEnterpriseProvider(siteKey),
          isTokenAutoRefreshEnabled: true,
        })
        appCheckInitialized = true
      }
    } catch {
      // Ignore duplicate initialization in HMR
    }
  }

  if (!dbInstance && appInstance) {
    try {
      dbInstance = initializeFirestore(appInstance, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      })
    } catch {
      dbInstance = getFirestore(appInstance)
    }
  }

  if (!authInstance && appInstance) {
    authInstance = getAuth(appInstance)
  }

  if (typeof window !== "undefined" && !rcInstance && appInstance) {
    try {
      rcInstance = getRemoteConfig(appInstance)
      rcInstance.settings.minimumFetchIntervalMillis = 60000
      rcInstance.defaultConfig = {
        hybrid_mode: "prefer_on_device",
      }
    } catch {
      // Ignore SSR/unsupported environments
    }
  }

  return {
    app: appInstance,
    db: dbInstance,
    auth: authInstance,
    remoteConfig: rcInstance,
    appCheckReady: appCheckInitialized || Boolean(process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN),
  }
}

export async function signInGuestJudge() {
  const { auth } = getFirebaseServices()
  if (!auth) {
    return { uid: "local-guest", displayName: "Guest Curator", isAnonymous: true }
  }
  const cred = await signInAnonymously(auth)
  return {
    uid: cred.user.uid,
    displayName: "Guest Curator",
    isAnonymous: cred.user.isAnonymous,
  }
}

export async function signInWithGoogleAccount() {
  const { auth } = getFirebaseServices()
  if (!auth) {
    return { uid: "curator-local-user", displayName: "Solo Curator", isAnonymous: false }
  }
  const provider = new GoogleAuthProvider()
  const cred = await signInWithPopup(auth, provider)
  return {
    uid: cred.user.uid,
    displayName: cred.user.displayName ?? "Curator",
    isAnonymous: false,
  }
}

export async function signInWithEmail(email: string, password: string) {
  const { auth } = getFirebaseServices()
  if (!auth) {
    return { uid: "local-" + email, displayName: email.split("@")[0], email }
  }
  const cred = await signInWithEmailAndPassword(auth, email, password)
  return {
    uid: cred.user.uid,
    displayName: cred.user.displayName ?? email.split("@")[0],
    email: cred.user.email,
  }
}

export async function registerWithEmail(email: string, password: string, displayName?: string) {
  const { auth } = getFirebaseServices()
  if (!auth) {
    return { uid: "local-" + email, displayName: displayName || email.split("@")[0], email }
  }
  const cred = await createUserWithEmailAndPassword(auth, email, password)
  if (displayName) {
    await updateProfile(cred.user, { displayName })
  }
  return {
    uid: cred.user.uid,
    displayName: displayName || cred.user.displayName || email.split("@")[0],
    email: cred.user.email,
  }
}

export async function resetUserPassword(email: string) {
  const { auth } = getFirebaseServices()
  if (!auth) {
    return true
  }
  await sendPasswordResetEmail(auth, email)
  return true
}

export async function fetchRemoteHybridMode(): Promise<HybridRoutingMode> {
  const { remoteConfig } = getFirebaseServices()
  if (!remoteConfig) return "prefer_on_device"
  try {
    await fetchAndActivate(remoteConfig)
    const val = getValue(remoteConfig, "hybrid_mode").asString()
    return val === "prefer_cloud" ? "prefer_cloud" : "prefer_on_device"
  } catch {
    return "prefer_on_device"
  }
}
