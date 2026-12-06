"use client";

import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { MotionConfig, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import type { Lesson } from "@/lib/content/types";
import { ignoreKey, lessonHref } from "@/lib/lesson/urls";
import type { PredictRecord } from "@/lib/progress/keys";
import { useProgress } from "@/lib/progress/store";
import { flatScenes } from "@/lib/walk/model";
import { readChecks, readPosition, resolvePosition, sceneForLegacyStep, storeCheck, storePosition, type FlatPos } from "@/lib/walk/progress";
import { initialState, revealFrames, stateAt, type Frame } from "@/lib/walk/stage-state";
import type { Walk } from "@/lib/walk/types";
import { cn } from "@/lib/utils";

import { CheckCard, type CheckHandle } from "./check-card";
import { GlossaryContext, RichText } from "./rich-text";
import { StageView } from "./stage-view";
import { useStagePlayer } from "./use-stage-player";
import { ConceptTicks, GlossarySheet, KIND_LABEL, Walk2StepsSheet } from "./walk2-chrome";
import { WidgetView } from "./widgets";

export interface Walk2StageProps {
  lesson: Lesson & { walk: Walk };
  base: string;
  retryQ: number | null;
  /** `?scene=<id>` (summary links), `?reveal=<n>` and `?step=<n>` (old-walkthrough links). */
  sceneParam: string | null;
  revealParam: number | null;
  stepParam: number | null;
  stepsOpen: boolean;
  onStepsOpenChange: (open: boolean) => void;
  glossaryOpen: boolean;
  onGlossaryOpenChange: (open: boolean) => void;
  navigate: (href: string) => void;
}

/** Where to open: ?scene, then ?step (legacyStep), then the stored position, then the start. */
function initialPos(walk: Walk, topic: string, sceneParam: string | null, revealParam: number | null, stepParam: number | null): FlatPos {
  const scenes = flatScenes(walk.concepts);
  if (sceneParam) {
    const p = scenes.find((s) => walk.concepts[s.concept]!.scenes[s.scene]!.id === sceneParam);
    if (p) {
      const last = walk.concepts[p.concept]!.scenes[p.scene]!.reveals.length - 1;
      return { flat: p.flat, reveal: revealParam === null ? last : Math.max(0, Math.min(revealParam, last)) };
    }
  }
  if (stepParam !== null) {
    const f = sceneForLegacyStep(walk, stepParam);
    if (f !== null) return { flat: f, reveal: 0 };
  }
  return resolvePosition(walk, readPosition(topic)) ?? { flat: 0, reveal: 0 };
}

const BODY = "text-[clamp(20px,calc(0.4167vw+15px),23px)] leading-[1.5]";
const TITLE = "text-[clamp(25px,calc(0.8333vw+16px),32px)] leading-[1.18] font-[650] tracking-[-0.015em]";

/**
 * Walkthrough v2 (research/walkthrough-v2/spec.md §3–§7): a dark stage on the left,
 * the explanation on the right. Continue reveals the next paragraph and plays its
 * moves; Back steps back one reveal; R replays the scene. Position and check results
 * are stored per topic; reaching the last screen marks the lesson complete.
 */
export function Walk2Stage({
  lesson, base, retryQ, sceneParam, revealParam, stepParam,
  stepsOpen, onStepsOpenChange, glossaryOpen, onGlossaryOpenChange, navigate,
}: Walk2StageProps) {
  const walk = lesson.walk;
  const topic = lesson.topic;
  const scenes = useMemo(() => flatScenes(walk.concepts), [walk]);
  const reduced = Boolean(useReducedMotion());

  const [pos, setPos] = useState<FlatPos>(() => initialPos(walk, topic, sceneParam, revealParam, stepParam));
  const at = scenes[pos.flat]!;
  const concept = walk.concepts[at.concept]!;
  const scene = concept.scenes[at.scene]!;
  const lastReveal = scene.reveals.length - 1;
  const isLastScene = pos.flat === scenes.length - 1;
  const fullyShown = pos.reveal >= lastReveal;

  const player = useStagePlayer(stateAt(scene, pos.reveal, walk.data));
  const [checks, setChecks] = useState<Record<string, PredictRecord>>(() => readChecks(topic, walk));
  const checkRef = useRef<CheckHandle>(null);
  const [status, setStatus] = useState("");
  const textCol = useRef<HTMLDivElement>(null);
  const latest = useRef<HTMLParagraphElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const sceneAt = useCallback((flat: number) => {
    const p = scenes[flat]!;
    return walk.concepts[p.concept]!.scenes[p.scene]!;
  }, [scenes, walk]);

  /** Move to (flat, reveal). `animate` plays that reveal's moves; otherwise its end state shows at once. */
  const goTo = useCallback((flat: number, reveal: number, animate: boolean, fromScene = false) => {
    const target = sceneAt(flat);
    setPos({ flat, reveal });
    setStatus("");
    if (!animate) { player.jump(stateAt(target, reveal, walk.data)); return; }
    const from = reveal === 0 ? initialState(target.stage, walk.data) : stateAt(target, reveal - 1, walk.data);
    const frames = revealFrames(from, target.reveals[reveal]!.moves, target.stage, walk.data, reduced);
    player.play(from, frames, { animateFrom: fromScene && !reduced, lead: 360 });
  }, [sceneAt, walk.data, player, reduced]);

  // Play the opening reveal's moves on first view of a fresh walkthrough (not on resume).
  const goToRef = useRef(goTo);
  useLayoutEffect(() => { goToRef.current = goTo; });
  const [freshStart] = useState(() => pos.flat === 0 && pos.reveal === 0 && !sceneParam);
  useEffect(() => {
    if (!freshStart) return;
    const t = window.setTimeout(() => goToRef.current(0, 0, true), 80);
    return () => window.clearTimeout(t);
  }, [freshStart]);

  // Store the position; arriving at the last screen marks the lesson complete (legacy flag).
  useEffect(() => {
    storePosition(topic, walk, pos);
    if (isLastScene) {
      const store = useProgress.getState();
      if (!store.legacy.completed[topic]) store.setCompleted(topic, true);
    }
  }, [topic, walk, pos, isLastScene]);

  // Keep the newest paragraph in view; focus the title on a new scene.
  useLayoutEffect(() => {
    latest.current?.scrollIntoView({ block: "nearest" });
  }, [pos.reveal, pos.flat]);
  useEffect(() => { titleRef.current?.focus({ preventScroll: true }); }, [pos.flat]);

  const record = checks[scene.id];
  const gated = scene.kind === "check" && fullyShown && !record;

  const endHref = retryQ ? lessonHref(base, { stage: "practice", q: retryQ }) : lessonHref(base, { stage: "walk", end: true });

  function next() {
    if (player.finish()) return;
    if (pos.reveal < lastReveal) { goTo(pos.flat, pos.reveal + 1, true); return; }
    if (gated) {
      setStatus("Answer the check first, or choose Show the answer.");
      checkRef.current?.focus();
      return;
    }
    if (!isLastScene) { goTo(pos.flat + 1, 0, true, true); return; }
    navigate(endHref);
  }

  function back() {
    if (pos.reveal > 0) { goTo(pos.flat, pos.reveal - 1, false); return; }
    if (pos.flat > 0) goTo(pos.flat - 1, sceneAt(pos.flat - 1).reveals.length - 1, false);
  }

  function replay() {
    const from = initialState(scene.stage, walk.data);
    const frames: Frame[] = [];
    let cur = from;
    for (let r = 0; r <= pos.reveal; r++) {
      const f = revealFrames(cur, scene.reveals[r]!.moves, scene.stage, walk.data, reduced);
      if (f.length) { frames.push(...f); cur = f[f.length - 1]!.state; }
    }
    player.play(from, frames);
  }

  function jump(flat: number) { goTo(flat, 0, true, true); }

  const keys = useRef({ next, back, replay });
  useLayoutEffect(() => { keys.current = { next, back, replay }; });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (ignoreKey(event)) return;
      const target = event.target as Element | null;
      const onControl = Boolean(target?.closest?.("button, a, [role=button], summary"));
      const k = event.key;
      if (k === "ArrowRight") { event.preventDefault(); keys.current.next(); }
      else if (k === "ArrowLeft") { event.preventDefault(); keys.current.back(); }
      else if ((k === " " || k === "Enter") && !onControl) { event.preventDefault(); keys.current.next(); }
      else if (k === "r" || k === "R") { event.preventDefault(); keys.current.replay(); }
      else if (k === "g" || k === "G") { event.preventDefault(); onGlossaryOpenChange(true); }
      else if (/^[1-4]$/.test(k) && checkRef.current?.chooseAt(Number(k) - 1)) event.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onGlossaryOpenChange]);

  function onRecord(rec: PredictRecord) {
    storeCheck(topic, scene.id, rec);
    setChecks((c) => ({ ...c, [scene.id]: rec }));
    setStatus("");
  }

  const continueLabel = gated ? "Answer to continue"
    : !fullyShown || !isLastScene ? "Continue"
    : retryQ ? "Return to practice" : "Finish";
  const exam = scene.kind === "exam";
  const showExamLine = exam && fullyShown && !scene.reveals.some((r) => r.text.trim() === concept.examLine.trim());

  return (
    <GlossaryContext.Provider value={walk.glossary}>
      <MotionConfig reducedMotion="user">
        <section
          className="mx-auto flex min-h-0 w-full max-w-[1880px] flex-1 flex-col gap-3"
          data-testid="walk2"
          data-scene={scene.id}
          data-kind={scene.kind}
          data-reveal={pos.reveal}
          data-playing={player.view.playing || undefined}
          aria-labelledby="walk2-title"
        >
          <ConceptTicks walk={walk} flat={pos.flat} onJump={jump} />

          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_clamp(420px,29vw,580px)] gap-4">
            {/* STAGE: always dark */}
            <div className="dark relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-background text-foreground" data-testid="walk2-stage">
              {scene.widget ? (
                <div className="min-h-0 flex-1"><WidgetView widget={scene.widget} data={walk.data} key={scene.id} /></div>
              ) : (
                <div className="flex min-h-0 flex-1 flex-col p-5">
                  <StageView stage={scene.stage} data={walk.data} state={player.view.state} instant={player.view.instant} />
                </div>
              )}
              {!scene.widget && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={replay}
                  className="absolute right-3 bottom-3 text-muted-foreground"
                  aria-keyshortcuts="r"
                  data-testid="walk2-replay"
                >
                  <RotateCcw aria-hidden="true" />Replay <Kbd className="ml-1">R</Kbd>
                </Button>
              )}
            </div>

            {/* TEXT COLUMN */}
            <div className="flex min-h-0 flex-col rounded-xl border bg-card">
              <div ref={textCol} className={cn("min-h-0 flex-1 overflow-y-auto px-6 pt-5 pb-4", BODY)} data-testid="walk2-text">
                <p className={cn("mb-2 text-[13px] font-semibold tracking-[.06em] uppercase",
                  exam ? "text-exam" : scene.kind === "watchout" ? "text-trap" : "text-muted-foreground")} data-testid="walk2-kind">
                  {KIND_LABEL[scene.kind]}
                  <span className="font-medium text-muted-foreground"> · {at.scene + 1} of {concept.scenes.length}</span>
                </p>
                <h2 id="walk2-title" ref={titleRef} tabIndex={-1} className={cn(TITLE, "mb-4 outline-none")}>{scene.title}</h2>

                <div className="space-y-4">
                  {scene.reveals.slice(0, pos.reveal + 1).map((r, i) => {
                    const current = i === pos.reveal;
                    return (
                      <div key={`${scene.id}-${i}`} className={cn("transition-colors duration-200", current ? "text-foreground" : "text-muted-foreground")} data-reveal-index={i} data-current={current || undefined}>
                        <p ref={current ? latest : undefined}><RichText text={r.text} /></p>
                        {r.hinglish && (
                          <p className="mt-2 border-l-2 border-border pl-3 text-[0.86em] leading-normal text-muted-foreground" data-testid="walk2-hinglish">
                            <span className="mr-1.5 text-[12px] font-semibold tracking-[.06em] uppercase">Yaad rakho</span>
                            <RichText text={r.hinglish.replace(/^\s*yaad rakho\s*[:,-]?\s*/i, "")} />
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {scene.check && fullyShown && (
                  <div className="mt-5">
                    <CheckCard
                      key={scene.id}
                      ref={checkRef}
                      check={scene.check}
                      seed={`${topic}:walk2:${scene.id}`}
                      saved={record ?? null}
                      onRecord={onRecord}
                    />
                  </div>
                )}

                {showExamLine && (
                  <div className="mt-5 rounded-lg border border-l-[3px] border-exam-border border-l-exam-border bg-exam-bg px-4 py-3" data-testid="walk2-examline">
                    <p className="mb-1 text-[13px] font-semibold tracking-[.06em] text-exam uppercase">In the exam</p>
                    <p><RichText text={concept.examLine} /></p>
                  </div>
                )}

                {scene.source && fullyShown && (
                  <p className="mt-5 text-[14px] leading-snug text-muted-foreground" data-testid="walk2-source">Source: {scene.source}</p>
                )}
              </div>

              <p className="sr-only" role="status">{status}</p>
              {status && <p className="px-6 pb-1 text-[15px] text-focus" aria-hidden="true">{status}</p>}

              <nav aria-label="Walkthrough controls" className="flex items-center gap-2 border-t px-4 py-3">
                <Button variant="outline" className="h-11 px-4" onClick={back} disabled={pos.flat === 0 && pos.reveal === 0} data-testid="walk2-back">
                  <ArrowLeft aria-hidden="true" />Back
                </Button>
                <p className="min-w-0 flex-1 truncate text-center text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                  {scene.reveals.length > 1 && <span>{pos.reveal + 1}/{scene.reveals.length} · </span>}
                  <Kbd>Space</Kbd> next · <Kbd>R</Kbd> replay
                </p>
                <Button
                  onClick={next}
                  variant={gated ? "outline" : "default"}
                  className={cn("h-11 min-w-36 px-4", gated && "border-dashed text-muted-foreground")}
                  aria-disabled={gated || undefined}
                  data-testid="walk2-next"
                >
                  {continueLabel}{!gated && <ArrowRight aria-hidden="true" />}
                </Button>
              </nav>
            </div>
          </div>

          <Walk2StepsSheet open={stepsOpen} onOpenChange={onStepsOpenChange} walk={walk} flat={pos.flat} checks={checks} onJump={jump} />
          <GlossarySheet open={glossaryOpen} onOpenChange={onGlossaryOpenChange} walk={walk} flat={pos.flat} />
        </section>
      </MotionConfig>
    </GlossaryContext.Provider>
  );
}
