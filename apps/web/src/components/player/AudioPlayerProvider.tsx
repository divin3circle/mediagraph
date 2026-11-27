"use client"

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { useToast } from "@/components/ui/ToastProvider"
import { fetchItunesSongs } from "@/lib/itunesPreviewCache"
import MiniPlayer from "./MiniPlayer"

export interface PlayerTrack {
  id: string
  title: string
  artist: string
  coverUrl: string
  duration?: string
  previewUrl?: string
}

interface AudioPlayerContextValue {
  currentTrack: PlayerTrack | null
  isPlaying: boolean
  currentTime: number
  duration: number
  playTrack: (track: PlayerTrack) => void
  toggleTrack: (track: PlayerTrack) => void
  togglePlay: () => void
  seek: (seconds: number) => void
  close: () => void
  isActive: (trackId: string) => boolean
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null)

async function lookupPreviewUrl(track: PlayerTrack): Promise<string | undefined> {
  if (track.previewUrl) return track.previewUrl
  const hits = await fetchItunesSongs(`${track.title} ${track.artist}`, 1)
  return hits[0]?.previewUrl
}

export function AudioPlayerProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast()
  const [currentTrack, setCurrentTrack] = useState<PlayerTrack | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const requestIdRef = useRef(0)

  const ensureAudio = () => {
    if (audioRef.current) return audioRef.current
    const audio = new Audio()
    audio.preload = "auto"
    audio.addEventListener("timeupdate", () => setCurrentTime(audio.currentTime))
    audio.addEventListener("loadedmetadata", () => setDuration(audio.duration))
    audio.addEventListener("ended", () => {
      setIsPlaying(false)
      setCurrentTime(0)
    })
    audio.addEventListener("play", () => setIsPlaying(true))
    audio.addEventListener("pause", () => setIsPlaying(false))
    audioRef.current = audio
    return audio
  }

  useEffect(() => {
    return () => {
      audioRef.current?.pause()
      audioRef.current = null
    }
  }, [])

  const playTrack = useCallback(
    (track: PlayerTrack) => {
      const requestId = ++requestIdRef.current
      void (async () => {
        const previewUrl = await lookupPreviewUrl(track)
        if (requestId !== requestIdRef.current) return
        if (!previewUrl) {
          audioRef.current?.pause()
          setCurrentTrack(null)
          setCurrentTime(0)
          setDuration(0)
          showToast({
            title: "No audio preview available",
            description: track.title,
            variant: "default",
          })
          return
        }
        const audio = ensureAudio()
        setCurrentTrack({ ...track, previewUrl })
        setCurrentTime(0)
        setDuration(0)
        audio.src = previewUrl
        void audio.play().catch(() => setIsPlaying(false))
      })()
    },
    [showToast],
  )

  const togglePlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !currentTrack) return
    if (audio.paused) {
      void audio.play().catch(() => setIsPlaying(false))
    } else {
      audio.pause()
    }
  }, [currentTrack])

  const toggleTrack = useCallback(
    (track: PlayerTrack) => {
      if (currentTrack?.id === track.id) {
        togglePlay()
        return
      }
      playTrack(track)
    },
    [currentTrack, playTrack, togglePlay],
  )

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = seconds
    setCurrentTime(seconds)
  }, [])

  const close = useCallback(() => {
    requestIdRef.current += 1
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      audio.removeAttribute("src")
      audio.load()
    }
    setCurrentTrack(null)
    setCurrentTime(0)
    setDuration(0)
  }, [])

  const isActive = useCallback(
    (trackId: string) => currentTrack?.id === trackId && isPlaying,
    [currentTrack, isPlaying],
  )

  return (
    <AudioPlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        playTrack,
        toggleTrack,
        togglePlay,
        seek,
        close,
        isActive,
      }}
    >
      {children}
      <MiniPlayer />
    </AudioPlayerContext.Provider>
  )
}

export function useAudioPlayer(): AudioPlayerContextValue {
  const ctx = useContext(AudioPlayerContext)
  if (!ctx) {
    throw new Error("useAudioPlayer must be used inside <AudioPlayerProvider>")
  }
  return ctx
}
