"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUpIcon,
  ChevronDownIcon,
  FileTextIcon,
  PlusIcon,
  SquareIcon,
  XIcon,
} from "lucide-react";
import type { HybridRoutingMode } from "@media-graph/shared";

export interface SoundtrackAttachment {
  id: string;
  name: string;
}

export type SoundtrackPhaseFilter = "All" | "Opening" | "Tension" | "Climax" | "Afterglow";

export interface PromptDropdownOption {
  id: string;
  name: string;
}

export interface SoundtrackPromptInputProps {
  routingMode?: HybridRoutingMode;
  onRoutingModeChange?: (mode: HybridRoutingMode) => void;
  phaseFilter?: string;
  onPhaseFilterChange?: (phase: any) => void;
  secondaryLabel?: string;
  secondaryHeading?: string;
  secondaryOptions?: PromptDropdownOption[];
  generating: boolean;
  onStop?: () => void;
  onSubmitPrompt: (prompt: string, attachments: SoundtrackAttachment[]) => void;
  sourceTitle?: string;
  placeholder?: string;
}

const ENGINE_GROUPS: Array<{
  label: string;
  options: Array<{ id: HybridRoutingMode; name: string; badge: string }>;
}> = [
  {
    label: "On-Device",
    options: [{ id: "prefer_on_device", name: "Quick Score", badge: "Local" }],
  },
  {
    label: "Cloud Reasoning",
    options: [{ id: "prefer_cloud", name: "Deep Arc", badge: "Narrative" }],
  },
];

const PHASE_OPTIONS: Array<{ id: SoundtrackPhaseFilter; name: string }> = [
  { id: "All", name: "All Phases" },
  { id: "Opening", name: "Opening" },
  { id: "Tension", name: "Tension" },
  { id: "Climax", name: "Climax" },
  { id: "Afterglow", name: "Afterglow" },
];

