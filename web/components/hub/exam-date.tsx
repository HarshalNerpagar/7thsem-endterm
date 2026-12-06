"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { daysLeft } from "@/lib/days";
import { useProgress } from "@/lib/progress/store";

const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromIso = (s: string) => (s ? new Date(`${s}T00:00:00`) : undefined);

export function formatExamDate(date: string): string {
  const d = fromIso(date);
  return d ? d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : "";
}

/** "2 days to the exam · Tue 8 Dec", one calm line. Click to set or change the date. */
export function ExamCountdown({ subject, date, ready }: { subject: string; date: string; ready: boolean }) {
  const [open, setOpen] = useState(false);
  const setExamDate = useProgress((s) => s.setExamDate);
  const days = ready ? daysLeft(date) : null;

  let text: React.ReactNode = "Set the exam date";
  if (ready && days !== null) {
    const when = formatExamDate(date);
    text = days > 0
      ? <><span className="font-medium text-foreground tabular-nums">{days} day{days === 1 ? "" : "s"}</span> to the exam · {when}</>
      : days === 0 ? <><span className="font-medium text-foreground">Exam day</span> · {when}</>
      : <>Exam date passed · {when}</>;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="rounded-sm text-sm text-muted-foreground underline decoration-border decoration-dotted underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground/40"
          aria-label={ready && date ? `Exam date ${formatExamDate(date)}. Change it.` : "Set the exam date"}
          data-testid="exam-countdown"
        >
          {ready ? text : <span className="invisible">Set the exam date</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={fromIso(date)}
          defaultMonth={fromIso(date)}
          onSelect={(d) => {
            setExamDate(subject, d ? toIso(d) : "");
            setOpen(false);
          }}
        />
        {date && (
          <div className="border-t p-2">
            <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => { setExamDate(subject, ""); setOpen(false); }}>
              Clear the date
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
