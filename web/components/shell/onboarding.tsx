"use client";

// First-run onboarding (learning-ux.md §6): one screen, no tour. Asks the subject,
// the exam date (stored where hub.js keeps it: study-hub:<subject>:v1 .examDate)
// and "Where are you?", then opens Today. Shown only when this browser has no
// progress and no onboarding record. Skippable; Esc also skips.

import { format } from "date-fns";
import { ArrowRight, CalendarDays, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { daysLeft } from "@/lib/days";
import { GRAMMAR_LAB_KEY, THEME_KEY, isProgressKey } from "@/lib/progress/keys";
import { listKeys } from "@/lib/progress/storage";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { cn } from "@/lib/utils";

import { href } from "./routes";
import type { NavSubject } from "./shell-data";
import { ONBOARDING_KEY, setItem, useStoredValue, type OnboardingRecord, type StudyLevel } from "./shell-store";

const LEVELS: { value: StudyLevel; title: string; detail: string }[] = [
  { value: "zero", title: "Starting from zero", detail: "Begin with block 1 of the Best order, one idea at a time." },
  { value: "some", title: "I know some", detail: "Pick up the next block you have not studied." },
  { value: "revising", title: "Revising", detail: "Short revision sheets and practice on weak topics." },
];

function hasProgress(): boolean {
  return listKeys((k) => isProgressKey(k) && k !== THEME_KEY && k !== GRAMMAR_LAB_KEY).length > 0;
}

export function Onboarding({ subjects }: { subjects: NavSubject[] }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const record = useStoredValue(ONBOARDING_KEY);
  const [dismissed, setDismissed] = useState(false);
  const needed = hydrated && record === null && !dismissed && subjects.length > 0 && !hasProgress();

  if (!needed) return null;
  return <OnboardingDialog subjects={subjects} onDone={(rec, target) => {
    setItem(ONBOARDING_KEY, JSON.stringify(rec));
    setDismissed(true);
    if (target) router.push(target);
  }} />;
}

function OnboardingDialog({ subjects, onDone }: { subjects: NavSubject[]; onDone: (record: OnboardingRecord, target: string | null) => void }) {
  const setExamDate = useProgress((s) => s.setExamDate);
  const [subject, setSubject] = useState(subjects[0]!.id);
  const saved = useProgress((s) => s.hubs[subject]?.examDate ?? "");
  const [date, setDate] = useState(saved);
  const [level, setLevel] = useState<StudyLevel>("zero");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const days = daysLeft(date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const selected = date ? new Date(`${date}T00:00:00`) : undefined;

  const skip = () => onDone({ at: Date.now(), subject: null, level: null, skipped: true }, null);
  const start = () => {
    if (date) setExamDate(subject, date);
    onDone({ at: Date.now(), subject, level }, href.subject(subject));
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) skip(); }}>
      <DialogContent showCloseButton={false} className="gap-0 overflow-hidden p-0 sm:max-w-[30rem]" onInteractOutside={(e) => e.preventDefault()}>
        <form onSubmit={(e) => { e.preventDefault(); start(); }}>
          <div className="space-y-1.5 px-6 pt-6 pb-5">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Welcome</p>
            <DialogTitle className="text-xl font-semibold tracking-tight">Set up your study plan</DialogTitle>
            <DialogDescription>Three quick answers. Everything stays in this browser and can be changed later.</DialogDescription>
          </div>

          <div className="space-y-5 px-6 pb-6">
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Subject</legend>
              <div className="grid gap-2">
                {subjects.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSubject(s.id)}
                    aria-pressed={subject === s.id}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border p-2.5 text-left text-sm transition-colors duration-150 hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      subject === s.id && "border-foreground/60 bg-accent/40",
                    )}
                  >
                    <span className="flex size-7 items-center justify-center rounded-md bg-primary font-mono text-[11px] font-semibold text-primary-foreground">{s.mark}</span>
                    <span className="flex-1 font-medium">{s.title}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{s.blocks.length} blocks</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="space-y-2">
              <Label htmlFor="onboarding-date" className="text-sm font-medium">Exam date <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <div className="flex items-center gap-3">
                <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                  <PopoverTrigger asChild>
                    <Button id="onboarding-date" type="button" variant="outline" className="w-48 justify-start gap-2 font-normal tabular-nums" data-empty={!date}>
                      <CalendarDays className="text-muted-foreground" aria-hidden />
                      {selected ? format(selected, "EEE d MMM yyyy") : <span className="text-muted-foreground">Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selected}
                      defaultMonth={selected ?? today}
                      disabled={{ before: today }}
                      onSelect={(d) => { setDate(d ? format(d, "yyyy-MM-dd") : ""); setCalendarOpen(false); }}
                    />
                  </PopoverContent>
                </Popover>
                {date && (
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => setDate("")} aria-label="Clear exam date" className="text-muted-foreground">
                    <X aria-hidden />
                  </Button>
                )}
                <span className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
                  {days === null ? "Used for the countdown" : days < 0 ? "That date has passed" : days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"} to go`}
                </span>
              </div>
            </div>

            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Where are you?</legend>
              <RadioGroup value={level} onValueChange={(v) => setLevel(v as StudyLevel)} className="gap-2">
                {LEVELS.map((l) => (
                  <Label
                    key={l.value}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-lg border p-2.5 font-normal transition-colors duration-150 hover:bg-accent/50",
                      level === l.value && "border-foreground/60 bg-accent/40",
                    )}
                  >
                    <RadioGroupItem value={l.value} className="mt-0.5" />
                    <span className="grid gap-0.5">
                      <span className="text-sm font-medium">{l.title}</span>
                      <span className="text-xs text-muted-foreground">{l.detail}</span>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
            </fieldset>
          </div>

          <div className="flex items-center justify-between gap-2 border-t bg-muted/40 px-6 py-3">
            <Button type="button" variant="ghost" onClick={skip} className="text-muted-foreground">Skip for now</Button>
            <Button type="submit">Go to Today <ArrowRight aria-hidden /></Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
