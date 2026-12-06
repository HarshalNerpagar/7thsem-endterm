"use client";

// Export / import of every progress key (v1 and v2 share them), for moving between
// browsers or origins (file://, another port). Mount anywhere, e.g. in a settings
// sheet: <ProgressTransfer />. `compact` renders a one-line footer instead of a card.

import { Download, Upload } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { downloadProgress, exportProgress, importProgress } from "@/lib/progress/transfer";
import { cn } from "@/lib/utils";

export function ProgressTransfer({ compact = false, className }: { compact?: boolean; className?: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceId = useId();
  const [replace, setReplace] = useState(false);

  const onExport = () => {
    const n = Object.keys(exportProgress().data).length;
    downloadProgress();
    toast.success(`Exported ${n} progress ${n === 1 ? "entry" : "entries"}`);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { written, skipped } = importProgress(await file.text(), { replace });
      toast.success(`Imported ${written} progress ${written === 1 ? "entry" : "entries"}${skipped.length ? `, skipped ${skipped.length}` : ""}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That file could not be read.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const input = (
    <input
      ref={fileRef}
      type="file"
      accept="application/json,.json"
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      data-testid="import-file"
      onChange={(e) => onFile(e.target.files?.[0])}
    />
  );

  if (compact) {
    return (
      <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground", className)}>
        <span>Progress stays in this browser.</span>
        <button type="button" className="underline underline-offset-4 hover:text-foreground" onClick={onExport}>Export</button>
        <button type="button" className="underline underline-offset-4 hover:text-foreground" onClick={() => fileRef.current?.click()}>Import</button>
        {input}
      </div>
    );
  }

  return (
    <section className={cn("space-y-3 rounded-lg border bg-card p-4", className)} aria-labelledby={`${replaceId}-title`}>
      <div className="space-y-1">
        <h2 id={`${replaceId}-title`} className="text-sm font-semibold">Move your progress</h2>
        <p className="text-sm text-muted-foreground">
          Progress is saved in this browser only. Export it to a file, then import it in another browser or after moving the site.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={onExport}><Download aria-hidden /> Export</Button>
        <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload aria-hidden /> Import</Button>
        {input}
        <div className="ml-auto flex items-center gap-2">
          <Switch id={replaceId} checked={replace} onCheckedChange={setReplace} />
          <Label htmlFor={replaceId} className="text-sm font-normal text-muted-foreground">Replace instead of merge</Label>
        </div>
      </div>
    </section>
  );
}
