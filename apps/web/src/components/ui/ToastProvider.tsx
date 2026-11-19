"use client";

import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { HaloPolishedNotification, type RimVariant } from "./halo-notification";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: RimVariant;
  durationMs?: number;
}

interface ActiveToast extends ToastInput {
  id: string;
}

interface ToastContextValue {
  showToast: (input: ToastInput | string) => void;
  dismissToast: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback(
    (input: ToastInput | string) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      const normalized: ToastInput =
        typeof input === "string" ? { title: input, variant: "default" } : input;
      const id = `toast-${Date.now()}`;
      setToast({ ...normalized, id });
      timerRef.current = setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, normalized.durationMs ?? 3600);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div className="pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] w-full max-w-sm px-4">
        <AnimatePresence mode="wait">
          {toast ? (
            <HaloPolishedNotification
              key={toast.id}
              messageKey={toast.id}
              className="pointer-events-auto"
              title={toast.title}
              description={toast.description}
              rimVariant={toast.variant ?? "default"}
              politeness={toast.variant === "destructive" ? "alert" : "status"}
              onDismiss={dismissToast}
            />
          ) : null}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside <ToastProvider>");
  }
  return ctx;
}
