"use client";

import "@vidstack/react/player/styles/default/theme.css";
import "@vidstack/react/player/styles/default/layouts/video.css";

import {
  MediaPlayer, MediaProvider, PlayButton, Poster, Track, useMediaRemote, useMediaState,
  type MediaStorage,
} from "@vidstack/react";
import { DefaultVideoLayout, defaultLayoutIcons } from "@vidstack/react/player/layouts/default";
import { Play } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";

import type { Chapter } from "@/lib/content/types";
import { chapterAtTime, chapterHasRealTime } from "@/lib/lesson/logic";
import { filmTimeKey, readRaw, remove, storeRaw } from "@/lib/progress";

// Player preferences shared by every film (not lesson progress, so not in export/import).
const PREFS_KEY = "study:film";

export interface FilmHandle {
  seekToChapter: (index: number) => void;
}

const vttTime = (seconds: number) => {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms % 1000, 3)}`;
};

/** WebVTT chapters from lesson.js `chapters` (only chapters with a real time). The last cue ends at `end`. */
export function chaptersVtt(chapters: readonly Chapter[], end: number): string {
  const timed = chapters.filter((_, i) => chapterHasRealTime(chapters, i));
  const cues = timed.map((c, i) => {
    const stop = i + 1 < timed.length ? timed[i + 1]!.time : Math.max(end, c.time + 1);
    return `${i + 1}\n${vttTime(c.time)} --> ${vttTime(stop)}\n${c.title.replace(/-->/g, "→")}`;
  });
  return `WEBVTT\n\n${cues.join("\n\n")}\n`;
}

/**
 * Vidstack storage: volume, mute, speed and captions under study:film:*, and the start
 * time from ?chapter= or the v1 film-time key (compiler-design:<topic>:film-time,
 * written as String(seconds) and removed at the end, as topic-video.js did).
 */
function filmStorage(topic: string, startAt: () => number | null): MediaStorage {
  const get = <T,>(name: string, parse: (raw: string) => T | null): Promise<T | null> => {
    const raw = readRaw(`${PREFS_KEY}:${name}`);
    return Promise.resolve(raw === null ? null : parse(raw));
  };
  const set = (name: string, value: unknown) => { storeRaw(`${PREFS_KEY}:${name}`, String(value)); return Promise.resolve(); };
  const num = (raw: string) => (Number.isFinite(Number(raw)) ? Number(raw) : null);
  let savedSecond = -1;
  return {
    getVolume: () => get("volume", num),
    setVolume: (v) => set("volume", v),
    getMuted: () => get("muted", (raw) => raw === "true"),
    setMuted: (m) => set("muted", m),
    getPlaybackRate: () => get("rate", num),
    setPlaybackRate: (r) => set("rate", r),
    getCaptions: () => get("captions", (raw) => raw === "true"),
    setCaptions: (c) => set("captions", c),
    getLang: () => Promise.resolve(null),
    getVideoQuality: () => Promise.resolve(null),
    getAudioGain: () => Promise.resolve(null),
    getTime: () => {
      const start = startAt();
      if (start !== null) return Promise.resolve(start);
      const resume = Number(readRaw(filmTimeKey(topic)));
      return Promise.resolve(resume > 0 ? resume : null);
    },
    setTime: (time, ended) => {
      if (ended) { remove(filmTimeKey(topic)); return Promise.resolve(); }
      const seconds = Math.floor(time);
      if (seconds !== savedSecond && seconds > 0) { savedSecond = seconds; storeRaw(filmTimeKey(topic), String(seconds)); }
      return Promise.resolve();
    },
  };
}

/**
 * The lesson film: Vidstack's MediaPlayer with its Default Video Layout (controls, seek bar
 * with chapter ticks from the chapters track, speed menu, volume, full screen, keyboard
 * shortcuts, auto-hiding controls, big play button). Mounted only on the Watch stage, so
 * its document-level shortcuts are scoped to it. Themed in styles/board.css (.lesson-film).
 */
export function FilmPlayer({
  src, poster, title, chapters, topic, startChapter, onChapterChange, onEnded, onError, ref,
}: {
  src: string;
  poster: string;
  title: string;
  chapters: Chapter[];
  topic: string;
  /** 1-based ?chapter= to start at, if any. */
  startChapter: number | null;
  onChapterChange?: (index: number) => void;
  onEnded?: () => void;
  onError?: () => void;
  ref?: Ref<FilmHandle>;
}) {
  const { resolvedTheme } = useTheme();
  // ?chapter= only decides the first start time; later chapter clicks seek through the bridge.
  const [start] = useState(startChapter);
  const storage = useMemo(() => filmStorage(topic, () => {
    const index = (start ?? 0) - 1;
    return chapters[index] && chapterHasRealTime(chapters, index) ? chapters[index]!.time : null;
  }), [topic, chapters, start]);

  return (
    <MediaPlayer
      className="lesson-film"
      title={title}
      src={{ src, type: "video/mp4" }}
      playsInline
      load="eager"
      posterLoad="eager"
      crossOrigin={null}
      storage={storage}
      keyTarget="document"
      keyShortcuts={{
        togglePaused: "k Space",
        toggleMuted: "m",
        toggleFullscreen: "f",
        toggleCaptions: "c",
        seekBackward: "j J ArrowLeft",
        seekForward: "l L ArrowRight",
        volumeUp: "ArrowUp",
        volumeDown: "ArrowDown",
        speedUp: ">",
        slowDown: "<",
      }}
      onEnded={onEnded}
      onError={onError}
      data-testid="film-player"
    >
      <MediaProvider>
        <Poster className="vds-poster" src={poster} alt="" />
        <ChapterTrack chapters={chapters} />
      </MediaProvider>
      <DefaultVideoLayout
        icons={defaultLayoutIcons}
        colorScheme={resolvedTheme === "light" ? "light" : "dark"}
        seekStep={5}
        playbackRates={[0.75, 1, 1.25, 1.5, 1.75, 2]}
      />
      {/* Big centred play on the poster before the first play (the layout only has one on small screens). */}
      <PlayButton className="lesson-film-bigplay" aria-label="Play film" data-testid="film-big-play">
        <Play aria-hidden="true" className="size-8 translate-x-0.5 fill-current" />
      </PlayButton>
      <FilmBridge chapters={chapters} onChapterChange={onChapterChange} handleRef={ref} />
    </MediaPlayer>
  );
}

/** The chapters track, written once the duration is known so the last chapter ends with the film. */
function ChapterTrack({ chapters }: { chapters: Chapter[] }) {
  const duration = useMediaState("duration");
  const content = useMemo(() => (duration > 0 ? chaptersVtt(chapters, duration) : null), [chapters, duration]);
  if (!content || !chapters.length) return null;
  return <Track kind="chapters" type="vtt" content={content} language="en" label="Chapters" default />;
}

/** Reports the playing chapter to the list beside the film and seeks when a chapter is clicked. */
function FilmBridge({
  chapters, onChapterChange, handleRef,
}: {
  chapters: Chapter[];
  onChapterChange?: (index: number) => void;
  handleRef?: Ref<FilmHandle>;
}) {
  const currentTime = useMediaState("currentTime");
  const canSeek = useMediaState("canSeek");
  const timed = chapters.some((_, i) => chapterHasRealTime(chapters, i));
  const index = timed ? chapterAtTime(chapters, currentTime) : -1;
  const pending = useRef<number | null>(null);
  const remote = useMediaRemote();

  useEffect(() => { onChapterChange?.(index); }, [index, onChapterChange]);

  useImperativeHandle(handleRef, () => ({
    seekToChapter(i) {
      const chapter = chapters[i];
      if (!chapter) return;
      if (canSeek) remote.seek(chapter.time);
      else pending.current = chapter.time;
    },
  }), [chapters, canSeek, remote]);

  useEffect(() => {
    if (canSeek && pending.current !== null) {
      remote.seek(pending.current);
      pending.current = null;
    }
  }, [canSeek, remote]);

  return null;
}
