"use client";

// "Try it" widgets (spec §3 scene 6, §7 Widget). Ungraded; they run on the learner's
// own input. Rendered inside the dark stage. shadcn inputs and buttons only.

import { Plus, RotateCcw, StepForward, FastForward, X } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AnalysisOk, GrammarEngine, TraceRow } from "@/lib/grammar-engine";
import { alphabet, transition } from "@/lib/walk/fa";
import { lex, tokenText } from "@/lib/walk/lexer";
import { machineLayout } from "@/lib/walk/model";
import { compileRegex, RegexError, testInput } from "@/lib/walk/regex";
import { PARSER_LABEL, stackTop, tokenizeInput } from "@/lib/walk/trace";
import type { Machine, Parser, Widget, WalkData } from "@/lib/walk/types";
import { cn } from "@/lib/utils";

import { FirstFollowPanel, LL1Panel, traceRows } from "@/components/lab/panels";

import { AutomatonView } from "./stage-automaton";
import { ScaledBox } from "./stage-view";

const LABEL = "text-[13px] font-semibold tracking-[.06em] text-muted-foreground uppercase";
const BIG_INPUT = "h-14 font-mono text-[24px]! font-medium md:text-[24px]";

function Shell({ title, children, onReset }: { title: string; children: React.ReactNode; onReset?: () => void }) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-5 overflow-y-auto p-6 text-[18px]" data-widget={title}>
      <div className="flex items-center justify-between gap-3">
        <p className={LABEL}>Try it · {title}</p>
        {onReset && (
          <Button variant="ghost" size="sm" onClick={onReset} className="text-muted-foreground" data-testid="widget-reset">
            <RotateCcw aria-hidden="true" />Reset
          </Button>
        )}
      </div>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- tokenizer

