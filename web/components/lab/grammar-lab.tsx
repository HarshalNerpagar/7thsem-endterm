"use client";

// Grammar lab: React port of grammar-lab.html around the unchanged engine
// (assets/grammar-engine.js, loaded on the client; it sets window.GrammarEngine).
// Client-only (see lab-loader.tsx), so state can start from localStorage and the URL.

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { AnalysisOk, GrammarEngine } from "@/lib/grammar-engine";
import { GRAMMAR_LAB_KEY, type GrammarLabState } from "@/lib/progress/keys";
import { read, store } from "@/lib/progress/storage";

import {
  FirstFollowPanel, ItemsPanel, LL1Panel, LRTablePanel, Stepper, TracePanel, traceRows,
} from "./panels";
import { PRESETS, TABS, isTab, type LabTab, type Preset, type TraceKind } from "./presets";

type StepKey = "lr0" | "lr1" | "trace";
/** null = show everything (the default), N = first N revealed. */
type Steps = Record<StepKey, number | null>;
const ALL: Steps = { lr0: null, lr1: null, trace: null };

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

function initialState(): GrammarLabState {
  const saved = read<Partial<GrammarLabState>>(GRAMMAR_LAB_KEY);
  return {
    g: typeof saved?.g === "string" ? saved.g : PRESETS[0]!.g,
    input: typeof saved?.input === "string" ? saved.input : PRESETS[0]!.input,
  };
}

