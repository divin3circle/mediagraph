"use client"

import React, { createContext, useCallback, useContext, useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import {
  getFirebaseServices,
  getLocalAuthSession,
  signOutUser,
  type AuthSessionUser,
} from "@/lib/firebase"
import { ensureUserProfile, getUserProfile, type AccessStatus, type UserProfile } from "@/lib/userProfile"
import { resolveAccess } from "@/lib/accessGate"

export interface AuthContextValue {
  user: AuthSessionUser | null
  profile: UserProfile | null
  loading: boolean
  access: AccessStatus | "loading"
  isAdmin: boolean
  refreshProfile: () => Promise<UserProfile | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthSessionUser | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [access, setAccess] = useState<AccessStatus | "loading">("loading")
  const [isAdmin, setIsAdmin] = useState(false)

  const syncUserProfile = useCallback(async (sessionUser: AuthSessionUser | null) => {
    if (!sessionUser) {
      setProfile(null)
      setAccess("loading")
      setIsAdmin(false)
      return null
    }
    const existing = await getUserProfile(sessionUser.uid)
    const resolved = existing ?? (await ensureUserProfile(sessionUser))
    setProfile(resolved)
    const verdict = await resolveAccess(sessionUser.uid, sessionUser.email, resolved)
    setAccess(verdict.status)
    setIsAdmin(verdict.isAdmin)
    return resolved
  }, [])

  useEffect(() => {
    const { auth } = getFirebaseServices()

    if (!auth) {
      const loadLocal = async () => {
        const localUser = getLocalAuthSession()
        setUser(localUser)
        await syncUserProfile(localUser)
        setLoading(false)
      }
      void loadLocal()

      const onAuthChange = () => {
        setLoading(true)
        void loadLocal()
      }
      window.addEventListener("mediagraph-auth-change", onAuthChange)
      return () => window.removeEventListener("mediagraph-auth-change", onAuthChange)
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser || fbUser.isAnonymous) {
        setUser(null)
        setProfile(null)
        setLoading(false)
        return
      }
      const mapped: AuthSessionUser = {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName ?? fbUser.email?.split("@")[0] ?? "Curator",
        photoURL: fbUser.photoURL,
      }
      setUser(mapped)
      await syncUserProfile(mapped)
      setLoading(false)
    })

    return () => unsubscribe()
  }, [syncUserProfile])

  const refreshProfile = useCallback(async () => {
    if (!user) return null
    return syncUserProfile(user)
  }, [user, syncUserProfile])

  const signOut = useCallback(async () => {
    await signOutUser()
    setUser(null)
    setProfile(null)
    setAccess("loading")
    setIsAdmin(false)
  }, [])

  return (
    <AuthContext.Provider value={{ user, profile, loading, access, isAdmin, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>")
  }
  return ctx
}