export default function SoundtrackPromptInput({
  routingMode = "prefer_cloud",
  onRoutingModeChange,
  phaseFilter = "All",
  onPhaseFilterChange,
  secondaryLabel = "Arc",
  secondaryHeading = "Narrative Arc",
  secondaryOptions = PHASE_OPTIONS,
  generating,
  onStop,
  onSubmitPrompt,
  sourceTitle,
  placeholder,
}: SoundtrackPromptInputProps) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<SoundtrackAttachment[]>([]);
  const [openMenu, setOpenMenu] = useState<"engine" | "phase" | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentEngine =
    ENGINE_GROUPS.flatMap((g) => g.options).find((o) => o.id === routingMode) ??
    ENGINE_GROUPS[0].options[0];
  const currentPhase = secondaryOptions.find((p) => p.id === phaseFilter) ?? secondaryOptions[0];
  const canSend = text.trim().length > 0 && !generating;

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (generating) {
      onStop?.();
      return;
    }
    if (!canSend) return;
    onSubmitPrompt(text.trim(), files);
    setText("");
    setFiles([]);
  };

  const handleAttach = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    if (!selected.length) return;
    setFiles((prev) => [
      ...prev,
      ...selected.map((file) => ({ id: crypto.randomUUID(), name: file.name })),
    ]);
    event.target.value = "";
  };

  return (
    <div ref={containerRef} className="mx-auto w-full min-w-0 max-w-2xl">
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="rounded-[24px] border border-border backdrop-blur-xl shadow-[0_14px_40px_rgba(0,0,0,0.12)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)] transition-colors focus-within:border-foreground/40"
      >
        <input
          ref={fileInputRef}
          type="file"
          hidden
          multiple
          onChange={handleAttach}
        />

        {/* Optional Attachments Row */}
        {files.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-3 pt-3 pb-1">
            {files.map((file) => (
              <span
                key={file.id}
                className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-secondary border border-border text-xs font-medium text-foreground"
              >
                <FileTextIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{file.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => setFiles((prev) => prev.filter((item) => item.id !== file.id))}
                  className="size-4 rounded-full hover:bg-foreground/10 flex items-center justify-center cursor-pointer"
                >
                  <XIcon className="size-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Textarea */}
        <textarea
          aria-label="Tune soundtrack vibe"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing &&
              e.keyCode !== 229
            ) {
              e.preventDefault();
              if (!generating) {
                formRef.current?.requestSubmit();
              }
            }
          }}
          placeholder={
            placeholder ??
            (sourceTitle
              ? `Tune the score for "${sourceTitle}" (e.g. 'darker modular synth, rain textures, no vocals')...`
              : "Tune the soundtrack vibe...")
          }
          className="w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />

        {/* Bottom Addon Toolbar */}
        <div className="flex items-center gap-2 px-3 pb-3 pt-1">
          <button
            type="button"
            aria-label="Attach mood reference"
            onClick={() => fileInputRef.current?.click()}
            className="size-8 rounded-full border border-border bg-background/70 hover:bg-secondary text-foreground flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Attach reading notes or mood reference"
          >
            <PlusIcon className="size-4" aria-hidden="true" />
          </button>

          <div className="ms-auto flex items-center gap-2">
            {/* Engine Mode Dropdown (shown when onRoutingModeChange is provided) */}
          {onRoutingModeChange && (
            <div className="relative">
              <button
                type="button"
                aria-label={`Mode: ${currentEngine.name}`}
                onClick={() => setOpenMenu((m) => (m === "engine" ? null : "engine"))}
                className="h-8 px-3 rounded-full border border-border bg-background/70 hover:bg-secondary text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{currentEngine.name}</span>
                <span className="text-[10px] text-muted-foreground hidden sm:inline">
                  · {currentEngine.badge}
                </span>
                <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </button>

              {openMenu === "engine" && (
                <div className="absolute bottom-full right-0 mb-2 w-52 rounded-2xl border border-border bg-card p-1.5 shadow-xl z-50">
                  {ENGINE_GROUPS.map((group, gi) => (
                    <div key={group.label}>
                      {gi > 0 && <div className="my-1 h-px bg-border" />}
                      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {group.label}
                      </div>
                      {group.options.map((opt) => {
                        const active = opt.id === routingMode;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              onRoutingModeChange(opt.id);
                              setOpenMenu(null);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? "bg-foreground text-background"
                                : "text-foreground hover:bg-secondary"
                            }`}
                          >
                            <span>{opt.name}</span>
                            <span className={`text-[10px] ${active ? "opacity-80" : "text-muted-foreground"}`}>
                              {opt.badge}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Secondary Focus / Target Dropdown */}
          {onPhaseFilterChange && currentPhase && (
            <div className="relative">
              <button
                type="button"
                aria-label={`${secondaryLabel}: ${currentPhase.name}`}
                onClick={() => setOpenMenu((m) => (m === "phase" ? null : "phase"))}
                className="h-8 px-3 rounded-full border border-border bg-background/70 hover:bg-secondary text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="text-muted-foreground hidden sm:inline">{secondaryLabel}</span>
                <span>{currentPhase.name}</span>
                <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </button>

              {openMenu === "phase" && (
                <div className="absolute bottom-full right-0 mb-2 w-44 rounded-2xl border border-border bg-card p-1.5 shadow-xl z-50">
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {secondaryHeading}
                  </div>
                  {secondaryOptions.map((opt) => {
                    const active = opt.id === phaseFilter;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onPhaseFilterChange(opt.id);
                          setOpenMenu(null);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-foreground text-background"
                            : "text-foreground hover:bg-secondary"
                        }`}
                      >
                        <span>{opt.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Submit / Stop Button */}
          <button
            type="submit"
            aria-label={generating ? "Stop" : "Send"}
            disabled={!(generating || canSend)}
            className="size-8 rounded-full bg-foreground text-background flex items-center justify-center transition-opacity disabled:opacity-35 hover:opacity-90 cursor-pointer shrink-0"
          >
            {generating ? (
              <SquareIcon className="size-3 fill-current" aria-hidden="true" />
            ) : (
              <ArrowUpIcon className="size-4" aria-hidden="true" />
            )}
          </button>
          </div>
        </div>
      </form>
    </div>
  );
}
