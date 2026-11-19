"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignInPage } from "@/components/ui/sign-in";
import { HERO_AUTH_IMAGE, mediaGraphTestimonials } from "@/components/ui/sign-in-demo";
import { registerWithEmail, signInWithGoogleAccount } from "@/lib/firebase";
import { ensureUserProfile } from "@/lib/userProfile";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";

export default function SignUpRoutePage() {
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [loadingProvider, setLoadingProvider] = useState<"email" | "google" | null>(null);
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
      const msg = "Please fill in your email and password.";
      setErrorMessage(msg);
      showToast({ title: "Missing fields", description: msg, variant: "destructive" });
      return;
    }

    setLoadingProvider("email");
    try {
      const sessionUser = await registerWithEmail(email, password, displayName);
      await ensureUserProfile(sessionUser);
      router.replace("/onboarding");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to create account.";
      setErrorMessage(msg);
      showToast({ title: "Sign-up failed", description: msg, variant: "destructive" });
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setLoadingProvider("google");
    try {
      const sessionUser = await signInWithGoogleAccount();
      const userProfile = await ensureUserProfile(sessionUser);
      if (userProfile.onboardingCompleted) {
        showToast({
          title: `Welcome back, ${userProfile.displayName || sessionUser.displayName}`,
          description: "Your taste graph and vault are synced.",
          variant: "success",
        });
      }
      router.replace(userProfile.onboardingCompleted ? "/dashboard" : "/onboarding");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Google Sign-In could not be completed.";
      setErrorMessage(msg);
      showToast({ title: "Google Sign-In failed", description: msg, variant: "destructive" });
    } finally {
      setLoadingProvider(null);
    }
  };

  return (
    <SignInPage
      mode="signup"
      title={<span className="font-light text-foreground tracking-tighter">Start mapping</span>}
      description="Create your private taste vault and connect movies, books, and music."
      submitLabel="Create Account"
      heroImageSrc={HERO_AUTH_IMAGE}
      testimonials={mediaGraphTestimonials}
      loadingProvider={loadingProvider}
      errorMessage={errorMessage}
      onSignIn={handleSignUp}
      onGoogleSignIn={handleGoogleSignIn}
      onCreateAccount={() => router.push("/signin")}
    />
  );
}
