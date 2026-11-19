"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Moon, Sun } from "lucide-react";
import Ribbon from "@/components/ui/ribbon";

// --- HELPER COMPONENTS (ICONS) ---

const GoogleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 48 48">
    <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s12-5.373 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-2.641-.21-5.236-.611-7.743z" />
    <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
    <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
    <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C42.022 35.026 44 30.038 44 24c0-2.641-.21-5.236-.611-7.743z" />
  </svg>
);

// --- TYPE DEFINITIONS ---

export interface Testimonial {
  avatarSrc: string;
  name: string;
  handle: string;
  text: string;
}

export interface SignInPageProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  heroImageSrc?: string;
  testimonials?: Testimonial[];
  mode?: "signin" | "signup";
  submitLabel?: string;
  isLoading?: boolean;
  loadingProvider?: "email" | "google" | null;
  errorMessage?: string | null;
  statusMessage?: string | null;
  onSignIn?: (event: React.FormEvent<HTMLFormElement>) => void;
  onGoogleSignIn?: () => void;
  onResetPassword?: () => void;
  onCreateAccount?: () => void;
}

// --- SUB-COMPONENTS ---

const GlassInputWrapper = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-2xl border border-border bg-foreground/5 backdrop-blur-sm transition-colors focus-within:border-[#189e52]/70 focus-within:bg-[#189e52]/10">
    {children}
  </div>
);

const TestimonialCard = ({ testimonial, delay }: { testimonial: Testimonial; delay: string }) => (
  <div className={`animate-testimonial ${delay} flex items-start gap-3 rounded-3xl bg-zinc-900/55 dark:bg-zinc-900/65 backdrop-blur-xl border border-white/15 p-5 w-72 shadow-lg`}>
    <img src={testimonial.avatarSrc} className="h-10 w-10 object-cover rounded-2xl shrink-0" alt={testimonial.name} />
    <div className="text-sm leading-snug">
      <p className="flex items-center gap-1 font-medium text-white">{testimonial.name}</p>
      <p className="text-white/70 text-xs">{testimonial.handle}</p>
      <p className="mt-1.5 text-white/90 text-xs leading-relaxed">{testimonial.text}</p>
    </div>
  </div>
);

// --- MAIN COMPONENT ---

