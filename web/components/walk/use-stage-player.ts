"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Frame, StageState } from "@/lib/walk/stage-state";

export interface PlayerView {
  state: StageState;
  /** Render the state without transitions (jumps, Back, resume, finishing early). */
  instant: boolean;
  playing: boolean;
}

/**
 * Plays a reveal's frames one after another (spec §6). `play` first shows `from`
 * without transitions, then steps through the frames; `finish` (Continue during
 * playback) clears the timers and shows the end state at once; `jump` shows a state
 * at once. Nothing loops, and nothing plays after unmount.
 */
export function useStagePlayer(initial: StageState) {
  const [view, setView] = useState<PlayerView>({ state: initial, instant: true, playing: false });
  const timers = useRef<number[]>([]);
  const target = useRef<StageState>(initial);

  const clear = useCallback(() => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  }, []);
  useEffect(() => clear, [clear]);

  const jump = useCallback((state: StageState) => {
    clear();
    target.current = state;
    setView({ state, instant: true, playing: false });
  }, [clear]);

  /**
   * Show `from`, then step through `frames`. With `animateFrom`, `from` itself is reached
   * with transitions (a new scene whose elements morph from the old one) and the
   * frames start after `lead` ms.
   */
  const play = useCallback((from: StageState, frames: Frame[], opts: { animateFrom?: boolean; lead?: number } = {}) => {
    clear();
    const end = frames.length ? frames[frames.length - 1]!.state : from;
    target.current = end;
    const animateFrom = Boolean(opts.animateFrom);
    if (!frames.length) {
      setView({ state: from, instant: !animateFrom, playing: false });
      return;
    }
    setView({ state: from, instant: !animateFrom, playing: true });
    let at = animateFrom ? (opts.lead ?? 360) : 40;
    frames.forEach((frame) => {
      timers.current.push(window.setTimeout(() => {
        setView({ state: frame.state, instant: false, playing: true });
      }, at));
      at += frame.ms;
    });
    timers.current.push(window.setTimeout(() => {
      timers.current = [];
      setView((v) => ({ ...v, playing: false }));
    }, at));
  }, [clear]);

  /** Continue pressed during playback: true when it finished an animation. */
  const finish = useCallback((): boolean => {
    if (!timers.current.length) return false;
    clear();
    setView({ state: target.current, instant: true, playing: false });
    return true;
  }, [clear]);

  return { view, play, jump, finish };
}
