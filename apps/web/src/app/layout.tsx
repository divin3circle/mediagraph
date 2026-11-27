import type { Metadata } from "next"
import { AuthProvider } from "@/components/auth/AuthProvider"
import { ToastProvider } from "@/components/ui/ToastProvider"
import { AudioPlayerProvider } from "@/components/player/AudioPlayerProvider"
import QueryProvider from "@/components/providers/QueryProvider"
import "./globals.css"

export const metadata: Metadata = {
  title: "Media Graph — Your Movies, Books & Music in One Living Taste Graph",
  description:
    "Unify your movies, books, and music into a single private taste graph. Save recommendations from anywhere, generate reading soundtracks, and discover what to watch or read with friends.",
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
}

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('mediagraph_theme');
    var isDark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle('dark', isDark);
  } catch (e) {}
})();
`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@100..900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="outfit-root" style={{ margin: 0, padding: 0 }}>
        <QueryProvider>
          <AuthProvider>
            <ToastProvider>
              <AudioPlayerProvider>{children}</AudioPlayerProvider>
            </ToastProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  )
}
