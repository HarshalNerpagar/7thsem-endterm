// Builds the per-subject search index from the same loaders the pages use.
// Plain Node (run by scripts/build-search-index.ts through type stripping), so
// imports carry explicit .ts extensions. Quiz entries carry the prompt only:
// no options, answers or explanations, so search never reveals an answer.

import { lessonForBlock, loadNotes, loadQuestions, loadSubject } from "../content/load.ts";
import type { Block, Subject } from "../content/types.ts";
import { slugify } from "../slugify.ts";
import { href } from "../../components/shell/routes.ts";

import { aliasKeywords, clip, firstSentence, plainText, shortName } from "./normalize.ts";
import type { SearchIndexFile, StoredDoc } from "./types.ts";

const TEXT_MAX = 240;

interface Section { level: 2 | 3; id: string; title: string; html: string; parent: string | null }

/** Split generated notes HTML at its h2/h3 headings. */
function sections(html: string): Section[] {
  const re = /<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g;
  const marks = [...html.matchAll(re)];
  let parent: string | null = null;
  return marks.map((m, i) => {
    const level = Number(m[1]) as 2 | 3;
    // Drop trailing citations such as "[Lecture 02 p. 9]" from the visible title.
    const title = plainText(m[3] ?? "").replace(/\s*\[[^\]]*\]\s*$/, "");
    if (level === 2) parent = title;
    const start = (m.index ?? 0) + m[0].length;
    const end = marks[i + 1]?.index ?? html.length;
    return { level, id: m[2] ?? "", title, html: html.slice(start, end), parent: level === 3 ? parent : null };
  });
}

/** Section prose without callout labels, citations or tables, for snippets. */
function prose(html: string): string {
  return plainText(
    html
      .replace(/<p class="callout-label">[\s\S]*?<\/p>/g, " ")
      .replace(/<span class="cite">[\s\S]*?<\/span>/g, " ")
      .replace(/<table[\s\S]*?<\/table>/g, " ")
      .replace(/<pre[\s\S]*?<\/pre>/g, " "),
  );
}

function bodyText(html: string): string {
  return clip(plainText(html.replace(/<span class="cite">[\s\S]*?<\/span>/g, " ")), TEXT_MAX);
}

const blockLabel = (b: Block) => `${b.id} ${b.title}`;

