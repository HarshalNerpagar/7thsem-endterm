"use client";

// Result panels for the grammar lab. Same content and wording as grammar-lab.html,
// rendered with the v2 tokens: mono tables, row rules, the four meanings only
// (amber = the step just revealed, rose = conflict, teal = accept/OK).

import { ChevronLeft, ChevronRight, ChevronsLeft, ListChecks } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AnalysisOk, Collection, GrammarEngine, Item, LALRCollection, LRTable, Production, TraceRow,
} from "@/lib/grammar-engine";
import { cn } from "@/lib/utils";

import type { TraceKind } from "./presets";

export const prodText = (p: Production) => `${p.lhs} → ${p.rhs.join(" ") || "ε"}`;
const itemText = (P: Production[], it: Item) => {
  const r = [...P[it.p]!.rhs];
  r.splice(it.d, 0, "•");
  return `${P[it.p]!.lhs} → ${r.join(" ")}`;
};
const setText = (s: Set<string>) => `{ ${[...s].join(", ")} }`;

// ------------------------------------------------------------------ primitives

export function Explain({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("max-w-[68ch] text-sm leading-6 text-muted-foreground", className)}>{children}</p>;
}

export function Verdict({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
        ok ? "border-reason-border bg-reason-bg" : "border-trap-border bg-trap-bg",
      )}
    >
      <span className={cn("shrink-0 text-xs font-semibold tracking-wide uppercase leading-5", ok ? "text-reason" : "text-trap")}>
        {ok ? "OK" : "Conflict"}
      </span>
      <span className="leading-5">{children}</span>
    </div>
  );
}

function Frame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("max-w-full overflow-x-auto rounded-lg border", className)}>
      <table className="w-max min-w-full border-collapse font-mono text-[13px] leading-5 tabular-nums">{children}</table>
    </div>
  );
}

const TH = "border-b bg-muted/60 px-3 py-1.5 text-left font-medium text-muted-foreground";
const LABEL_TH = "border-b bg-muted/60 px-3 py-1.5 text-left font-sans text-[11px] font-semibold tracking-wide text-muted-foreground uppercase";
const TD = "px-3 py-1.5 align-top";
const ROW = "border-t first:border-t-0 even:bg-muted/30";

/** r0 … rn, the numbering the tables and traces use. */
export function Productions({ result }: { result: AnalysisOk }) {
  const { g } = result;
  return (
    <Frame className="w-fit">
      <thead>
        <tr><th className={LABEL_TH}>No.</th><th className={LABEL_TH}>Production</th></tr>
      </thead>
      <tbody>
        <tr className={ROW}><td className={cn(TD, "text-muted-foreground")}>r0</td><td className={TD}>{prodText({ lhs: g.aug, rhs: [g.start] })}</td></tr>
        {g.prods.map((p, i) => (
          <tr key={i} className={ROW}><td className={cn(TD, "text-muted-foreground")}>r{i + 1}</td><td className={TD}>{prodText(p)}</td></tr>
        ))}
      </tbody>
    </Frame>
  );
}

