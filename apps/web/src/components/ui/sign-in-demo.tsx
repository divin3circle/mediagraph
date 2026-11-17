"use client";

import React from "react";
import { SignInPage, type Testimonial } from "@/components/ui/sign-in";

export const mediaGraphTestimonials: Testimonial[] = [
  {
    avatarSrc: "https://kedhar-components.pages.dev/easel-showcase-template/v4.webp",
    name: "Sarah Chen",
    handle: "@sarahcurates",
    text: "Finally one place for my films, books, and ambient reading playlists. The cross-media vibe matching is unreal.",
  },
  {
    avatarSrc: "https://kedhar-components.pages.dev/easel-showcase-template/v9.webp",
    name: "Marcus Johnson",
    handle: "@marcusframes",
    text: "Our Friday Watch Club used to argue for an hour. Now we drop our links in and get 3 spot-on picks immediately.",
  },
];

// Same vibrant portrait artwork used in the "Build your taste vault" card on the landing page
export const HERO_AUTH_IMAGE =
  "https://kedhar-components.pages.dev/easel-showcase-template/meet.webp";

const SignInPageDemo = () => {
  const handleSignIn = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const data = Object.fromEntries(formData.entries());
    console.log("Sign In submitted:", data);
  };

  const handleGoogleSignIn = () => {
    console.log("Continue with Google clicked");
  };

  const handleResetPassword = () => {
    console.log("Reset Password clicked");
  };

  const handleCreateAccount = () => {
    console.log("Create Account clicked");
  };

  return (
    <div className="bg-background text-foreground">
      <SignInPage
        heroImageSrc={HERO_AUTH_IMAGE}
        testimonials={mediaGraphTestimonials}
        onSignIn={handleSignIn}
        onGoogleSignIn={handleGoogleSignIn}
        onResetPassword={handleResetPassword}
        onCreateAccount={handleCreateAccount}
      />
    </div>
  );
};

export default SignInPageDemo;
