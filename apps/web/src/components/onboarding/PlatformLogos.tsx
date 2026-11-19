"use client"

import React from "react"

export function PlatformLogo({ id, className = "size-6" }: { id: string; className?: string }) {
  switch (id) {
    case "apple-music":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#FA243C" />
          <path
            d="M15.8 6.4v8.2a2.1 2.1 0 1 1-1.4-1.98V9.2l-4.4 1v5.6a2.1 2.1 0 1 1-1.4-1.98V8.1c0-.5.35-.94.84-1.05l5.4-1.22c.53-.12.96.28.96.57Z"
            fill="#fff"
          />
        </svg>
      )
    case "spotify":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="11" fill="#1DB954" />
          <path
            d="M7.2 9.7c3.3-1 6.9-.8 9.9.6M7.9 12.6c2.7-.8 5.6-.6 8.1.5M8.7 15.3c2-.6 4.2-.4 6 .4"
            stroke="#fff"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      )
    case "youtube-music":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="11" fill="#FF0000" />
          <circle cx="12" cy="12" r="7.2" stroke="#fff" strokeWidth="1.3" />
          <path d="M10.2 9.2 15.2 12l-5 2.8V9.2Z" fill="#fff" />
        </svg>
      )
    case "tidal":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#0F0F10" />
          <path
            d="M6.5 8.5 9 11l-2.5 2.5L4 11l2.5-2.5Zm5.5 0L14.5 11 12 13.5 9.5 11 12 8.5Zm5.5 0L20 11l-2.5 2.5L15 11l2.5-2.5ZM12 14l2.5 2.5L12 19l-2.5-2.5L12 14Z"
            fill="#fff"
          />
        </svg>
      )
    case "soundcloud":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#FF5500" />
          <path
            d="M5 14.5v-2m2 2v-3.5m2 3.5V9.5m2.2 5V8.3a3.6 3.6 0 0 1 6.2 2.4 2.4 2.4 0 0 1-.4 4.8H11.2"
            stroke="#fff"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      )
    case "netflix":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#141414" />
          <path d="M7.5 5.5h2.6l3.8 10.6V5.5h2.6v13h-2.6l-3.8-10.6v10.6H7.5v-13Z" fill="#E50914" />
        </svg>
      )
    case "mubi":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#001489" />
          <circle cx="8" cy="8.5" r="1.4" fill="#fff" />
          <circle cx="12" cy="8.5" r="1.4" fill="#fff" />
          <circle cx="8" cy="12" r="1.4" fill="#fff" />
          <circle cx="12" cy="12" r="1.4" fill="#fff" />
          <circle cx="16" cy="12" r="1.4" fill="#fff" />
          <circle cx="8" cy="15.5" r="1.4" fill="#fff" />
          <circle cx="12" cy="15.5" r="1.4" fill="#fff" />
        </svg>
      )
    case "letterboxd":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#14181C" />
          <circle cx="7.6" cy="12" r="2.8" fill="#FF8000" />
          <circle cx="12" cy="12" r="2.8" fill="#00E054" />
          <circle cx="16.4" cy="12" r="2.8" fill="#40BCF4" />
        </svg>
      )
    case "apple-tv":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#111113" />
          <text
            x="12"
            y="15.5"
            textAnchor="middle"
            fill="#fff"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="system-ui, sans-serif"
          >
            tv+
          </text>
        </svg>
      )
    case "prime":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#00A8E1" />
          <path
            d="M6.5 14.2c3.2 2.2 7.8 2.2 11 0M15.8 13.4l2.1.7-.7 2.1"
            stroke="#fff"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case "criterion":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#18181B" />
          <path
            d="M15.5 8.5a4.8 4.8 0 1 0 0 7"
            stroke="#fff"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      )
    case "goodreads":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#F4F1EA" />
          <text
            x="12"
            y="16"
            textAnchor="middle"
            fill="#553B08"
            fontSize="13.5"
            fontWeight="700"
            fontFamily="Georgia, serif"
          >
            g
          </text>
        </svg>
      )
    case "kindle":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#1A1F2C" />
          <path
            d="M8.5 7v10M8.5 12.2l5.2-4.8M10.4 10.6l3.8 6.4"
            stroke="#38BDF8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case "storygraph":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#0E7490" />
          <rect x="6.5" y="10" width="2.4" height="7" rx="1" fill="#fff" />
          <rect x="10.8" y="7" width="2.4" height="10" rx="1" fill="#fff" />
          <rect x="15.1" y="12" width="2.4" height="5" rx="1" fill="#fff" />
        </svg>
      )
    case "apple-books":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#FF6B00" />
          <path
            d="M6.5 8.5c2-.8 4-.4 5.5.8 1.5-1.2 3.5-1.6 5.5-.8v7.8c-2-.8-4-.4-5.5.8-1.5-1.2-3.5-1.6-5.5-.8V8.5Z"
            fill="#fff"
          />
        </svg>
      )
    case "kobo":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#BF0000" />
          <text
            x="12"
            y="16"
            textAnchor="middle"
            fill="#fff"
            fontSize="12"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            k
          </text>
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="#27272a" />
          <circle cx="12" cy="12" r="4" fill="#fff" />
        </svg>
      )
  }
}
