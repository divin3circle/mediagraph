"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { SignInPage } from "@/components/ui/sign-in";
import { HERO_AUTH_IMAGE, mediaGraphTestimonials } from "@/components/ui/sign-in-demo";
import { resetUserPassword, signInWithEmail, signInWithGoogleAccount } from "@/lib/firebase";

export default function SignInRoutePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSignIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");

    if (!email || !password) {
      setErrorMessage("Please enter both your email address and password.");
      return;
    }

    setLoading(true);
    try {
      await signInWithEmail(email, password);
      router.push("/onboarding");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Unable to sign in. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setLoading(true);
    try {
      await signInWithGoogleAccount();
      router.push("/onboarding");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Google Sign-In could not be completed.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const emailInput = document.querySelector<HTMLInputElement>('input[name="email"]');
    const email = emailInput?.value.trim() || "";
    if (!email) {
      setErrorMessage("Enter your email address above first, then click Reset password.");
      return;
    }
    try {
      await resetUserPassword(email);
      setStatusMessage(`Password reset instructions sent to ${email}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not send password reset email.");
    }
  };

  return (
    <SignInPage
      mode="signin"
      title={<span className="font-light text-foreground tracking-tighter">Welcome back</span>}
      description="Sign in to your personal taste graph across movies, books, and music."
      heroImageSrc={HERO_AUTH_IMAGE}
      testimonials={mediaGraphTestimonials}
      isLoading={loading}
      errorMessage={errorMessage}
      statusMessage={statusMessage}
      onSignIn={handleSignIn}
      onGoogleSignIn={handleGoogleSignIn}
      onResetPassword={handleResetPassword}
      onCreateAccount={() => router.push("/signup")}
    />
  );
}
