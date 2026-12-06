"use client";

// "Progress backup": export every progress key to a JSON file, or import one.
// Progress lives in this browser's localStorage, per origin, so this is how it
// moves between the old site, v2 and other machines. Uses lib/progress/transfer.ts.

import { Download, FileUp, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { isProgressKey, listKeys } from "@/lib/progress";
import { downloadProgress, importProgress, type ProgressExport } from "@/lib/progress/transfer";

import { OPEN_BACKUP_EVENT } from "./shell-store";

interface Pending { name: string; data: ProgressExport; keys: number }

function describeKeys(data: Record<string, string>): string {
  const keys = Object.keys(data);
  const answers = keys.filter((k) => k.startsWith("study-hub:")).reduce((n, k) => {
    try { return n + Object.keys((JSON.parse(data[k] ?? "{}") as { answers?: object }).answers ?? {}).length; } catch { return n; }
  }, 0);
  const steps = keys.filter((k) => /:walk-step$/.test(k)).length;
  return `${answers} answer${answers === 1 ? "" : "s"}, ${steps} lesson position${steps === 1 ? "" : "s"}, ${keys.length} key${keys.length === 1 ? "" : "s"} in all`;
}

export function ProgressBackupDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [error, setError] = useState<string | null>(null);
  const [localCount, setLocalCount] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- count keys in storage each time the dialog opens
    setLocalCount(listKeys((k) => isProgressKey(k) && k !== "study:theme").length);
  }, [open]);

  const reset = () => { setPending(null); setError(null); setMode("merge"); if (fileRef.current) fileRef.current.value = ""; };

  const onFile = async (file: File | undefined) => {
    setError(null);
    setPending(null);
    if (!file) return;
    try {
      const data = JSON.parse(await file.text()) as ProgressExport;
      if (data?.app !== "study-hub" || data.version !== 1 || typeof data.data !== "object") throw new Error("This file is not a study-hub progress export.");
      setPending({ name: file.name, data, keys: Object.keys(data.data).length });
    } catch (e) {
      setError(e instanceof SyntaxError ? "This file is not valid JSON." : e instanceof Error ? e.message : String(e));
    }
  };

  const doImport = () => {
    if (!pending) return;
    try {
      const result = importProgress(pending.data, { replace: mode === "replace" });
      toast.success(`Imported ${result.written} key${result.written === 1 ? "" : "s"}${result.skipped.length ? `, skipped ${result.skipped.length}` : ""}.`);
      reset();
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) reset(); onOpenChange(next); }}>
      <DialogContent className="gap-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Progress backup</DialogTitle>
          <DialogDescription>
            Your answers, lesson positions and exam date are saved in this browser only. Export them to a file to keep a copy or move them to another browser.
          </DialogDescription>
        </DialogHeader>

        <section className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Export</h3>
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <p className="text-sm text-muted-foreground tabular-nums">{localCount} saved item{localCount === 1 ? "" : "s"} in this browser</p>
            <Button variant="outline" size="sm" onClick={() => { downloadProgress(); toast("Progress file downloaded."); }}>
              <Download aria-hidden /> Export
            </Button>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Import</h3>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" id="progress-file" tabIndex={-1} aria-hidden onChange={(e) => void onFile(e.target.files?.[0])} />
          {!pending ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => fileRef.current?.click()}
              className="h-auto w-full justify-start gap-3 border-dashed p-3 font-normal text-muted-foreground"
            >
              <FileUp aria-hidden />
              Choose a progress file (.json)
            </Button>
          ) : (
            <div className="space-y-3 rounded-lg border p-3">
              <div className="text-sm">
                <p className="truncate font-medium">{pending.name}</p>
                <p className="text-muted-foreground">
                  {describeKeys(pending.data.data)}
                  {pending.data.exportedAt ? ` · exported ${new Date(pending.data.exportedAt).toLocaleString()}` : ""}
                </p>
              </div>
              <RadioGroup value={mode} onValueChange={(v) => setMode(v as "merge" | "replace")} className="gap-2">
                <Label className="flex items-start gap-2 font-normal">
                  <RadioGroupItem value="merge" className="mt-0.5" />
                  <span><span className="font-medium">Merge</span><span className="block text-muted-foreground">Write the file’s keys; keep anything else saved here.</span></span>
                </Label>
                <Label className="flex items-start gap-2 font-normal">
                  <RadioGroupItem value="replace" className="mt-0.5" />
                  <span><span className="font-medium">Replace</span><span className="block text-muted-foreground">Clear progress in this browser first.</span></span>
                </Label>
              </RadioGroup>
            </div>
          )}
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        </section>

        <DialogFooter>
          {pending ? (
            <>
              <Button variant="ghost" onClick={reset}>Cancel</Button>
              <Button onClick={doImport}><Upload aria-hidden /> Import</Button>
            </>
          ) : (
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Mount once: opens the dialog from the sidebar button or the palette action. */
export function useBackupDialog(): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_BACKUP_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_BACKUP_EVENT, onOpen);
  }, []);
  return [open, setOpen];
}