export function GrammarLab() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tabParam = params.get("tab");
  const tab: LabTab = isTab(tabParam) ? tabParam : "ff";
  const { engine, failed } = useEngine();

  const [{ g: grammar, input }, setText] = useState<GrammarLabState>(initialState);
  // Analysis runs 250 ms after typing stops, like the old lab.
  const [settled, setSettled] = useState<GrammarLabState>(() => ({ g: grammar, input }));
  useEffect(() => {
    if (settled.g === grammar && settled.input === input) return;
    const t = window.setTimeout(() => {
      setSettled({ g: grammar, input });
      store(GRAMMAR_LAB_KEY, { g: grammar, input });
    }, 250);
    return () => window.clearTimeout(t);
  }, [grammar, input, settled]);

  const result = useMemo(() => (engine ? engine.analyse(settled.g) : null), [engine, settled.g]);
  const ok: AnalysisOk | null = result && result.errors.length === 0 ? (result as AnalysisOk) : null;

  const [traceKind, setTraceKind] = useState<TraceKind>("slr");
  const rows = useMemo(() => (engine && ok ? traceRows(engine, ok, traceKind, settled.input) : []), [engine, ok, traceKind, settled.input]);

  // Step positions reset whenever the analysed grammar, input or trace parser changes.
  const stepKey = `${settled.g}\u0000${settled.input}\u0000${traceKind}`;
  const [stepState, setStepState] = useState<{ key: string; steps: Steps }>({ key: stepKey, steps: ALL });
  const steps = stepState.key === stepKey ? stepState.steps : ALL;
  const setStep = useCallback((k: StepKey, n: number | null) => {
    setStepState((cur) => ({ key: stepKey, steps: { ...(cur.key === stepKey ? cur.steps : ALL), [k]: n } }));
  }, [stepKey]);

  const totals = useMemo<Record<StepKey, number>>(
    () => ({ lr0: ok?.lr0.states.length ?? 0, lr1: ok?.lr1.states.length ?? 0, trace: rows.length }),
    [ok, rows.length],
  );

  const go = useCallback((k: StepKey, dir: "first" | "prev" | "next" | "all") => {
    const total = totals[k];
    const cur = steps[k];
    if (dir === "all") return setStep(k, null);
    if (dir === "first") return setStep(k, Math.min(1, total));
    if (dir === "prev") return setStep(k, Math.max(1, Math.min(cur ?? total, total) - 1));
    return setStep(k, cur === null ? 1 : Math.min(cur + 1, total));
  }, [steps, setStep, totals]);

  const setTab = useCallback((next: string) => {
    const q = new URLSearchParams(params.toString());
    q.set("tab", next);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  }, [params, pathname, router]);

  const applyPreset = (p: Preset) => {
    setText({ g: p.g, input: p.input });
    if (p.tab) setTab(p.tab);
  };

  // ← / → step through states or moves on the stepping tabs.
  useEffect(() => {
    const k: StepKey | null = tab === "lr0" || tab === "lr1" || tab === "trace" ? tab : null;
    if (!k) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || target?.closest("input, textarea, select, [contenteditable='true'], [role='tab']")) return;
      if (e.key === "ArrowRight") { e.preventDefault(); go(k, "next"); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(k, "prev"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, go]);

  const stepper = (k: StepKey) => (
    <Stepper
      shown={steps[k] ?? totals[k]}
      total={totals[k]}
      stepping={steps[k] !== null}
      unit={k === "trace" ? "moves" : "states"}
      onFirst={() => go(k, "first")}
      onPrev={() => go(k, "prev")}
      onNext={() => go(k, "next")}
      onAll={() => go(k, "all")}
    />
  );

  const activePreset = PRESETS.find((p) => p.g === grammar);

  return (
    <div className="mx-auto max-w-[100rem] space-y-6">
      <header className="space-y-1.5">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Lab</p>
        <h1 className="text-2xl font-semibold tracking-tight">Grammar lab</h1>
        <p className="max-w-[68ch] text-sm leading-6 text-muted-foreground">
          Solve the question on paper first. Then type the same grammar here to check every set, state and table cell. Step through the states and the parse one move at a time to see <em>why</em> each entry is there.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <section aria-label="Grammar input" className="space-y-4 rounded-xl border bg-muted/30 p-4 lg:sticky lg:top-16">
          <div className="space-y-2">
            <Label htmlFor="lab-grammar" className="text-sm font-medium">Grammar</Label>
            <p id="lab-grammar-help" className="text-xs leading-5 text-muted-foreground">
              One rule per line, symbols separated by spaces, <code className="rounded-sm bg-muted px-1">|</code> for choices, <code className="rounded-sm bg-muted px-1">ε</code> for empty.
            </p>
            <Textarea
              id="lab-grammar"
              aria-describedby="lab-grammar-help"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              value={grammar}
              onChange={(e) => setText((s) => ({ ...s, g: e.target.value }))}
              className="min-h-44 resize-y bg-card font-mono text-[13px] leading-6 [font-variant-ligatures:none]"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="lab-example" className="text-sm font-medium">Example grammar</Label>
            <Select
              value={activePreset ? String(PRESETS.indexOf(activePreset)) : ""}
              onValueChange={(v) => { const p = PRESETS[Number(v)]; if (p) applyPreset(p); }}
            >
              <SelectTrigger id="lab-example" className="w-full bg-card" data-testid="presets">
                <SelectValue placeholder="Your own grammar" />
              </SelectTrigger>
              <SelectContent>
                {PRESETS.map((p, i) => (
                  <SelectItem key={p.name} value={String(i)}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="lab-input" className="text-sm font-medium">Input string to trace</Label>
            <Input
              id="lab-input"
              spellCheck={false}
              autoComplete="off"
              value={input}
              onChange={(e) => setText((s) => ({ ...s, input: e.target.value }))}
              className="bg-card font-mono text-[13px] [font-variant-ligatures:none]"
            />
          </div>

          <p className="text-xs leading-5 text-muted-foreground">
            Productions are numbered r1, r2, … in the order typed, one per choice. Rule r0 is the added start rule S′ → S. State numbering follows the textbook order. Your paper may number states differently; the sets will still match.
          </p>
          {result && result.errors.length > 0 && (
            <p className="rounded-md border border-trap-border bg-trap-bg px-3 py-2 text-sm text-trap" role="alert">{result.errors.join(" ")}</p>
          )}
        </section>

        <section aria-label="Results" className="min-w-0">
          <Tabs value={tab} onValueChange={setTab} className="gap-4">
            <TabsList variant="line" className="h-auto! w-full justify-start gap-0 overflow-x-auto border-b pb-0">
              {TABS.map((t) => (
                <TabsTrigger key={t.id} value={t.id} className="flex-none rounded-none px-3 pb-2.5">
                  {t.short}
                </TabsTrigger>
              ))}
            </TabsList>
            {failed && <p className="text-sm text-trap" role="alert">The grammar engine could not be loaded.</p>}
            {!engine && !failed && <div className="h-64 rounded-lg bg-muted/50" aria-label="Loading the grammar engine" />}
            {ok && (
              <>
                <TabsContent value="ff"><FirstFollowPanel result={ok} /></TabsContent>
                <TabsContent value="ll1"><LL1Panel result={ok} /></TabsContent>
                <TabsContent value="lr0"><ItemsPanel result={ok} kind="lr0" shown={steps.lr0 ?? totals.lr0} stepping={steps.lr0 !== null} stepper={stepper("lr0")} /></TabsContent>
                <TabsContent value="slr"><LRTablePanel result={ok} kind="slr" /></TabsContent>
                <TabsContent value="lr1"><ItemsPanel result={ok} kind="lr1" shown={steps.lr1 ?? totals.lr1} stepping={steps.lr1 !== null} stepper={stepper("lr1")} /></TabsContent>
                <TabsContent value="clr"><LRTablePanel result={ok} kind="clr" /></TabsContent>
                <TabsContent value="lalr"><LRTablePanel result={ok} kind="lalr" /></TabsContent>
                <TabsContent value="trace">
                  <TracePanel rows={rows} kind={traceKind} onKind={setTraceKind} shown={steps.trace ?? totals.trace} stepping={steps.trace !== null} stepper={stepper("trace")} />
                </TabsContent>
              </>
            )}
          </Tabs>
        </section>
      </div>
    </div>
  );
}
