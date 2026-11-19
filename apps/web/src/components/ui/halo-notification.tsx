"use client";

import {
  forwardRef,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { XIcon } from "lucide-react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { cn } from "@/lib/utils";

const paddingClass = {
  none: "",
  sm: "px-4 py-3.5",
  md: "p-6",
  lg: "p-8",
} as const;

const BORDER_TRAIL_LOOP_MS = 5250;
const CARD_INNER_RADIUS_CLASS = "rounded-[20px]";

export type RimVariant = "default" | "success" | "destructive";

const RIM_BLOB_GRADIENTS: Record<
  RimVariant,
  { primaryBg: string; secondaryBg: string; tertiaryBg: string }
> = {
  default: {
    primaryBg: "linear-gradient(90deg, #ff0080, #7928ca, #00d4ff, #0070f3)",
    secondaryBg: "linear-gradient(90deg, #ff4d4d, #f9cb28, #ff0080)",
    tertiaryBg: "linear-gradient(90deg, #0070f3, #00d4ff, #7928ca)",
  },
  success: {
    primaryBg:
      "linear-gradient(90deg, #047857, #059669, #10b981, #14b8a6, #0d9488)",
    secondaryBg: "linear-gradient(90deg, #34d399, #6ee7b7, #2dd4bf, #5eead4)",
    tertiaryBg: "linear-gradient(90deg, #065f46, #047857, #0f766e)",
  },
  destructive: {
    primaryBg:
      "linear-gradient(90deg, #991b1b, #dc2626, #e11d48, #f43f5e, #be123c)",
    secondaryBg: "linear-gradient(90deg, #fb7185, #fda4af, #f87171, #fecdd3)",
    tertiaryBg: "linear-gradient(90deg, #7f1d1d, #b91c1c, #dc2626)",
  },
};

interface BorderTrailChrome {
  ambientGradient: string;
  ambientGlow: string;
  coreGradient: string;
  coreGlow: string;
}

const RIM_BORDER_TRAIL: Record<RimVariant, BorderTrailChrome> = {
  default: {
    ambientGradient:
      "linear-gradient(90deg, transparent 0%, rgba(255,0,128,0) 6%, rgba(255,0,128,0.38) 24%, rgba(121,40,202,0.5) 50%, rgba(0,212,255,0.42) 76%, rgba(0,212,255,0) 94%, transparent 100%)",
    coreGradient:
      "linear-gradient(90deg, transparent 0%, rgba(255,0,128,0.72) 20%, rgba(200,140,255,0.92) 50%, rgba(0,212,255,0.78) 80%, transparent 100%)",
    ambientGlow:
      "0 0 22px rgba(121,40,202,0.28), 0 0 44px rgba(0,212,255,0.18), 0 0 2px rgba(255,255,255,0.12)",
    coreGlow:
      "0 0 14px rgba(255,0,128,0.35), 0 0 28px rgba(0,212,255,0.32), inset 0 0 1px rgba(255,255,255,0.22)",
  },
  success: {
    ambientGradient:
      "linear-gradient(90deg, transparent 0%, rgba(5,150,105,0) 6%, rgba(16,185,129,0.36) 24%, rgba(20,184,166,0.48) 50%, rgba(13,148,136,0.4) 76%, rgba(13,148,136,0) 94%, transparent 100%)",
    coreGradient:
      "linear-gradient(90deg, transparent 0%, rgba(5,150,105,0.68) 20%, rgba(52,211,153,0.88) 50%, rgba(20,184,166,0.8) 80%, transparent 100%)",
    ambientGlow:
      "0 0 22px rgba(16,185,129,0.32), 0 0 44px rgba(13,148,136,0.22), 0 0 2px rgba(255,255,255,0.1)",
    coreGlow:
      "0 0 14px rgba(5,150,105,0.42), 0 0 28px rgba(20,184,166,0.4), inset 0 0 1px rgba(255,255,255,0.2)",
  },
  destructive: {
    ambientGradient:
      "linear-gradient(90deg, transparent 0%, rgba(220,38,38,0) 6%, rgba(220,38,38,0.4) 24%, rgba(244,63,94,0.52) 50%, rgba(190,18,60,0.44) 76%, rgba(190,18,60,0) 94%, transparent 100%)",
    coreGradient:
      "linear-gradient(90deg, transparent 0%, rgba(220,38,38,0.75) 20%, rgba(251,113,133,0.9) 50%, rgba(244,63,94,0.82) 80%, transparent 100%)",
    ambientGlow:
      "0 0 22px rgba(220,38,38,0.35), 0 0 44px rgba(244,63,94,0.24), 0 0 2px rgba(255,255,255,0.08)",
    coreGlow:
      "0 0 14px rgba(220,38,38,0.48), 0 0 28px rgba(244,63,94,0.4), inset 0 0 1px rgba(255,255,255,0.16)",
  },
};

function NotificationCardBorderTrail({
  active,
  rimVariant = "default",
}: {
  active: boolean;
  rimVariant?: RimVariant;
}) {
  const progress = useMotionValue(0);
  const offsetDistance = useTransform(progress, (v: number) => {
    const wrapped = ((v % 100) + 100) % 100;
    return `${wrapped}%`;
  });

  useEffect(() => {
    if (!active) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      const next = progress.get() + (dt / BORDER_TRAIL_LOOP_MS) * 100;
      progress.set(((next % 100) + 100) % 100);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, progress]);

  const trailBox = {
    height: 32,
    offsetPath: "rect(0 auto auto 0 round 20px)",
    width: 184,
  } as const;

  const trail = RIM_BORDER_TRAIL[rimVariant];

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]",
        active ? "visible opacity-100" : "invisible opacity-0",
      )}
    >
      <motion.div
        className="absolute opacity-95 dark:opacity-[0.98]"
        style={{ ...trailBox, filter: "blur(12px)", offsetDistance }}
      >
        <div
          className="size-full rounded-[999px]"
          style={{ background: trail.ambientGradient, boxShadow: trail.ambientGlow }}
        />
      </motion.div>
      <motion.div
        className="absolute dark:opacity-[0.94]"
        style={{ ...trailBox, filter: "blur(4px)", offsetDistance }}
      >
        <div
          className="size-full rounded-[999px]"
          style={{ background: trail.coreGradient, boxShadow: trail.coreGlow }}
        />
      </motion.div>
    </div>
  );
}

