// Server-side builders for the hub pages. Everything returned is plain data.
import "server-only";

import { href } from "@/components/shell/routes";
import {
  getBlockLesson, getSubject, loadNote, loadNotes, loadPapers, loadQuestions,
} from "@/lib/content";
import type { Note, Subject } from "@/lib/content/types";
import { slugify } from "@/lib/slugify";

import type { ChapterOption, HubSubject, ReaderDoc } from "./types";

const words = (html: string) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;

export function getHubSubject(id: string): HubSubject {
  const s = getSubject(id);
  const notes = new Map(loadNotes(id).map((n) => [n.slug, n]));
  const questions = loadQuestions(id).map((q) => ({ id: q.id, block: q.block, topic: q.topic }));
  const papers = loadPapers(id);
  const minutes = papers.map((p) => p.minutes).filter((m): m is number => m !== null);
  return {
    id: s.id,
    title: s.title,
    goal: s.goal,
    recommendedOrder: s.recommendedOrder,
    questions,
    paperMinutes: minutes.length ? Math.min(...minutes) : null,
    hasPapers: papers.length > 0,
    blocks: s.blocks.map((b) => {
      const note = notes.get(b.slug);
      const lesson = getBlockLesson(id, b.slug);
      return {
        id: b.id,
        slug: b.slug,
        title: b.title,
        priority: b.priority,
        evidence: b.evidence,
        topics: b.topics.map((t) => ({ title: t, slug: slugify(t) })),
        hasNotes: Boolean(note),
        readMinutes: note ? Math.max(5, Math.round(words(note.html) / 200)) : 0,
        legacy: b.lessons.flatMap((l) => (l.legacy ? [l.legacy] : [])),
        lesson: lesson
          ? { topic: lesson.topic, title: lesson.title, steps: lesson.steps.length, hasVideo: Boolean(lesson.video), walkMinutes: lesson.walkTime.minutes }
          : null,
      };
    }),
  };
}

// ------------------------------------------------------------------ notes HTML

/**
 * The generated notes link to repo files (`../../../sources/...`, `README.md`). Those
 * never ship, so relative links are unwrapped to their text. In-page `#id` links and
 * absolute URLs stay.
 */
function unwrapRepoLinks(html: string): string {
  return html.replace(/<a href="([^"]*)">([\s\S]*?)<\/a>/g, (whole, target: string, inner: string) =>
    /^(#|https?:|mailto:)/.test(target) ? whole : `<span class="repo-ref">${inner}</span>`);
}

/** Tables scroll inside their own box so a wide parse table never widens the column. */
function wrapTables(html: string): string {
  return html.replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, "</table></div>");
}

/** After each `###` whose id matches a quiz topic of this block, add "Practice this topic". */
function addTopicPractice(html: string, subjectId: string, blockId: string, topicSlugs: Set<string>): string {
  return html.replace(/(<h3 id="([^"]+)">[\s\S]*?<\/h3>)/g, (whole, _h: string, id: string) =>
    topicSlugs.has(id)
      ? `${whole}\n<p class="topic-practice"><a href="${href.practice(subjectId, `topic-${blockId}-${id}`)}">Practice this topic <span aria-hidden="true">→</span></a></p>`
      : whole);
}

/** In the past papers, under each question heading, link the notes of the blocks it draws on. */
function addPaperReview(html: string, subject: Subject): string {
  const papers = loadPapers(subject.id);
  const byId = new Map(papers.flatMap((p) => p.questions).map((q) => [q.id, q]));
  return html.replace(/(<h3 id="([^"]+)">[\s\S]*?<\/h3>)/g, (whole, _h: string, id: string) => {
    const q = byId.get(id);
    const blocks = q?.blocks.map((n) => subject.blocks.find((b) => b.id === n)).filter((b) => b !== undefined) ?? [];
    if (!blocks.length) return whole;
    const links = blocks.map((b) => `<a href="${href.notes(subject.id, b.slug)}">${b.id} ${escapeHtml(b.title)}</a>`).join(", ");
    return `${whole}\n<p class="topic-practice">Notes: ${links}</p>`;
  });
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function blockReaderDoc(subjectId: string, slug: string): ReaderDoc | null {
  const subject = getSubject(subjectId);
  const block = subject.blocks.find((b) => b.slug === slug);
  const note = loadNote(subjectId, slug);
  if (!block || !note) return null;
  const topicSlugs = new Set(loadQuestions(subjectId).filter((q) => q.block === block.id).map((q) => slugify(q.topic)));
  const html = addTopicPractice(wrapTables(unwrapRepoLinks(note.html)), subjectId, block.id, topicSlugs);
  return { slug, title: note.title, html, sections: note.sections };
}

export function papersReaderDoc(subjectId: string): ReaderDoc | null {
  const subject = getSubject(subjectId);
  if (!subject.pastPapers) return null;
  const note = loadNote(subjectId, subject.pastPapers);
  if (!note) return null;
  const html = addPaperReview(wrapTables(unwrapRepoLinks(note.html)), subject);
  return { slug: note.slug, title: note.title, html, sections: note.sections };
}

/** Revision HTML of one tier, cleaned the same way as the chapters. */
export function revisionHtml(note: Note, tier: "day" | "hours" | "minutes"): string | null {
  const html = note.revision[tier];
  return html ? wrapTables(unwrapRepoLinks(html)) : null;
}

export function chapterOptions(subjectId: string): ChapterOption[] {
  const subject = getSubject(subjectId);
  const notes = new Set(loadNotes(subjectId).map((n) => n.slug));
  const options: ChapterOption[] = subject.blocks
    .filter((b) => notes.has(b.slug))
    .map((b) => ({ value: b.slug, label: `${b.id} · ${b.title}`, href: href.notes(subjectId, b.slug) }));
  if (subject.pastPapers && notes.has(subject.pastPapers)) {
    options.push({ value: subject.pastPapers, label: "Past papers", href: href.papers(subjectId) });
  }
  return options;
}
