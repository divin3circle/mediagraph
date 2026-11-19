"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignInPage } from "@/components/ui/sign-in";
import { HERO_AUTH_IMAGE, mediaGraphTestimonials } from "@/components/ui/sign-in-demo";
import { resetUserPassword, signInWithEmail, signInWithGoogleAccount } from "@/lib/firebase";
import { ensureUserProfile } from "@/lib/userProfile";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";

function formatAuthError(err: unknown): { title: string; description: string } {
  const msg = err instanceof Error ? err.message : "Unable to sign in.";
  if (
    msg.includes("user-not-found") ||
    msg.includes("invalid-credential") ||
    msg.includes("wrong-password")
  ) {
    return {
      title: "Account not found or wrong password",
      description: "Double-check your credentials or create an account first.",
    };
  }
  return {
    title: "Sign-in failed",
    description: msg,
  };
}

export default function SignInRoutePage() {
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [loadingProvider, setLoadingProvider] = useState<"email" | "google" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user || !profile) return;
    router.replace(profile.onboardingCompleted ? "/dashboard" : "/onboarding");
  }, [authLoading, user, profile, router]);

  const handleSignIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");

    if (!email || !password) {
      const msg = "Please enter both your email address and password.";
      setErrorMessage(msg);
      showToast({ title: "Missing credentials", description: msg, variant: "destructive" });
      return;
    }

    setLoadingProvider("email");
    try {
      const sessionUser = await signInWithEmail(email, password);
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
      const formatted = formatAuthError(err);
      setErrorMessage(formatted.description);
      showToast({ ...formatted, variant: "destructive" });
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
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

  const handleResetPassword = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const emailInput = document.querySelector<HTMLInputElement>('input[name="email"]');
    const email = emailInput?.value.trim() || "";
    if (!email) {
      const msg = "Enter your email address above first, then click Reset password.";
      setErrorMessage(msg);
      showToast({ title: "Email required", description: msg, variant: "destructive" });
      return;
    }
    try {
      await resetUserPassword(email);
      const msg = `Password reset instructions sent to ${email}.`;
      setStatusMessage(msg);
      showToast({ title: "Reset email sent", description: msg, variant: "success" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not send password reset email.";
      setErrorMessage(msg);
      showToast({ title: "Reset failed", description: msg, variant: "destructive" });
    }
  };

  return (
    <SignInPage
      mode="signin"
      title={<span className="font-light text-foreground tracking-tighter">Welcome back</span>}
      description="Sign in to your personal taste graph across movies, books, and music."
      heroImageSrc={HERO_AUTH_IMAGE}
      testimonials={mediaGraphTestimonials}
      loadingProvider={loadingProvider}
      errorMessage={errorMessage}
      statusMessage={statusMessage}
      onSignIn={handleSignIn}
      onGoogleSignIn={handleGoogleSignIn}
      onResetPassword={handleResetPassword}
      onCreateAccount={() => router.push("/signup")}
    />
  );
}