function notificationBorderGlowConfig(
  translucent: boolean,
  rimEmphasis: boolean,
  rimVariant: RimVariant = "default",
) {
  let idleOpacity: number;
  if (translucent) {
    idleOpacity = rimEmphasis ? 0.92 : 0.72;
  } else {
    idleOpacity = rimEmphasis ? 0.78 : 0.5;
  }
  const gradients = RIM_BLOB_GRADIENTS[rimVariant];
  return {
    opacityIdle: idleOpacity,
    primaryBg: gradients.primaryBg,
    secondaryBg: gradients.secondaryBg,
    tertiaryBg: gradients.tertiaryBg,
    primaryLeft: ["-5%", "75%", "-5%"],
    secondaryLeft: ["65%", "10%", "65%"],
    tertiaryLeft: ["25%", "55%", "25%"],
    durationMain: 6,
    durationSec: 5,
    durationTer: 4,
  };
}

function NotificationCardRimBlobs({
  borderGlow,
  reduceMotion,
}: {
  borderGlow: ReturnType<typeof notificationBorderGlowConfig>;
  reduceMotion: boolean;
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 z-0 overflow-hidden",
        CARD_INNER_RADIUS_CLASS,
      )}
    >
      <motion.div
        animate={{
          opacity: reduceMotion
            ? borderGlow.opacityIdle * 0.82
            : borderGlow.opacityIdle,
        }}
        className="absolute inset-x-0 bottom-0 h-[58%]"
        transition={{ duration: 0.25, ease: "easeOut" }}
      >
        <motion.div
          animate={{ left: borderGlow.primaryLeft }}
          className="-bottom-10 absolute h-32 w-88 blur-2xl"
          style={{ background: borderGlow.primaryBg }}
          transition={{
            duration: reduceMotion ? 0.01 : borderGlow.durationMain,
            repeat: reduceMotion ? 0 : Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
        />
        <motion.div
          animate={{ left: borderGlow.secondaryLeft }}
          className="-bottom-7 absolute h-24 w-52 blur-2xl"
          style={{ background: borderGlow.secondaryBg }}
          transition={{
            duration: reduceMotion ? 0.01 : borderGlow.durationSec,
            repeat: reduceMotion ? 0 : Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
        />
        <motion.div
          animate={{ left: borderGlow.tertiaryLeft }}
          className="-bottom-5 absolute h-20 w-44 blur-xl"
          style={{ background: borderGlow.tertiaryBg }}
          transition={{
            duration: reduceMotion ? 0.01 : borderGlow.durationTer,
            repeat: reduceMotion ? 0 : Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
        />
      </motion.div>
    </div>
  );
}

function notificationFillBackgroundFor(
  translucent: boolean,
  interactive: boolean,
  rimEmphasis: boolean,
) {
  if (translucent) {
    if (interactive && rimEmphasis) {
      return "linear-gradient(to bottom, color-mix(in oklch, var(--color-card) 92%, transparent) 0%, color-mix(in oklch, var(--color-card) 80%, transparent) 100%)";
    }
    return "linear-gradient(to bottom, color-mix(in oklch, var(--color-card) 88%, transparent) 0%, color-mix(in oklch, var(--color-card) 76%, transparent) 100%)";
  }
  return "var(--color-card)";
}

interface NotificationHaloCardProps extends ComponentProps<"div"> {
  children: ReactNode;
  translucent?: boolean;
  interactive?: boolean;
  padding?: keyof typeof paddingClass;
  rimVariant?: RimVariant;
}

const HaloCard = forwardRef<HTMLDivElement, NotificationHaloCardProps>(
  function HaloCard(
    {
      children,
      className,
      translucent = true,
      interactive = true,
      padding = "md",
      rimVariant = "default",
      "aria-label": ariaLabel = "Card",
      onBlur,
      onFocus,
      onMouseEnter,
      onMouseLeave,
      ...props
    },
    ref,
  ) {
    const [isHovered, setIsHovered] = useState(false);
    const [isFocusedWithin, setIsFocusedWithin] = useState(false);
    const reduceMotion = useReducedMotion() ?? false;
    const rimEmphasis = interactive && (isHovered || isFocusedWithin);

    const borderGlow = useMemo(
      () => notificationBorderGlowConfig(translucent, rimEmphasis, rimVariant),
      [translucent, rimEmphasis, rimVariant],
    );

    const fillBackground = useMemo(
      () => notificationFillBackgroundFor(translucent, interactive, rimEmphasis),
      [translucent, interactive, rimEmphasis],
    );

    const showTrailChrome = interactive && !reduceMotion;
    const trailActive = isHovered || isFocusedWithin;

    return (
      <div
        aria-label={ariaLabel}
        className={cn("relative w-full max-w-full", className)}
        data-slot="notification-halo-card"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsFocusedWithin(false);
          }
          onBlur?.(e);
        }}
        onFocus={(e) => {
          if (interactive) setIsFocusedWithin(true);
          onFocus?.(e);
        }}
        onMouseEnter={(e) => {
          if (interactive) setIsHovered(true);
          onMouseEnter?.(e);
        }}
        onMouseLeave={(e) => {
          setIsHovered(false);
          onMouseLeave?.(e);
        }}
        ref={ref}
        role="group"
        {...props}
      >
        {/* Signature Notch-style bent top handle accent */}
        <div className="mx-auto mb-[-1px] h-1.5 w-14 rounded-t-full bg-zinc-900/80 dark:bg-zinc-200/80 relative z-10" />

        <div className="relative rounded-[21px] p-px">
          <NotificationCardRimBlobs
            borderGlow={borderGlow}
            reduceMotion={reduceMotion}
          />

          <div
            className={cn(
              "relative z-0 flex flex-col gap-4 border border-border/90",
              CARD_INNER_RADIUS_CLASS,
              "shadow-[0_12px_36px_rgba(0,0,0,0.16)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.5)]",
              "outline-none transition-[background-color,backdrop-filter,border-color,box-shadow] duration-200 ease-out",
              translucent && "backdrop-blur-xl backdrop-saturate-150",
              padding !== "none" && paddingClass[padding],
            )}
            data-slot="notification-halo-card-surface"
            style={{ background: fillBackground }}
          >
            {children}
          </div>

          {showTrailChrome ? (
            <div
              className={cn(
                "pointer-events-none absolute inset-0 z-10",
                CARD_INNER_RADIUS_CLASS,
              )}
            >
              <NotificationCardBorderTrail
                active={trailActive}
                rimVariant={rimVariant}
              />
            </div>
          ) : null}
        </div>
      </div>
    );
  },
);

HaloCard.displayName = "HaloCard";

const GLYPH_STAGGER_SEC = 0.015;
const GLYPH_DURATION_SEC = 0.14;

function StaggeredGlyphLine({
  as: Tag = "span",
  className,
  delayChildrenSec = 0,
  messageKey,
  reduceMotion,
  text,
}: {
  as?: "span" | "p";
  className?: string;
  delayChildrenSec?: number;
  messageKey: string;
  reduceMotion: boolean;
  text: string;
}) {
  const chars = useMemo(() => {
    const counts = new Map<string, number>();
    return Array.from(text, (char) => {
      const count = counts.get(char) ?? 0;
      counts.set(char, count + 1);
      return { char, key: `${char}-${count}` };
    });
  }, [text]);

  if (reduceMotion) {
    return <Tag className={className}>{text}</Tag>;
  }

  const MotionOuter = Tag === "p" ? motion.p : motion.span;

  return (
    <MotionOuter
      animate="visible"
      className={cn(Tag === "p" && "block", className)}
      initial="hidden"
      key={`${messageKey}-${text}`}
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren: delayChildrenSec,
            staggerChildren: GLYPH_STAGGER_SEC,
          },
        },
      }}
    >
      {chars.map((glyph) => (
        <motion.span
          className="inline"
          key={glyph.key}
          transition={{ duration: GLYPH_DURATION_SEC, ease: "easeOut" }}
          variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
        >
          {glyph.char}
        </motion.span>
      ))}
    </MotionOuter>
  );
}