export function Stepper({
  shown, total, stepping, unit, onFirst, onPrev, onNext, onAll,
}: {
  shown: number; total: number; stepping: boolean; unit: "states" | "moves";
  onFirst: () => void; onPrev: () => void; onNext: () => void; onAll: () => void;
}) {
  const count = stepping ? Math.min(shown, total) : total;
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Step through ${unit}`}>
      <Button variant="ghost" size="sm" onClick={onFirst}><ChevronsLeft aria-hidden />Start</Button>
      <Button variant="outline" size="sm" onClick={onPrev} disabled={!stepping || shown <= 1}><ChevronLeft aria-hidden />Back</Button>
      <Button size="sm" onClick={onNext} disabled={stepping && shown >= total}>
        Next {unit === "states" ? "state" : "move"}<ChevronRight aria-hidden />
      </Button>
      <Button variant="ghost" size="sm" onClick={onAll} disabled={!stepping}><ListChecks aria-hidden />Show all</Button>
      <span className="ml-1 text-sm text-muted-foreground tabular-nums" aria-live="polite">{count} of {total} {unit}</span>
      <span className="ml-auto hidden text-xs text-muted-foreground lg:inline">Use ← → to step</span>
    </div>
  );
}

// ------------------------------------------------------------------ FIRST & FOLLOW

export function FirstFollowPanel({ result }: { result: AnalysisOk }) {
  const { g, ff } = result;
  return (
    <div className="space-y-4">
      <Explain>
        FIRST(A): terminals that can <b className="text-foreground">begin</b> something A derives (ε if A can vanish). FOLLOW(A): terminals that can come <b className="text-foreground">right after</b> A. The start symbol always has $.
      </Explain>
      <Frame>
        <thead>
          <tr><th className={LABEL_TH}>Non-terminal</th><th className={LABEL_TH}>FIRST</th><th className={LABEL_TH}>FOLLOW</th><th className={LABEL_TH}>Nullable?</th></tr>
        </thead>
        <tbody>
          {g.nonterminals.map((A) => (
            <tr key={A} className={ROW} data-nt={A}>
              <td className={cn(TD, "font-semibold")}>{A}</td>
              <td className={TD} data-col="first">{setText(ff.first[A]!)}</td>
              <td className={TD} data-col="follow">{setText(ff.follow[A]!)}</td>
              <td className={cn(TD, "font-sans")}>{ff.first[A]!.has("ε") ? "yes" : "no"}</td>
            </tr>
          ))}
        </tbody>
      </Frame>
      <Explain>Terminals: <span className="font-mono text-foreground">{g.terminals.join(", ")}</span>. Start symbol: <span className="font-mono text-foreground">{g.start}</span>.</Explain>
    </div>
  );
}

// ------------------------------------------------------------------ LL(1)

export function LL1Panel({ result }: { result: AnalysisOk }) {
  const { g, ll } = result;
  const cols = [...g.terminals, "$"];
  return (
    <div className="space-y-4">
      {ll.conflicts.length ? (
        <Verdict ok={false}>
          <b>Not LL(1).</b> {ll.conflicts.map((c) => `M[${c.row}, ${c.col}]`).join(", ")} hold{ll.conflicts.length === 1 ? "s" : ""} two rules.
        </Verdict>
      ) : (
        <Verdict ok><b>LL(1).</b> Every cell holds at most one rule.</Verdict>
      )}
      <Explain>
        For each rule A → α: put it under every terminal in FIRST(α). If α can vanish (ε ∈ FIRST(α)), also put it under every terminal in FOLLOW(A).
      </Explain>
      <Frame>
        <thead>
          <tr>
            <th className={TH}>M</th>
            {cols.map((c) => <th key={c} className={TH}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {g.nonterminals.map((A) => (
            <tr key={A} className={ROW}>
              <th className={cn(TD, "text-left font-semibold")}>{A}</th>
              {cols.map((c) => {
                const v = ll.table[A]?.[c];
                const clash = Boolean(v && v.length > 1);
                return (
                  <td key={c} className={cn(TD, "whitespace-nowrap", clash && "bg-trap-mark font-semibold text-trap")} data-cell={`${A},${c}`}>
                    {v?.map((i) => <div key={i}>{prodText(g.prods[i]!)}</div>)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </Frame>
    </div>
  );
}

// ------------------------------------------------------------------ item sets

function groupLa(items: Item[]): { it: Item; la: string | null }[] {
  const map = new Map<string, { it: Item; las: string[] }>();
  for (const it of items) {
    const k = `${it.p}.${it.d}`;
    if (!map.has(k)) map.set(k, { it, las: [] });
    map.get(k)!.las.push(it.la ?? "");
  }
  return [...map.values()].map(({ it, las }) => ({ it, la: las.join(" / ") }));
}

export function ItemsPanel({
  result, kind, shown, stepping, stepper,
}: { result: AnalysisOk; kind: "lr0" | "lr1"; shown: number; stepping: boolean; stepper: ReactNode }) {
  const coll = kind === "lr0" ? result.lr0 : result.lr1;
  return (
    <div className="space-y-4">
      <Explain>
        {kind === "lr0"
          ? "An item is a rule with a dot •: everything left of the dot is already on the stack. CLOSURE: if the dot is before a non-terminal B, add every B → • γ. GOTO(I, X): move the dot over X in the items of I, then take the closure."
          : "An LR(1) item carries a lookahead: the terminal allowed after the rule finishes. For [A → α • B β, a], add [B → • γ, b] for every b in FIRST(β a)."}
      </Explain>
      <Productions result={result} />
      {stepper}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3" data-testid="states">
        {coll.states.map((st, i) => {
          if (i >= shown) return null;
          const items = kind === "lr1" ? groupLa(st.items) : st.items.map((it) => ({ it, la: null }));
          const isNew = stepping && i === shown - 1;
          return (
            <div
              key={i}
              data-state={i}
              className={cn(
                "rounded-lg border bg-card p-3 font-mono text-[13px] leading-6 transition-colors duration-200",
                isNew && "border-focus-border bg-focus-bg",
              )}
            >
              <div className="mb-1 flex items-baseline justify-between gap-2 font-sans">
                <span className="text-sm font-semibold">I{i}</span>
                <span className="text-xs text-muted-foreground">{st.from ? `GOTO(I${st.from.state}, ${st.from.symbol})` : "start: closure of r0"}</span>
              </div>
              {items.map(({ it, la }, k) => {
                const kernel = k < (st.kernelSize || 1);
                const done = it.d === coll.P[it.p]!.rhs.length;
                return (
                  <div key={k} className={cn(kernel ? "font-semibold" : "text-muted-foreground", done && "text-reason")}>
                    {itemText(coll.P, it)}{la ? <span className="text-muted-foreground">, {la}</span> : null}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <Explain className="text-xs">
        <b className="text-foreground">Bold</b> = kernel items (moved from the previous state). Grey = added by closure. <span className="text-reason">Teal</span> = dot at the end → reduce.
      </Explain>
    </div>
  );
}

// ------------------------------------------------------------------ LR tables

function ActionCell({ v, label }: { v: string[] | undefined; label: (i: number) => string | number }) {
  if (!v) return <td className={TD} />;
  const clash = v.length > 1;
  const text = v.map((x) => (x[0] === "s" ? `s${label(Number(x.slice(1)))}` : x)).join(" / ");
  return (
    <td className={cn(TD, "text-center whitespace-nowrap", clash && "bg-trap-mark font-semibold text-trap", !clash && v[0] === "acc" && "font-semibold text-reason")}>
      {text}
    </td>
  );
}

export function LRTablePanel({ result, kind }: { result: AnalysisOk; kind: "slr" | "clr" | "lalr" }) {
  const { g } = result;
  const coll: Collection | LALRCollection = kind === "slr" ? result.lr0 : kind === "clr" ? result.lr1 : result.lalrC;
  const table: LRTable = result[kind];
  const name = { slr: "SLR(1)", clr: "CLR(1)", lalr: "LALR(1)" }[kind];
  const label = (i: number): string | number => (kind === "lalr" ? (result.lalrC.states[i]?.name ?? i) : i);
  const terms = [...g.terminals, "$"];
  const nts = g.nonterminals;
  const how = {
    slr: <>Reduce A → α• goes under every terminal in <b className="text-foreground">FOLLOW(A)</b>.</>,
    clr: <>Reduce A → α•, a goes <b className="text-foreground">only under its lookahead a</b>. That is why CLR has fewer conflicts than SLR.</>,
    lalr: <>LALR merges CLR states that have the same items ignoring lookaheads (same core), and unions their lookaheads. Merging can create reduce-reduce conflicts but never new shift-reduce ones.</>,
  }[kind];
  return (
    <div className="space-y-4">
      {table.conflicts.length ? (
        <Verdict ok={false}>
          <b>Not {name}.</b> {table.conflicts.map((c) => `${c.kind} conflict at state ${label(c.state)} on ${c.symbol}`).join("; ")}.
        </Verdict>
      ) : (
        <Verdict ok><b>{name}.</b> No conflicts.</Verdict>
      )}
      <Explain>
        Shift sN: GOTO on a terminal leads to state N. {how} acc: S′ → S• on $. GOTO columns: the state reached on a non-terminal.
        {kind === "lalr" && <> States are named by the CLR states they merge (e.g. 36 = I3 ∪ I6). {result.lalrC.merged ? "" : "Here no states merge, so LALR = CLR."}</>}
      </Explain>
      <div className="flex flex-wrap items-start gap-4">
        <Productions result={result} />
        <Frame>
          <thead>
            <tr>
              <th rowSpan={2} className={cn(LABEL_TH, "align-bottom")}>State</th>
              <th colSpan={terms.length} className={cn(LABEL_TH, "text-center")}>Action</th>
              <th colSpan={nts.length} className={cn(LABEL_TH, "border-l-2 text-center")}>Goto</th>
            </tr>
            <tr>
              {terms.map((t) => <th key={t} className={cn(TH, "text-center")}>{t}</th>)}
              {nts.map((n, i) => <th key={n} className={cn(TH, "text-center", i === 0 && "border-l-2")}>{n}</th>)}
            </tr>
          </thead>
          <tbody>
            {coll.states.map((_, s) => (
              <tr key={s} className={ROW} data-row={label(s)}>
                <th className={cn(TD, "text-left font-semibold")}>{label(s)}</th>
                {terms.map((t) => <ActionCell key={t} v={table.action[s]?.[t]} label={label} />)}
                {nts.map((n, i) => {
                  const to = table.goto[s]?.[n];
                  return <td key={n} className={cn(TD, "text-center", i === 0 && "border-l-2")}>{to !== undefined ? label(to) : ""}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </Frame>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ traces

export function traceRows(engine: GrammarEngine, result: AnalysisOk, kind: TraceKind, input: string): TraceRow[] {
  if (kind === "ll1") return engine.ll1Trace(result.g, result.ll, input);
  const coll = kind === "slr" ? result.lr0 : kind === "clr" ? result.lr1 : result.lalrC;
  return engine.lrTrace(result.g, coll, result[kind], input);
}

const TRACE_KINDS: [TraceKind, string][] = [["ll1", "LL(1)"], ["slr", "SLR(1)"], ["clr", "CLR(1)"], ["lalr", "LALR(1)"]];

export function TracePanel({
  rows, kind, onKind, shown, stepping, stepper,
}: { rows: TraceRow[]; kind: TraceKind; onKind: (k: TraceKind) => void; shown: number; stepping: boolean; stepper: ReactNode }) {
  return (
    <div className="space-y-4">
      <Tabs value={kind} onValueChange={(v) => onKind(v as TraceKind)}>
        <TabsList aria-label="Parser">
          {TRACE_KINDS.map(([k, l]) => <TabsTrigger key={k} value={k} className="px-3">{l}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      <Explain>
        {kind === "ll1"
          ? <>Stack top is on the <b className="text-foreground">right</b>. Top is a terminal → match it. Top is a non-terminal → look up M[top, next input] and replace it by the rule, pushed in reverse.</>
          : "Stack holds states with the grammar symbols between them, top on the right. Look up ACTION[top state, next input]: shift pushes the symbol and the state; reduce pops 2 × |right side| entries, then pushes the left side and GOTO."}
      </Explain>
      {stepper}
      <Frame>
        <thead>
          <tr>
            <th className={LABEL_TH}>Step</th><th className={LABEL_TH}>Stack</th>
            <th className={cn(LABEL_TH, "text-right")}>Input</th><th className={LABEL_TH}>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            if (i >= shown) return null;
            const now = stepping && i === shown - 1;
            return (
              <tr key={i} className={cn(ROW, now && "bg-focus-mark!")} data-kind={r.kind}>
                <td className={cn(TD, "text-muted-foreground")}>{i + 1}</td>
                <td className={cn(TD, "whitespace-pre")}>{r.stack}</td>
                <td className={cn(TD, "text-right whitespace-pre")}>{r.input}</td>
                <td className={cn(TD, "font-sans")}>
                  {r.kind === "acc" ? <span className="rounded-sm border border-reason-border bg-reason-bg px-1.5 py-0.5 text-xs font-semibold text-reason">accept</span>
                    : r.kind === "error" ? <span className="rounded-sm border border-trap-border bg-trap-bg px-1.5 py-0.5 text-xs font-semibold text-trap">{r.action}</span>
                      : <span className="font-mono">{r.action}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Frame>
    </div>
  );
}