export const SignInPage: React.FC<SignInPageProps> = ({
  title = <span className="font-light text-foreground tracking-tighter">Welcome</span>,
  description = "Access your personal taste graph across movies, books, and music.",
  heroImageSrc = "https://kedhar-components.pages.dev/easel-showcase-template/meet.webp",
  testimonials = [],
  mode = "signin",
  submitLabel,
  isLoading = false,
  loadingProvider = null,
  errorMessage,
  statusMessage,
  onSignIn,
  onGoogleSignIn,
  onResetPassword,
  onCreateAccount,
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem("mediagraph_theme");
    const isDark = saved
      ? saved === "dark"
      : document.documentElement.classList.contains("dark") ||
        window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggleTheme = () => {
    setDark((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        window.localStorage.setItem("mediagraph_theme", next ? "dark" : "light");
        document.documentElement.classList.toggle("dark", next);
      }
      return next;
    });
  };

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row font-sans w-[100dvw] bg-background text-foreground transition-colors duration-300">
      {/* Left column: sign-in / sign-up form */}
      <section className="flex-1 flex items-center justify-center p-6 sm:p-8">
        <div className="w-full max-w-md">
          <div className="flex flex-col gap-6">
            <div className="animate-element flex items-center justify-between">
              <Link
                href="/"
                className="inline-flex items-center text-sm font-semibold tracking-tight hover:opacity-80 transition-opacity"
              >
                <span className="flex items-center justify-center overflow-hidden">
                  <img src="/logo.png" alt="Media Graph" className="size-16 object-contain" />
                </span>
                <span>Media Graph</span>
              </Link>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-secondary transition-colors"
              >
                {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>
            </div>

            <h1 className="animate-element animate-delay-100 text-4xl md:text-5xl font-semibold leading-tight">
              {title}
            </h1>
            <p className="animate-element animate-delay-200 text-muted-foreground">
              {description}
            </p>

            {errorMessage && (
              <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
                {errorMessage}
              </div>
            )}

            {statusMessage && (
              <div className="rounded-2xl border border-[#189e52]/30 bg-[#189e52]/10 px-4 py-3 text-sm text-[#189e52]">
                {statusMessage}
              </div>
            )}

            <form className="space-y-5" onSubmit={onSignIn}>
              {mode === "signup" && (
                <div className="animate-element animate-delay-200">
                  <label className="text-sm font-medium text-muted-foreground">Display Name</label>
                  <GlassInputWrapper>
                    <input
                      name="displayName"
                      type="text"
                      required
                      placeholder="Enter your name or handle"
                      className="w-full bg-transparent text-foreground placeholder:text-muted-foreground/60 text-sm p-4 rounded-2xl focus:outline-none"
                    />
                  </GlassInputWrapper>
                </div>
              )}

              <div className="animate-element animate-delay-300">
                <label className="text-sm font-medium text-muted-foreground">Email Address</label>
                <GlassInputWrapper>
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder="Enter your email address"
                    className="w-full bg-transparent text-foreground placeholder:text-muted-foreground/60 text-sm p-4 rounded-2xl focus:outline-none"
                  />
                </GlassInputWrapper>
              </div>

              <div className="animate-element animate-delay-400">
                <label className="text-sm font-medium text-muted-foreground">Password</label>
                <GlassInputWrapper>
                  <div className="relative">
                    <input
                      name="password"
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="Enter your password"
                      className="w-full bg-transparent text-foreground placeholder:text-muted-foreground/60 text-sm p-4 pr-12 rounded-2xl focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-3 flex items-center cursor-pointer"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
                      ) : (
                        <Eye className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
                      )}
                    </button>
                  </div>
                </GlassInputWrapper>
              </div>

              {mode === "signin" && (
                <div className="animate-element animate-delay-500 flex items-center justify-between text-sm">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" name="rememberMe" className="custom-checkbox" />
                    <span className="text-foreground/90">Keep me signed in</span>
                  </label>
                  <a
                    href="#reset"
                    onClick={(e) => {
                      e.preventDefault();
                      onResetPassword?.();
                    }}
                    className="hover:underline text-[#189e52] transition-colors font-medium"
                  >
                    Reset password
                  </a>
                </div>
              )}

              <button
                type="submit"
                disabled={Boolean(isLoading || loadingProvider)}
                className="animate-element animate-delay-600 w-full cursor-pointer rounded-2xl bg-primary py-4 font-medium text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2.5"
              >
                {loadingProvider === "email" || (isLoading && !loadingProvider) ? (
                  <>
                    <Ribbon size={18} />
                    <span>{mode === "signup" ? "Creating account..." : "Signing in..."}</span>
                  </>
                ) : (
                  submitLabel || (mode === "signup" ? "Create Account" : "Sign In")
                )}
              </button>
            </form>

            <div className="animate-element animate-delay-700 relative flex items-center justify-center">
              <span className="w-full border-t border-border"></span>
              <span className="px-4 text-sm text-muted-foreground bg-background absolute transition-colors duration-300">
                Or continue with
              </span>
            </div>

            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={Boolean(isLoading || loadingProvider)}
              className="animate-element animate-delay-800 w-full cursor-pointer flex items-center justify-center gap-3 border border-border rounded-2xl py-4 hover:bg-secondary transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {loadingProvider === "google" ? (
                <>
                  <Ribbon size={18} />
                  <span>Connecting Google...</span>
                </>
              ) : (
                <>
                  <GoogleIcon />
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <p className="animate-element animate-delay-900 text-center text-sm text-muted-foreground">
              {mode === "signup" ? (
                <>
                  Already have an account?{" "}
                  <a
                    href="/signin"
                    onClick={(e) => {
                      if (onCreateAccount) {
                        e.preventDefault();
                        onCreateAccount();
                      }
                    }}
                    className="text-[#189e52] font-medium hover:underline transition-colors"
                  >
                    Sign In
                  </a>
                </>
              ) : (
                <>
                  New to Media Graph?{" "}
                  <a
                    href="/signup"
                    onClick={(e) => {
                      if (onCreateAccount) {
                        e.preventDefault();
                        onCreateAccount();
                      }
                    }}
                    className="text-[#189e52] font-medium hover:underline transition-colors"
                  >
                    Create Account
                  </a>
                </>
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Right column: Build Your Taste Vault image + 2 testimonials */}
      {heroImageSrc && (
        <section className="hidden md:block flex-1 relative p-4">
          <div
            className="animate-slide-right animate-delay-300 absolute inset-4 rounded-3xl bg-cover bg-center overflow-hidden bg-[#d0105e]"
            style={{ backgroundImage: `url(${heroImageSrc})` }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-[#d0105e]/80 via-transparent to-transparent" />
          </div>
          {testimonials.length > 0 && (
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-4 px-8 w-full justify-center">
              <TestimonialCard testimonial={testimonials[0]} delay="animate-delay-1000" />
              {testimonials[1] && (
                <div className="hidden lg:flex">
                  <TestimonialCard testimonial={testimonials[1]} delay="animate-delay-1200" />
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
