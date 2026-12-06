"use client";

import { ArrowRight, Footprints } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/content/types";
import { chapterHasRealTime, timestamp } from "@/lib/lesson/logic";
import { lessonHref, plainClick } from "@/lib/lesson/urls";
import { cn } from "@/lib/utils";

import { FilmPlayer, type FilmHandle } from "./film-player";

/**
 * Watch: the film (Vidstack, see film-player.tsx) and its chapter list. The playing
 * chapter is highlighted; clicking a chapter seeks and records ?chapter=N (v1 topic-video.js);
 * each chapter links to its walkthrough step.
 */
export function WatchStage({
  lesson, base, chapterParam, resumeStep, retryQ, navigate,
}: {
  lesson: Lesson;
  base: string;
  /** 1-based ?chapter= value, or null. */
  chapterParam: number | null;
  /** Saved walkthrough step, for "Resume at step N". */
  resumeStep: number | null;
  retryQ: number | null;
  navigate: (href: string) => void;
}) {
  const film = useRef<FilmHandle>(null);
  const [playing, setPlaying] = useState(-1);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const chapters = lesson.chapters;
  const onEnded = useCallback(() => setEnded(true), []);
  const onError = useCallback(() => setFailed(true), []);

  function seek(index: number) {
    film.current?.seekToChapter(index);
    window.history.replaceState(null, "", lessonHref(base, { chapter: index + 1, q: retryQ }));
  }

  const startStep = resumeStep ?? 1;
  const walkHref = lessonHref(base, { stage: "walk", step: startStep, q: retryQ });
  const link = (href: string) => (event: React.MouseEvent) => { if (plainClick(event)) { event.preventDefault(); navigate(href); } };

  if (!lesson.video) {
    return (
      <section className="mx-auto w-full max-w-[44rem] space-y-4 py-8" aria-labelledby="watch-title">
        <h1 id="watch-title" className="text-2xl font-semibold tracking-tight">{lesson.title}</h1>
        <p className="text-muted-foreground">This lesson has no film. {lesson.intro}</p>
        <Button asChild className="h-11 px-4"><a href={walkHref} onClick={link(walkHref)}>Start walkthrough<ArrowRight aria-hidden="true" /></a></Button>
      </section>
    );
  }

  return (
    <section aria-labelledby="watch-title" className="mx-auto grid w-full max-w-[72rem] gap-x-8 gap-y-5 min-[1800px]:max-w-[100rem] min-[1800px]:grid-cols-[minmax(0,72rem)_24rem]">
      <div className="min-w-0 space-y-3">
        <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h1 id="watch-title" className="text-2xl font-semibold tracking-tight">{lesson.title}</h1>
          <p className="text-sm text-muted-foreground">Animated lesson with Heart · {chapters.length} chapters</p>
        </header>
        <FilmPlayer
          ref={film}
          src={lesson.video.src}
          poster={lesson.video.poster}
          title={lesson.title}
          chapters={chapters}
          topic={lesson.topic}
          startChapter={chapterParam}
          onChapterChange={setPlaying}
          onEnded={onEnded}
          onError={onError}
        />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="max-w-[68ch] text-muted-foreground" role="status">
            {failed ? (
              <>The film could not play. Open the <a className="underline" href={lesson.video.src}>MP4</a> or continue to the walkthrough.</>
            ) : ended ? "Next, work through the example one move at a time." : lesson.intro}
          </p>
          <Button asChild className="ml-auto h-11 px-4">
            <a href={walkHref} onClick={link(walkHref)} data-testid="start-walk">
              {resumeStep && resumeStep > 1 ? `Resume walkthrough at step ${resumeStep}` : "Start walkthrough"}
              <ArrowRight aria-hidden="true" />
            </a>
          </Button>
        </div>
      </div>

      {chapters.length > 0 && (
        <nav aria-label="Film chapters" className="min-w-0 border-t pt-3 min-[1800px]:border-t-0 min-[1800px]:border-l min-[1800px]:pt-0 min-[1800px]:pl-6">
          <h2 className="mb-2 text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">Chapters</h2>
          <ol className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,21rem),1fr))] gap-x-4 gap-y-1 min-[1800px]:grid-cols-1" data-testid="chapters">
            {chapters.map((chapter, index) => {
              const real = chapterHasRealTime(chapters, index);
              const current = index === playing;
              const walk = lessonHref(base, { stage: "walk", step: chapter.step, q: retryQ });
              return (
                <li key={`${chapter.step}-${index}`} className={cn("group flex items-center gap-1 rounded-md pr-1 transition-colors duration-120", current && "bg-muted")}>
                  <button
                    type="button"
                    disabled={!real}
                    aria-current={current ? "true" : undefined}
                    onClick={() => seek(index)}
                    data-chapter={index}
                    className="flex min-h-10 min-w-0 flex-1 items-baseline gap-3 rounded-md px-2 py-1.5 text-left text-sm outline-none transition-colors duration-120 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:hover:bg-transparent aria-[current]:font-semibold"
                  >
                    <span className="w-10 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">{real ? timestamp(chapter.time) : "–"}</span>
                    <span className="min-w-0">{chapter.title}</span>
                  </button>
                  <a
                    href={walk}
                    onClick={link(walk)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  >
                    <Footprints aria-hidden="true" className="size-3.5" />
                    Walk through this part<span className="sr-only">: {chapter.title}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>
      )}
    </section>
  );
}