export function TokenizerWidget({ start }: { start: string }) {
  const [text, setText] = useState(start);
  const result = useMemo(() => lex(text), [text]);
  const tokens = result.lexemes.filter((l) => l.kind !== "ws");
  return (
    <Shell title="Tokenizer" onReset={() => setText(start)}>
      <label className="space-y-2">
        <span className={LABEL}>Your line</span>
        <Input value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoCapitalize="off" autoComplete="off"
          className={BIG_INPUT} data-testid="tokenizer-input" aria-describedby="tokenizer-summary" />
      </label>
      <p id="tokenizer-summary" className="text-muted-foreground" role="status" data-testid="tokenizer-summary">
        {tokens.length - result.errors.length} token{tokens.length - result.errors.length === 1 ? "" : "s"}
        {result.errors.length > 0 && <> · <span className="font-semibold text-trap">{result.errors.length} lexical error{result.errors.length === 1 ? "" : "s"}</span></>}
        {" · "}spaces are read, then dropped
      </p>
      <ol className="flex flex-wrap items-start gap-x-2 gap-y-4" aria-label="Lexemes and tokens" data-testid="tokenizer-out">
        {result.lexemes.map((l) => (
          l.kind === "ws" ? (
            <li key={l.start} aria-hidden="true" className="self-start pt-3 font-mono text-[24px] text-muted-foreground/50">{"·".repeat(Math.min(l.text.length, 4))}</li>
          ) : (
            <li key={l.start} className="flex flex-col items-center gap-1.5" data-kind={l.kind}>
              <span className={cn(
                "rounded-lg border px-3 py-1.5 font-mono text-[26px] font-semibold whitespace-pre",
                l.kind === "error" ? "border-trap-border bg-trap-mark text-trap" : "border-border bg-muted text-foreground",
              )}>{l.text}</span>
              <span className={cn("font-mono text-[18px] whitespace-nowrap", l.kind === "error" ? "font-semibold text-trap" : "text-reason")}>
                {l.kind === "error" ? "lexical error" : tokenText(l)}
              </span>
            </li>
          )
        ))}
      </ol>
      {result.errors.length > 0 && (
        <p className="rounded-lg border border-l-[3px] border-trap-border border-l-trap-border bg-trap-bg px-4 py-3 leading-relaxed" data-testid="tokenizer-error">
          <span className="font-semibold text-trap">Lexical error.</span>{" "}
          {result.errors.map((e) => `“${e.text}” at position ${e.start + 1}`).join(", ")} fits no pattern, so the lexer cannot make a token from it.
        </p>
      )}
      {result.symbols.length > 0 && (
        <div className="space-y-2">
          <p className={LABEL}>Symbol table</p>
          <table className="font-mono text-[18px]" data-testid="tokenizer-symbols">
            <tbody>
              {result.symbols.map((s, i) => (
                <tr key={s} className="border-b border-border last:border-0">
                  <td className="py-1 pr-6 text-muted-foreground tabular-nums">{i + 1}</td>
                  <td className="py-1 font-semibold">{s}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}

// ---------------------------------------------------------------- regex

export function RegexWidget({ pattern: initialPattern, tests: initialTests }: { pattern: string; tests: string[] }) {
  const [pattern, setPattern] = useState(initialPattern);
  const [tests, setTests] = useState(initialTests);
  const [draft, setDraft] = useState("");
  const compiled = useMemo(() => {
    try { return { re: compileRegex(pattern), error: null }; }
    catch (error) { return { re: null, error: error instanceof RegexError ? error : new RegexError(String(error), 0) }; }
  }, [pattern]);
  const add = () => {
    const value = draft.trim() === "" ? "ε" : draft;
    if (!tests.includes(value)) setTests([...tests, value]);
    setDraft("");
  };
  return (
    <Shell title="Regex" onReset={() => { setPattern(initialPattern); setTests(initialTests); }}>
      <label className="space-y-2">
        <span className={LABEL}>Pattern (whole string must match)</span>
        <Input value={pattern} onChange={(e) => setPattern(e.target.value)} spellCheck={false} autoCapitalize="off" autoComplete="off"
          className={cn(BIG_INPUT, compiled.error && "border-trap-border")} aria-invalid={Boolean(compiled.error)} data-testid="regex-input" />
      </label>
      {compiled.error ? (
        <p className="font-medium text-trap" role="status" data-testid="regex-error">
          {compiled.error.message} (at character {compiled.error.at + 1}).
        </p>
      ) : (
        <p className="text-muted-foreground" role="status">
          Syntax: <code className="font-mono text-foreground">| * + ? ( )</code>, classes like <code className="font-mono text-foreground">[0-9]</code>, <code className="font-mono text-foreground">ε</code>, and <code className="font-mono text-foreground">\.</code> for a literal dot.
        </p>
      )}
      <ul className="divide-y divide-border rounded-lg border border-border" data-testid="regex-tests">
        {tests.map((t) => {
          const ok = compiled.re ? compiled.re.test(testInput(t)) : null;
          return (
            <li key={t} className="flex items-center gap-3 px-4 py-2" data-match={ok === null ? undefined : String(ok)}>
              <span className="min-w-0 flex-1 font-mono text-[24px] font-semibold">{t === "" ? "ε" : t}</span>
              <span className={cn(
                "rounded-full border px-3 py-0.5 text-[15px] font-semibold",
                ok === true && "border-reason-border bg-reason-mark text-reason",
                ok === false && "border-border text-muted-foreground",
                ok === null && "border-transparent text-muted-foreground",
              )}>{ok === null ? "—" : ok ? "match" : "no match"}</span>
              <Button variant="ghost" size="icon-sm" aria-label={`Remove ${t}`} onClick={() => setTests(tests.filter((x) => x !== t))} className="text-muted-foreground">
                <X aria-hidden="true" />
              </Button>
            </li>
          );
        })}
      </ul>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a test string (empty = ε)" spellCheck={false} autoCapitalize="off" autoComplete="off"
          className="h-11 font-mono text-[20px]! md:text-[20px]" data-testid="regex-add-input" />
        <Button type="submit" variant="outline" className="h-11" data-testid="regex-add"><Plus aria-hidden="true" />Add</Button>
      </form>
    </Shell>
  );
}

// ---------------------------------------------------------------- dfa

interface DfaRun { read: number; state: string | null; lit: string | null; stuck: number | null; pointer: number | null }

export function DfaWidget({ machine, start }: { machine: Machine; start: string }) {
  const reduced = useReducedMotion();
  const [input, setInput] = useState(start);
  const symbols = useMemo(() => [...input], [input]);
  const fresh = (): DfaRun => ({ read: 0, state: machine.start, lit: null, stuck: null, pointer: null });
  const [run, setRun] = useState<DfaRun>(fresh);
  const [busy, setBusy] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => { for (const t of timers.current) window.clearTimeout(t); }, []);
  const layout = useMemo(() => machineLayout(machine), [machine]);

  const finished = run.stuck !== null || run.read >= symbols.length;
  const verdict = !finished ? null : run.stuck !== null || run.state === null ? "reject" : machine.accept.includes(run.state) ? "accept" : "reject";

  /** Stop any step in flight and start again from the start state (optionally on a new string). */
  function reset(next = input, typed = false) {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
    setBusy(false);
    setRun(fresh());
    if (typed || next !== input) setInput(next);
  }

  /** One symbol: the arrow lights, then the state moves and the count steps, then calm. */
  function step(from: DfaRun, then?: (r: DfaRun) => void) {
    if (from.stuck !== null || from.read >= symbols.length || from.state === null) return;
    const sym = symbols[from.read]!;
    const next = transition(machine, from.state, sym);
    const beat = reduced ? 140 : 450;
    setBusy(true);
    if (next === null) {
      const r = { ...from, stuck: from.read };
      setRun(r);
      setBusy(false);
      then?.(r);
      return;
    }
    const lit = `${from.state}->${next}`;
    setRun({ ...from, lit, pointer: from.read });
    timers.current.push(window.setTimeout(() => {
      const moved: DfaRun = { read: from.read + 1, state: next, lit, stuck: null, pointer: from.read };
      setRun(moved);
      timers.current.push(window.setTimeout(() => {
        const calm = { ...moved, lit: null, pointer: null };
        setRun(calm);
        setBusy(false);
        then?.(calm);
      }, reduced ? 140 : 200));
    }, beat));
  }

  function runAll(from: DfaRun) {
    step(from, (r) => { if (r.stuck === null && r.read < symbols.length) runAll(r); });
  }

  const unknown = symbols.filter((s) => !alphabet(machine).includes(s));

  return (
    <Shell title="Step the machine" onReset={() => reset(start)}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[12rem] flex-1 space-y-2">
          <span className={LABEL}>Your string</span>
          <Input value={input} onChange={(e) => reset(e.target.value.replace(/\s/g, ""), true)} spellCheck={false} autoCapitalize="off" autoComplete="off"
            className={BIG_INPUT} data-testid="dfa-input" />
        </label>
        <Button variant="outline" className="h-14 px-4 text-[17px]" onClick={() => step(run)} disabled={busy || finished} data-testid="dfa-step">
          <StepForward aria-hidden="true" />Step
        </Button>
        <Button variant="outline" className="h-14 px-4 text-[17px]" onClick={() => runAll(run)} disabled={busy || finished} data-testid="dfa-run">
          <FastForward aria-hidden="true" />Run to end
        </Button>
        <Button variant="ghost" className="h-14 px-3 text-[17px] text-muted-foreground" onClick={() => reset()} disabled={run.read === 0 && run.stuck === null} data-testid="dfa-restart">
          <RotateCcw aria-hidden="true" />Restart
        </Button>
      </div>
      <div className="flex min-h-[260px] flex-1 flex-col" data-testid="dfa-diagram">
        <ScaledBox>
          <AutomatonView
            machine={machine}
            layout={layout}
            current={run.state}
            lit={run.lit}
            instant={false}
            verdict={verdict}
            tape={{ symbols, read: run.read, pointer: run.pointer, stuck: run.stuck }}
          />
        </ScaledBox>
      </div>
      <p role="status" data-testid="dfa-verdict" data-verdict={verdict ?? undefined}
        className={cn("min-h-[3.2em] rounded-lg border border-l-[3px] px-4 py-2.5 leading-relaxed",
          verdict === "accept" ? "border-reason-border border-l-reason-border bg-reason-bg"
          : verdict === "reject" ? "border-trap-border border-l-trap-border bg-trap-bg" : "border-border border-l-border")}>
        {verdict === null && (
          symbols.length === 0
            ? <>The empty string: no symbols to read. Press Step to decide.</>
            : <>In <b className="font-mono">{run.state}</b>, read {run.read} of {symbols.length}. Next symbol: <b className="font-mono">{symbols[run.read]}</b>. The verdict comes only after the last symbol.</>
        )}
        {verdict === "accept" && <><b className="text-reason">Accept.</b> All {symbols.length} symbols read and the machine stopped in <b className="font-mono">{run.state}</b>, a double ring.</>}
        {verdict === "reject" && run.stuck !== null && (
          <><b className="text-trap">Reject.</b> From <b className="font-mono">{run.state}</b> there is no arrow for <b className="font-mono">{symbols[run.stuck]}</b>, so the machine is stuck.</>
        )}
        {verdict === "reject" && run.stuck === null && (
          <><b className="text-trap">Reject.</b> All symbols read, but <b className="font-mono">{run.state}</b> is not a double ring.</>
        )}
      </p>
      {unknown.length > 0 && verdict === null && (
        <p className="text-muted-foreground">This machine reads only {alphabet(machine).map((s) => `“${s}”`).join(", ")}.</p>
      )}
    </Shell>
  );
}

// ---------------------------------------------------------------- grammar

function useEngine(): { engine: GrammarEngine | null; failed: boolean } {
  const [engine, setEngine] = useState<GrammarEngine | null>(() => (typeof window !== "undefined" ? window.GrammarEngine ?? null : null));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (engine) return;
    let cancelled = false;
    // @ts-expect-error -- plain IIFE script with no types; it assigns window.GrammarEngine (typed in lib/grammar-engine.d.ts)
    import("@content/assets/grammar-engine.js")
      .then(() => { if (!cancelled) { if (window.GrammarEngine) setEngine(window.GrammarEngine); else setFailed(true); } })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [engine]);
  return { engine, failed };
}

export function GrammarWidget({ grammar: initial, tab }: { grammar: string; tab: string }) {
  const { engine, failed } = useEngine();
  const [text, setText] = useState(initial);
  const result = useMemo(() => (engine ? engine.analyse(text) : null), [engine, text]);
  const ok = result && !result.errors.length ? (result as AnalysisOk) : null;
  return (
    <Shell title={tab === "ll1" ? "LL(1) table" : "FIRST and FOLLOW"} onReset={() => setText(initial)}>
      <label className="space-y-2">
        <span className={LABEL}>Grammar (one rule per line, | for choices, ε for empty)</span>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} rows={Math.min(8, text.split("\n").length + 1)}
          className="font-mono text-[20px]! leading-relaxed md:text-[20px]" data-testid="grammar-input" />
      </label>
      {failed && <p className="text-trap">The grammar engine did not load.</p>}
      {!engine && !failed && <p className="text-muted-foreground" role="status">Loading the grammar engine…</p>}
      {result && result.errors.length > 0 && (
        <ul className="space-y-1 text-trap" data-testid="grammar-errors">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>
      )}
      {ok && <div className="text-[17px] [&_table]:text-[18px]" data-testid="grammar-out">{tab === "ll1" ? <LL1Panel result={ok} /> : <FirstFollowPanel result={ok} />}</div>}
    </Shell>
  );
}

// ---------------------------------------------------------------- grammar: trace

const prod = (lhs: string, rhs: string[]) => `${lhs} → ${rhs.join(" ") || "ε"}`;

/**
 * Step a parse of the learner's own input, row by row: Stack | Input | Action, with the
 * stack top on the RIGHT (the instructor's notation). LL(1) uses ll1Trace, SLR/CLR/LALR
 * use lrTrace from assets/grammar-engine.js.
 */
export function GrammarTraceWidget({ grammar, parser, start }: { grammar: string; parser: Parser; start: string }) {
  const { engine, failed } = useEngine();
  const reduced = useReducedMotion();
  const [input, setInput] = useState(start);
  const [shown, setShown] = useState(1);
  const [running, setRunning] = useState(false);
  const timers = useRef<number[]>([]);
  const stop = () => { for (const t of timers.current) window.clearTimeout(t); timers.current = []; setRunning(false); };
  useEffect(() => () => { for (const t of timers.current) window.clearTimeout(t); }, []);

  const result = useMemo(() => (engine ? engine.analyse(grammar) : null), [engine, grammar]);
  const ok = result && !result.errors.length ? (result as AnalysisOk) : null;
  const tokens = useMemo(() => (ok ? tokenizeInput(input, ok.g.terminals) : []), [ok, input]);
  const rows: TraceRow[] = useMemo(() => (engine && ok ? traceRows(engine, ok, parser, tokens.join(" ")) : []), [engine, ok, parser, tokens]);
  const visible = Math.min(shown, rows.length);
  const done = visible >= rows.length;
  const last = rows[visible - 1];
  const verdict = done && last ? (last.kind === "acc" ? "accept" : last.kind === "error" ? "error" : null) : null;
  const tableEnd = useRef<HTMLTableRowElement>(null);
  useEffect(() => { tableEnd.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" }); }, [visible, reduced]);

  const restart = (next?: string) => { stop(); setShown(1); if (next !== undefined) setInput(next); };
  const runAll = () => {
    stop();
    if (reduced) { setShown(rows.length); return; }
    setRunning(true);
    for (let i = visible + 1; i <= rows.length; i++) {
      timers.current.push(window.setTimeout(() => { setShown(i); if (i === rows.length) setRunning(false); }, (i - visible) * 320));
    }
  };

  const lr = parser !== "ll1";
  return (
    <Shell title={`${PARSER_LABEL[parser]} trace`} onReset={() => restart(start)}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[12rem] flex-1 space-y-2">
          <span className={LABEL}>Your input (spaces between tokens, or none)</span>
          <Input value={input} onChange={(e) => restart(e.target.value)} spellCheck={false} autoCapitalize="off" autoComplete="off"
            className={BIG_INPUT} data-testid="trace-input" />
        </label>
        <Button variant="outline" className="h-14 px-4 text-[17px]" onClick={() => setShown(visible + 1)} disabled={running || done || !rows.length} data-testid="trace-step">
          <StepForward aria-hidden="true" />Step
        </Button>
        <Button variant="outline" className="h-14 px-4 text-[17px]" onClick={runAll} disabled={running || done || !rows.length} data-testid="trace-run">
          <FastForward aria-hidden="true" />Run to end
        </Button>
        <Button variant="ghost" className="h-14 px-3 text-[17px] text-muted-foreground" onClick={() => restart()} disabled={visible <= 1 && !running} data-testid="trace-restart">
          <RotateCcw aria-hidden="true" />Restart
        </Button>
      </div>
      {failed && <p className="text-trap">The grammar engine did not load.</p>}
      {!engine && !failed && <p className="text-muted-foreground" role="status">Loading the grammar engine…</p>}
      {result && result.errors.length > 0 && <ul className="space-y-1 text-trap">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      {ok && (
        <>
          <p className="text-muted-foreground">
            Tokens: <span className="font-mono text-foreground" data-testid="trace-tokens">{[...tokens, "$"].join(" ")}</span>
            {" · "}stack top on the <b className="text-foreground">right</b>
          </p>
          {lr && (
            <ol className="flex flex-wrap gap-x-6 gap-y-1 font-mono text-[18px]" aria-label="Numbered rules" data-testid="trace-rules">
              {ok.g.prods.map((p, i) => <li key={i} className="whitespace-nowrap"><span className="text-muted-foreground">r{i + 1}</span> {prod(p.lhs, p.rhs)}</li>)}
            </ol>
          )}
          <div className="min-h-0 overflow-y-auto rounded-lg border border-border">
            <table className="w-full font-mono text-[20px]" data-testid="trace-table" data-parser={parser}>
              <thead className="sticky top-0 bg-card">
                <tr className="text-left">
                  <th className={cn(LABEL, "px-3 py-2")}>#</th>
                  <th className={cn(LABEL, "px-3 py-2")}>Stack</th>
                  <th className={cn(LABEL, "px-3 py-2 text-right")}>Input</th>
                  <th className={cn(LABEL, "px-3 py-2")}>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, visible).map((r, i) => {
                  const now = i === visible - 1;
                  const top = stackTop(r.stack);
                  const below = r.stack.slice(0, r.stack.length - top.length);
                  return (
                    <tr key={i} ref={now ? tableEnd : undefined} data-kind={r.kind} data-now={now || undefined}
                      className={cn("border-t border-border transition-colors duration-200", now && "bg-focus-mark")}>
                      <td className="px-3 py-1.5 text-muted-foreground tabular-nums">{i + 1}</td>
                      <td className="px-3 py-1.5 whitespace-pre" data-testid="trace-stack">
                        {below}<span className={cn("rounded-[4px] px-1", now && "bg-focus-mark text-focus shadow-[inset_0_-2px_0_var(--focus-border)]")}>{top}</span>
                      </td>
                      <td className="px-3 py-1.5 text-right whitespace-pre">{r.input}</td>
                      <td className="px-3 py-1.5 font-sans">
                        {r.kind === "acc" ? <span className="font-semibold text-reason">accept</span>
                          : r.kind === "error" ? <span className="font-semibold text-trap">{r.action}</span>
                            : <span className="font-mono">{r.action}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p role="status" data-testid="trace-verdict" data-verdict={verdict ?? undefined}
            className={cn("rounded-lg border border-l-[3px] px-4 py-2.5 leading-relaxed",
              verdict === "accept" ? "border-reason-border border-l-reason-border bg-reason-bg"
              : verdict === "error" ? "border-trap-border border-l-trap-border bg-trap-bg" : "border-border border-l-border")}>
            {verdict === null && <>Row {visible} of {rows.length}. Press Step for the next row.</>}
            {verdict === "accept" && <><b className="text-reason">Accept.</b> The input is in the language: {rows.length} rows.</>}
            {verdict === "error" && <><b className="text-trap">Error.</b> {last?.action.replace(/^error:\s*/, "")}.</>}
          </p>
        </>
      )}
    </Shell>
  );
}

// ---------------------------------------------------------------- dispatch

export function WidgetView({ widget, data }: { widget: Widget; data: WalkData | undefined }) {
  switch (widget.kind) {
    case "tokenizer": return <TokenizerWidget start={widget.start} />;
    case "regex": return <RegexWidget pattern={widget.pattern} tests={widget.tests} />;
    case "dfa": {
      const m = data?.machines?.[widget.ref];
      return m ? <DfaWidget machine={m} start={widget.start} /> : null;
    }
    case "grammar": {
      const g = data?.grammars?.[widget.ref];
      if (!g) return null;
      if (widget.tab === "trace") return <GrammarTraceWidget grammar={g} parser={widget.parser ?? "ll1"} start={widget.input ?? ""} />;
      return <GrammarWidget grammar={g} tab={widget.tab} />;
    }
  }
}
