"use client";

// ⌘K palette (research/ux-v2/learning-ux.md §2). cmdk renders and handles the keys;
// we rank over the prebuilt index (`shouldFilter={false}`), at most 6 rows a group.
// The index is fetched on first open. Quiz rows open a one-question practice and
// never show options or answers.

import {
  ArrowRight, BookOpen, CircleDot, Clock, DatabaseBackup, FlaskConical, Footprints, GraduationCap, Hash, House,
  ListChecks, Monitor, Moon, NotebookText, Play, Repeat, ScrollText, Search, Sun, TriangleAlert,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ComponentType } from "react";

import { Button } from "@/components/ui/button";
import {
  Command, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { loadAll, type LoadedIndex } from "@/lib/search/client";
import {
  closest, compareHits, GROUP_LIMIT, highlight, parseQuery, prepareFields, search, snippetFor, textScore, titleCovers, titlePhrase,
  type Hit, type Query,
} from "@/lib/search/rank";
import type { SearchDoc, SearchKind } from "@/lib/search/types";

import { goTo } from "./navigate";
import { href, parsePath } from "./routes";
import { openBackupDialog, pushRecent, readRecent, SEARCH_USED_KEY, setItem, useStoredValue, type RecentItem } from "./shell-store";
import type { NavSubject } from "./shell-data";
import { continueLesson, nextInOrder, weakTopics } from "./study-state";

type Icon = ComponentType<{ className?: string }>;

interface Row {
  id: string;
  title: string;
  snippet?: string;
  chip?: string;
  icon: Icon;
  href?: string;
  run?: () => void;
  /** Saved to "recent" when opened. */
  remember?: boolean;
  kind: string;
  /** Every query token is in the title: preferred for the initial selection. */
  strong?: boolean;
  /** The query is a phrase in the title: preferred over `strong`. */
  phrase?: boolean;
}

interface Group { id: string; heading: string; rows: Row[] }

interface Action extends Row {
  keywords: string[];
  /** Text matched instead of `title` (the Continue title names a block, which should not match topic searches). */
  match?: string;
}

const KIND_ICON: Record<SearchKind, Icon> = { topic: Hash, heading: NotebookText, step: Play, quiz: ListChecks, paper: ScrollText };
const GROUP_HEADING: Record<SearchKind, string> = {
  topic: "Topics", heading: "Notes", step: "Lesson steps", quiz: "Practice", paper: "Past papers",
};
const KIND_ORDER: SearchKind[] = ["topic", "heading", "step", "quiz", "paper"];

const LAB_TABS: [string, string, string][] = [
  ["ff", "FIRST & FOLLOW", "first follow sets nullable"],
  ["ll1", "LL(1) table", "ll1 predictive parsing table"],
  ["lr0", "LR(0) items", "lr0 items closure goto states"],
  ["slr", "SLR(1) table", "slr action goto table"],
  ["lr1", "LR(1) items", "lr1 lookahead items canonical"],
  ["clr", "CLR(1) table", "clr canonical lr1 table"],
  ["lalr", "LALR(1) table", "lalr merge core states"],
  ["trace", "Parse trace", "trace stack input moves shift reduce"],
];

function chipFor(doc: SearchDoc, short: string): string {
  const parts = [short];
  if (doc.block) parts.push(doc.block);
  if (doc.kind === "step") parts.push(doc.path.at(-1) ?? "");
  return parts.filter(Boolean).join(" · ");
}

function useIsMac(): boolean {
  const [mac, setMac] = useState(true);
  useEffect(() => {
    const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- platform is only known on the client
    setMac(/mac|iphone|ipad/i.test(platform));
  }, []);
  return mac;
}

function Marked({ text, tokens }: { text: string; tokens: string[] }) {
  return (
    <>
      {highlight(text, tokens).map((s, i) =>
        s.mark ? <mark key={i} className="rounded-sm bg-focus-mark px-px text-foreground">{s.text}</mark> : <span key={i}>{s.text}</span>,
      )}
    </>
  );
}

export function SearchCommand({ subjects }: { subjects: NavSubject[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const parsed = parsePath(pathname);
  const subject = subjects.find((s) => s.id === parsed.subject) ?? subjects[0] ?? null;
  const { setTheme } = useTheme();
  const isMac = useIsMac();
  const used = useStoredValue(SEARCH_USED_KEY) === "1";

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [value, setValue] = useState("");
  const [indexes, setIndexes] = useState<LoadedIndex[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentItem[]>([]);
  const deferred = useDeferredValue(query);
  const listRef = useRef<HTMLDivElement>(null);

  const hydrated = useHydrated();
  const hub = useProgress((s) => (subject ? s.hubs[subject.id] : undefined));
  const legacy = useProgress((s) => s.legacy);

  // ---- open / close
  const show = useCallback(() => {
    setOpen(true);
    setRecent(readRecent());
    setItem(SEARCH_USED_KEY, "1");
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable='true']");
      if ((event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey) && !event.altKey) {
        event.preventDefault();
        if (open) setOpen(false); else show();
      } else if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        show();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, show]);

  // ---- lazy index load on first open
  useEffect(() => {
    if (!open || indexes) return;
    let cancelled = false;
    loadAll(subject?.id ?? null)
      .then((list) => { if (!cancelled) { setIndexes(list); setLoadError(null); } })
      .catch((error: unknown) => { if (!cancelled) setLoadError(error instanceof Error ? error.message : String(error)); });
    return () => { cancelled = true; };
  }, [open, indexes, subject?.id]);

  const onOpenChange = (next: boolean) => {
    if (next) show(); else setOpen(false);
    if (!next) setQuery("");
  };

  // ---- derived study state
  const questionMap = useMemo(() => {
    const map = new Map<string, { topic: string; block: string }>();
    const idx = indexes?.find((i) => i.file.subject === subject?.id);
    for (const p of idx?.docs ?? []) {
      if (p.doc.kind !== "quiz" || !p.doc.topic) continue;
      const qid = new URL(p.doc.href, "http://x").searchParams.get("q");
      if (qid) map.set(qid, { topic: p.doc.topic, block: p.doc.block });
    }
    return map;
  }, [indexes, subject?.id]);

  const weak = useMemo(() => (hydrated ? weakTopics(hub, questionMap) : []), [hydrated, hub, questionMap]);
  const weakSet = useMemo(() => new Set(weak.map((w) => w.topic.toLowerCase())), [weak]);
  // Reading walk-step keys touches localStorage, so only compute while the palette is open.
  const continueTarget = useMemo(() => (open && hydrated && subject ? continueLesson(subject, legacy) : null), [open, hydrated, subject, legacy]);
  const nextBlock = useMemo(() => (open && hydrated && subject ? nextInOrder(subject, hub, legacy) : null), [open, hydrated, subject, hub, legacy]);

  // ---- actions (matched with the same text scorer)
  const actions = useMemo<Action[]>(() => {
    if (!subject) return [];
    const s = subject.id;
    const list: Action[] = [];
    if (continueTarget) {
      list.push({
        id: "action:continue", kind: "action", icon: Play, remember: false,
        title: `Continue: ${continueTarget.block.id} ${continueTarget.block.title}`,
        snippet: `Walkthrough step ${continueTarget.step} of ${continueTarget.steps}`,
        href: continueTarget.href, keywords: ["resume", "lesson", "walkthrough"], match: "Continue lesson",
      });
    }
    list.push(
      { id: "action:weak", kind: "action", icon: TriangleAlert, title: "Practice weak topics", href: href.practice(s, "weak"), keywords: ["weak", "practice", "mistakes", "practice"] },
      { id: "action:review", kind: "action", icon: Repeat, title: "Review due questions", href: href.practice(s, "review"), keywords: ["review", "spaced", "due", "practice"] },
      { id: "action:mixed", kind: "action", icon: ListChecks, title: "Mixed practice", href: href.practice(s, "mixed"), keywords: ["practice", "quiz", "mixed", "practice"] },
      { id: "action:today", kind: "action", icon: House, title: "Today", href: href.subject(s), keywords: ["dashboard", "home", "today"] },
      { id: "action:walkthroughs", kind: "action", icon: Footprints, title: "Walkthroughs", href: href.walkthroughs(s), keywords: ["walkthrough", "walk", "lesson", "blocks", "resume"] },
      { id: "action:order", kind: "action", icon: GraduationCap, title: "Best order", href: href.order(s), keywords: ["learn", "order", "plan", "roadmap"] },
      { id: "action:papers", kind: "action", icon: ScrollText, title: "Past papers", href: href.papers(s), keywords: ["papers", "exam", "mid", "contest"] },
      { id: "action:rev-min", kind: "action", icon: BookOpen, title: "Revise: 30-minute sheet", href: href.revise(s, "minutes"), keywords: ["revise", "revision", "sheet", "minutes", "cheat"] },
      { id: "action:rev-hours", kind: "action", icon: BookOpen, title: "Revise: 2-hour notes", href: href.revise(s, "hours"), keywords: ["revise", "revision", "hours"] },
      { id: "action:rev-day", kind: "action", icon: BookOpen, title: "Revise: 1-day notes", href: href.revise(s, "day"), keywords: ["revise", "revision", "day"] },
    );
    if (subject.hasLab) list.push({ id: "action:lab", kind: "action", icon: FlaskConical, title: "Open grammar lab", href: href.lab(s), keywords: ["lab", "grammar", "tool", "check"] });
    for (const other of subjects) {
      if (other.id === s) continue;
      list.push({ id: `action:subject:${other.id}`, kind: "action", icon: ArrowRight, title: `Switch to ${other.title}`, href: href.subject(other.id), keywords: ["switch", "subject"] });
    }
    if (subjects.length === 1) list.push({ id: "action:subjects", kind: "action", icon: ArrowRight, title: "Switch subject", href: "/", keywords: ["switch", "subject", "choose"] });
    list.push(
      { id: "action:theme-system", kind: "action", icon: Monitor, title: "Theme: System", run: () => setTheme("system"), keywords: ["theme", "appearance", "auto", "colour", "color"] },
      { id: "action:theme-light", kind: "action", icon: Sun, title: "Theme: Light", run: () => setTheme("light"), keywords: ["theme", "appearance", "light", "mode"] },
      { id: "action:theme-dark", kind: "action", icon: Moon, title: "Theme: Dark", run: () => setTheme("dark"), keywords: ["theme", "appearance", "dark", "mode", "night"] },
      { id: "action:backup", kind: "action", icon: DatabaseBackup, title: "Progress backup", snippet: "Export or import your progress file", run: openBackupDialog, keywords: ["backup", "export", "import", "progress", "save", "restore"] },
    );
    return list;
  }, [subject, subjects, continueTarget, setTheme]);

  const preparedActions = useMemo(() => actions.map((a) => ({ a, f: prepareFields(a.match ?? a.title, a.keywords) })), [actions]);
  const labTools = useMemo(() => (subject?.hasLab
    ? LAB_TABS.map(([tab, label, kw]) => ({ tab, label, f: prepareFields(`Grammar lab ${label}`, kw.split(" ")) }))
    : []), [subject?.hasLab]);

  // ---- results
  const q: Query = useMemo(() => parseQuery(deferred), [deferred]);
  const shortOf = useMemo(() => new Map((indexes ?? []).map((i) => [i.file.subject, i.file.short])), [indexes]);

  const groups = useMemo<Group[]>(() => {
    if (!subject) return [];
    const toRow = (doc: SearchDoc, strong: boolean, phrase: boolean): Row => ({
      id: doc.id, kind: doc.kind, icon: KIND_ICON[doc.kind], href: doc.href, remember: true, strong, phrase,
      title: doc.title, snippet: snippetFor(doc, q.tokens), chip: chipFor(doc, shortOf.get(doc.subject) ?? ""),
    });

    if (!q.tokens.length) {
      if (q.scope !== "all") return [];
      const out: Group[] = [];
      const start: Row[] = [];
      if (continueTarget) {
        start.push({
          id: "start:continue", kind: "continue", icon: Play, href: continueTarget.href,
          title: `Continue: ${continueTarget.block.id} ${continueTarget.block.title}`,
          snippet: `Walkthrough step ${continueTarget.step} of ${continueTarget.steps}`, chip: `${subject.short} · ${continueTarget.block.id}`,
        });
      }
      if (nextBlock && nextBlock.id !== continueTarget?.block.id) {
        start.push({
          id: "start:next", kind: "next", icon: CircleDot, href: href.learn(subject.id, nextBlock.slug),
          title: `Next in Best order: ${nextBlock.id} ${nextBlock.title}`,
          snippet: "Film, walkthrough and practice for this block", chip: `${subject.short} · ${nextBlock.id}`,
        });
      }
      if (start.length) out.push({ id: "start", heading: "Do this now", rows: start });
      if (recent.length) {
        out.push({ id: "recent", heading: "Recent", rows: recent.map((r) => ({ ...r, id: `recent:${r.id}`, icon: Clock, remember: true })) });
      }
      if (weak.length) {
        const topicDocs = new Map((indexes?.find((i) => i.file.subject === subject.id)?.docs ?? [])
          .filter((p) => p.doc.kind === "topic").map((p) => [p.doc.title.toLowerCase(), p.doc]));
        out.push({
          id: "weak", heading: "Weak topics",
          rows: weak.slice(0, 5).map((w) => ({
            id: `weak:${w.topic}`, kind: "weak", icon: TriangleAlert,
            href: topicDocs.get(w.topic.toLowerCase())?.href ?? href.practice(subject.id, `block-${w.block}`),
            title: w.topic,
            snippet: `${Math.round((100 * w.firstTry) / w.tried)}% first try of ${w.tried}${w.sureWrong ? " · sure but wrong" : ""}`,
            chip: `${subject.short} · ${w.block}`,
          })),
        });
      }
      out.push({
        id: "jump", heading: "Jump to",
        rows: actions.filter((a) => ["action:today", "action:order", "action:weak", "action:papers", "action:rev-min", "action:lab"].includes(a.id)),
      });
      return out;
    }

    const out: Group[] = [];
    if (q.scope === "all" || q.scope === "actions") {
      const hits = preparedActions
        .map(({ a, f }) => ({ a, score: textScore(f, q), strong: titleCovers(f, q), phrase: titlePhrase(f, q) }))
        .filter((h) => h.score > 0)
        .sort((x, y) => y.score - x.score)
        .slice(0, GROUP_LIMIT);
      if (hits.length) out.push({ id: "actions", heading: "Actions", rows: hits.map((h) => ({ ...h.a, strong: h.strong, phrase: h.phrase })) });
    }
    if (indexes && q.scope !== "actions") {
      const ctx = { currentSubject: subject.id, weak: weakSet };
      const merged: Record<SearchKind, Hit[]> = { topic: [], heading: [], step: [], quiz: [], paper: [] };
      for (const idx of indexes) {
        const r = search(idx.docs, q, ctx);
        for (const k of KIND_ORDER) merged[k].push(...r[k]);
      }
      for (const k of KIND_ORDER) {
        const hits = merged[k].sort(compareHits).slice(0, GROUP_LIMIT);
        if (hits.length) out.push({ id: k, heading: GROUP_HEADING[k], rows: hits.map((h) => toRow(h.doc, h.strong, h.phrase)) });
      }
    }
    if (q.scope === "all" && labTools.length) {
      const tools = labTools
        .map((t) => ({ t, score: textScore(t.f, q) }))
        .filter((h) => h.score > 0)
        .sort((x, y) => y.score - x.score)
        .slice(0, 3);
      if (tools.length) {
        out.push({
          id: "tools", heading: "Grammar lab",
          rows: tools.map(({ t }) => ({
            id: `tool:${t.tab}`, kind: "tool", icon: FlaskConical, remember: true, strong: false,
            title: `Grammar lab: ${t.label}`, snippet: "Check your paper answer against the engine",
            href: `${href.lab(subject.id)}?tab=${t.tab}`, chip: subject.short,
          })),
        });
      }
    }
    return out;
  }, [subject, q, indexes, preparedActions, labTools, actions, continueTarget, nextBlock, recent, weak, weakSet, shortOf]);

  const rows = useMemo(() => groups.flatMap((g) => g.rows), [groups]);
  const rowById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  // When results change, select the first row whose title holds the query as a phrase,
  // else every query token, else the first row. Groups keep their fixed order; a
  // body-only topic match should not win Enter.
  const firstId = (rows.find((r) => r.phrase) ?? rows.find((r) => r.strong) ?? rows[0])?.id ?? "";
  const resultKey = rows.map((r) => r.id).join("|");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset cmdk's controlled selection when results change
    setValue(firstId);
    requestAnimationFrame(() => {
      const list = listRef.current;
      const selected = list?.querySelector<HTMLElement>("[cmdk-item][aria-selected=true]");
      if (!list) return;
      if (selected && selected.offsetTop + selected.offsetHeight > list.clientHeight) selected.scrollIntoView({ block: "nearest" });
      else list.scrollTo({ top: 0 });
    });
  }, [resultKey, firstId]);

  // ---- "nothing found" helpers
  const topicDocs = useMemo(() => (indexes ?? []).flatMap((i) => i.docs.filter((p) => p.doc.kind === "topic").map((p) => p.doc)), [indexes]);
  const suggestion = useMemo(
    () => (q.tokens.length && !rows.length && indexes ? closest(q.tokens.join(" "), topicDocs, (d) => d.title) : null),
    [q, rows.length, indexes, topicDocs],
  );

  // ---- open a row
  const activate = useCallback((row: Row, newTab = false) => {
    if (row.remember && row.href) {
      const base = row.id.replace(/^recent:/, "");
      pushRecent({ id: base, title: row.title, href: row.href, kind: row.kind, chip: row.chip });
    }
    if (row.run) { setOpen(false); setQuery(""); row.run(); return; }
    if (!row.href) return;
    if (newTab) { window.open(row.href, "_blank", "noopener"); return; }
    setOpen(false);
    setQuery("");
    goTo(router, row.href);
  }, [router]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      const row = rowById.get(value);
      if (row) { event.preventDefault(); activate(row, true); }
      return;
    }
    if (event.key === "Tab" && groups.length) {
      event.preventDefault();
      const at = groups.findIndex((g) => g.rows.some((r) => r.id === value));
      const next = (at + (event.shiftKey ? -1 : 1) + groups.length) % groups.length;
      const target = groups[next]?.rows[0];
      if (target) {
        setValue(target.id);
        requestAnimationFrame(() => {
          listRef.current?.querySelector(`[data-group-id="${groups[next]!.id}"]`)?.scrollIntoView({ block: "nearest" });
        });
      }
    }
  };

  const scopeLabel = subjects.length > 1 ? `All ${subjects.length} subjects · ${subject?.title ?? ""} first` : subject?.title ?? "";
  const loading = open && !indexes && !loadError;

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={show}
        className="h-8 w-full max-w-[28rem] justify-start gap-2 bg-background px-2.5 font-normal text-muted-foreground shadow-none hover:bg-accent/60 dark:bg-background"
        aria-label="Search (Command K)"
        aria-keyshortcuts="Meta+K Control+K /"
      >
        <Search aria-hidden />
        <span className="flex-1 truncate text-left">{used ? "Search" : `Press ${isMac ? "⌘K" : "Ctrl K"} to find any topic`}</span>
        <Kbd className="font-mono">{isMac ? "⌘K" : "Ctrl K"}</Kbd>
      </Button>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          showCloseButton={false}
          className="top-[18vh] max-w-[40rem] translate-y-0 gap-0 overflow-hidden rounded-xl p-0 sm:max-w-[40rem]"
          onEscapeKeyDown={(event) => { if (query) { event.preventDefault(); setQuery(""); } }}
        >
          <DialogTitle className="sr-only">Search</DialogTitle>
          <DialogDescription className="sr-only">Search topics, notes, lesson steps, practice questions and past papers.</DialogDescription>
          <Command shouldFilter={false} loop value={value} onValueChange={setValue} onKeyDown={onKeyDown} label="Search" className="rounded-none! p-0">
            <div className="border-b p-2">
              <CommandInput
                value={query}
                onValueChange={setQuery}
                placeholder="Search topics, notes, steps, questions…"
                className="h-9 text-[0.9375rem]"
                aria-describedby="search-scope"
              />
            </div>
            <CommandList ref={listRef} className="max-h-[min(60vh,30rem)] p-1.5">
              {groups.map((group) => (
                <CommandGroup key={group.id} heading={group.heading} data-group-id={group.id}>
                  {group.rows.map((row) => (
                    <CommandItem key={row.id} value={row.id} onSelect={() => activate(row)} className="items-start gap-3 px-2.5 py-2">
                      <row.icon className="mt-0.5 size-4 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate leading-5"><Marked text={row.title} tokens={q.tokens} /></div>
                        {row.snippet ? (
                          <div className="truncate text-xs leading-5 text-muted-foreground"><Marked text={row.snippet} tokens={q.tokens} /></div>
                        ) : null}
                      </div>
                      {row.chip ? (
                        <CommandShortcut className="mt-0.5 shrink-0 font-mono text-[11px] tracking-normal tabular-nums">{row.chip}</CommandShortcut>
                      ) : <CommandShortcut className="hidden" />}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}

              {loading && q.tokens.length > 0 && (
                <div className="space-y-2 p-3" aria-live="polite">
                  <p className="text-xs text-muted-foreground">Loading the search index…</p>
                  {[0, 1, 2].map((i) => <div key={i} className="h-9 rounded-md bg-muted" />)}
                </div>
              )}
              {loadError && (
                <div className="p-6 text-center text-sm" role="alert">
                  <p className="font-medium">The search index could not be loaded.</p>
                  <p className="mt-1 text-muted-foreground">Build it with <code className="rounded bg-muted px-1 font-mono text-xs">npm run search</code>, then reload.</p>
                </div>
              )}
              {!loading && !loadError && q.tokens.length > 0 && rows.length === 0 && (
                <div className="px-6 py-8 text-center">
                  <p className="text-sm font-medium">Nothing for “{deferred.trim()}” in {subjects.length > 1 ? "any subject" : subject?.title ?? "this subject"}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {q.scope === "all" ? "Try a shorter word, a symbol name such as FIRST or ε, or a rule like s4." : "Remove the > ? # prefix to search everything."}
                  </p>
                  {suggestion && subject && (
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => setQuery(suggestion.title)}>
                        Search “{suggestion.title}”
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => activate({ id: "practice-closest", kind: "action", icon: ListChecks, title: suggestion.title, href: href.practice(suggestion.subject, `block-${suggestion.block}`) })}>
                        Practice block {suggestion.block}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CommandList>
            <div id="search-scope" className="flex items-center gap-4 border-t px-3 py-2 text-xs whitespace-nowrap text-muted-foreground">
              <span className="min-w-0 truncate">Searching {scopeLabel}</span>
              <span className="ml-auto hidden items-center gap-3 md:flex">
                <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> move</span>
                <span className="flex items-center gap-1"><Kbd>↵</Kbd> open</span>
                <span className="flex items-center gap-1"><Kbd>{isMac ? "⌘↵" : "Ctrl ↵"}</Kbd> new tab</span>
                <span className="flex items-center gap-1"><Kbd>Tab</Kbd> group</span>
                <span className="flex items-center gap-1" title="Type > for actions, ? for practice questions, # for past papers"><Kbd>&gt;</Kbd><Kbd>?</Kbd><Kbd>#</Kbd></span>
              </span>
            </div>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}