export interface HaloPolishedToastSurfaceProps {
  title: string;
  description?: string;
  messageKey?: string;
  politeness?: "status" | "alert";
  onDismiss?: () => void;
  translucent?: boolean;
  rimVariant?: RimVariant;
  className?: string;
}

export function HaloPolishedToastSurface({
  title,
  description,
  messageKey: messageKeyProp,
  politeness = "status",
  onDismiss,
  translucent = true,
  rimVariant = "default",
  className,
}: HaloPolishedToastSurfaceProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const messageKey = messageKeyProp ?? `${title}\0${description ?? ""}`;
  const bodyDelaySec = reduceMotion ? 0 : Math.min(0.18, title.length * GLYPH_STAGGER_SEC * 0.35);
  const ariaLive = politeness === "alert" ? "assertive" : "polite";

  return (
    <div
      aria-live={ariaLive}
      className={cn("w-full", className)}
      role={politeness === "alert" ? "alert" : "status"}
    >
      <HaloCard
        aria-label={politeness === "alert" ? "Alert" : "Notification"}
        className="text-left"
        interactive={Boolean(onDismiss)}
        padding="sm"
        rimVariant={rimVariant}
        translucent={translucent}
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <StaggeredGlyphLine
              as="p"
              className="text-balance font-semibold text-foreground text-sm leading-snug antialiased"
              messageKey={messageKey}
              reduceMotion={reduceMotion}
              text={title}
            />
            {description ? (
              <StaggeredGlyphLine
                as="p"
                className="text-pretty text-muted-foreground text-xs leading-relaxed"
                delayChildrenSec={bodyDelaySec}
                messageKey={messageKey}
                reduceMotion={reduceMotion}
                text={description}
              />
            ) : null}
          </div>
          {onDismiss ? (
            <button
              aria-label="Dismiss notification"
              className="relative -mt-1 -mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
              onClick={onDismiss}
              type="button"
            >
              <XIcon aria-hidden className="size-3.5" />
            </button>
          ) : null}
        </div>
      </HaloCard>
    </div>
  );
}

