"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignInPage } from "@/components/ui/sign-in";
import { HERO_AUTH_IMAGE, mediaGraphTestimonials } from "@/components/ui/sign-in-demo";
import { registerWithEmail, signInWithGoogleAccount } from "@/lib/firebase";
import { ensureUserProfile } from "@/lib/userProfile";
import { useAuth } from "@/hooks/useAuth";

export default function SignUpRoutePage() {
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user || !profile) return;
    router.replace(profile.onboardingCompleted ? "/dashboard" : "/onboarding");
  }, [authLoading, user, profile, router]);

  const handleSignUp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const formData = new FormData(event.currentTarget);
    const displayName = String(formData.get("displayName") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");

    if (!email || !password) {
      setErrorMessage("Please fill in your email and password.");
      return;
    }

    setLoading(true);
    try {
      const sessionUser = await registerWithEmail(email, password, displayName);
      await ensureUserProfile(sessionUser);
      router.replace("/onboarding");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Unable to create account.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setLoading(true);
    try {
      const sessionUser = await signInWithGoogleAccount();
      const userProfile = await ensureUserProfile(sessionUser);
      router.replace(userProfile.onboardingCompleted ? "/dashboard" : "/onboarding");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Google Sign-In could not be completed.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SignInPage
      mode="signup"
      title={<span className="font-light text-foreground tracking-tighter">Start mapping</span>}
      description="Create your private taste vault and connect movies, books, and music."
      submitLabel="Create Account"
      heroImageSrc="https://kedhar-components.pages.dev/easel-showcase-template/muse.webp"
      testimonials={mediaGraphTestimonials}
      isLoading={loading}
      errorMessage={errorMessage}
      onSignIn={handleSignUp}
      onGoogleSignIn={handleGoogleSignIn}
      onCreateAccount={() => router.push("/signin")}
    />
  );
}