export function buildSubjectIndex(subjectId: string): SearchIndexFile {
  const subject: Subject = loadSubject(subjectId);
  const notes = loadNotes(subjectId);
  const questions = loadQuestions(subjectId);
  const s = subject.id;
  const docs: StoredDoc[] = [];
  const add = (d: StoredDoc) => {
    // `text` holds only what the snippet does not already show (the client matches both).
    const shown = d.snippet.replace(/…$/, "");
    if (d.text && shown && d.text.startsWith(shown)) d.text = d.text.slice(shown.length).trim();
    if (d.text && d.text.length > 1 && d.text.endsWith("…")) d.text = d.text.slice(0, -1);
    if (!d.text || d.text === d.title) delete d.text;
    if (!d.topic) delete d.topic;
    if (!d.keywords?.length) delete d.keywords;
    docs.push(d);
  };

  // ---- topics and note headings
  for (const block of subject.blocks) {
    const note = notes.find((n) => n.slug === block.slug);
    const secs = note ? sections(note.html) : [];
    const topicSlugs = new Set<string>();
    for (const topic of block.topics) {
      const slug = slugify(topic);
      topicSlugs.add(slug);
      const sec = secs.find((x) => x.id === slug);
      add({
        kind: "topic", block: block.id,
        title: plainText(topic),
        path: [blockLabel(block)],
        snippet: sec ? firstSentence(prose(sec.html)) : "",
        keywords: aliasKeywords(topic),
        href: href.notes(s, block.slug, slug),
        topic: plainText(topic),
        text: sec ? bodyText(sec.html) : "",
      });
    }
    for (const sec of secs) {
      if (topicSlugs.has(sec.id) || /^sources?$/i.test(sec.title)) continue;
      add({
        kind: "heading", block: block.id,
        title: sec.title,
        path: [blockLabel(block), ...(sec.parent ? [sec.parent] : [])],
        snippet: firstSentence(prose(sec.html)),
        keywords: aliasKeywords(`${sec.title} ${sec.parent ?? ""}`),
        href: href.notes(s, block.slug, sec.id),
        text: bodyText(sec.html),
      });
    }
  }

  // ---- past papers (h2 = assessment, h3 = question)
  const papersNote = subject.pastPapers ? notes.find((n) => n.slug === subject.pastPapers) : undefined;
  if (papersNote) {
    for (const sec of sections(papersNote.html)) {
      const isAssessment = sec.level === 2;
      if (isAssessment && !/marks?/i.test(sec.title)) continue;
      const blocks = /block (\d\d(?:[^·]*?\d\d)*)/i.exec(sec.title)?.[1]?.match(/\d\d/g) ?? [];
      const title = sec.title.replace(/\s*·\s*blocks?\s+[\d\s,/()+]+$/i, "").trim();
      add({
        kind: "paper", block: blocks[0] ?? "",
        title,
        path: isAssessment ? ["Past papers"] : ["Past papers", ...(sec.parent ? [sec.parent] : [])],
        snippet: firstSentence(prose(sec.html)),
        keywords: [...aliasKeywords(sec.title), ...blocks.map((b) => `block${b}`)],
        href: `${href.papers(s)}#${sec.id}`,
        text: bodyText(sec.html),
      });
    }
  }

  // ---- lesson steps (the block's primary lesson, reachable at /learn/[block])
  const blockMeta: SearchIndexFile["blocks"] = [];
  for (const block of subject.blocks) {
    const lesson = lessonForBlock(block);
    blockMeta.push({ id: block.id, slug: block.slug, title: block.title, ...(lesson ? { lesson: lesson.topic, steps: lesson.steps.length } : {}) });
    if (!lesson) continue;
    const chapters = [...lesson.chapters].sort((a, b) => a.step - b.step);
    lesson.steps.forEach((step, i) => {
      const n = i + 1;
      const chapter = chapters.filter((c) => c.step <= n).at(-1);
      const caption = plainText(step.caption);
      add({
        kind: "step", block: block.id,
        title: plainText(step.title),
        path: [blockLabel(block), ...(chapter ? [chapter.title] : []), `Step ${n}`],
        snippet: clip(caption, 140),
        keywords: aliasKeywords(step.title),
        href: `${href.learn(s, block.slug)}?stage=walk&step=${n}`,
        text: clip(`${caption} ${plainText(step.board.replace(/</g, " <"))}`, TEXT_MAX),
      });
    });
  }

  // ---- practice questions: prompt only
  for (const q of questions) {
    const block = subject.blocks.find((b) => b.id === q.block);
    const prompt = plainText(q.prompt);
    add({
      kind: "quiz", block: q.block,
      title: clip(prompt, 110),
      path: [block ? blockLabel(block) : `Block ${q.block}`, q.topic],
      snippet: `${q.topic} · ${q.skill === "recognize" ? "Recognise" : q.skill === "produce" ? "Produce" : "Explain"}`,
      keywords: aliasKeywords(q.topic),
      href: `${href.practice(s, `block-${q.block}`)}?q=${encodeURIComponent(q.id)}`,
      topic: q.topic,
      text: clip(prompt, TEXT_MAX),
    });
  }

  return {
    version: 1,
    subject: s,
    title: subject.title,
    short: shortName(subject.title),
    builtAt: new Date().toISOString(),
    order: [...new Set([...subject.recommendedOrder.map((r) => r.block), ...subject.blocks.map((b) => b.id)])],
    blocks: blockMeta,
    hasLab: subject.blocks.some((b) => b.lessons.some((l) => l.href.startsWith("grammar-lab.html"))),
    docs,
  };
}