export interface HaloPolishedNotificationProps
  extends HaloPolishedToastSurfaceProps,
    Omit<ComponentProps<typeof motion.div>, "children" | "title"> {
  slideFrom?: "top" | "bottom";
}

export const HaloPolishedNotification = forwardRef<
  HTMLDivElement,
  HaloPolishedNotificationProps
>(function HaloPolishedNotification(
  {
    title,
    description,
    messageKey,
    politeness,
    onDismiss,
    slideFrom = "bottom",
    translucent,
    rimVariant,
    className,
    ...motionProps
  },
  ref,
) {
  const reduceMotion = useReducedMotion() ?? false;
  const travelY = slideFrom === "top" ? -12 : 12;
  const duration = reduceMotion ? 0.12 : 0.22;
  const { animate, exit, initial, transition, ...restMotionProps } = motionProps;

  return (
    <motion.div
      animate={animate ?? { opacity: 1, y: 0 }}
      exit={exit ?? { opacity: 0, y: travelY }}
      initial={initial ?? { opacity: 0, y: travelY }}
      ref={ref}
      transition={transition ?? { duration, ease: "easeOut" }}
      {...restMotionProps}
    >
      <HaloPolishedToastSurface
        className={className}
        description={description}
        messageKey={messageKey}
        onDismiss={onDismiss}
        politeness={politeness}
        rimVariant={rimVariant}
        title={title}
        translucent={translucent}
      />
    </motion.div>
  );
});

HaloPolishedNotification.displayName = "HaloPolishedNotification";

export default HaloPolishedNotification;
