"use client";

// The lab reads localStorage, the URL and a browser-only engine, so it renders on
// the client only. The prerendered page shows a quiet placeholder of the same shape.

import dynamic from "next/dynamic";
import { Suspense } from "react";

function LabSkeleton() {
  return (
    <div className="mx-auto max-w-[100rem] space-y-6" aria-busy="true" aria-label="Loading the grammar lab">
      <div className="space-y-2">
        <div className="h-3 w-10 rounded-sm bg-muted" />
        <div className="h-7 w-44 rounded-md bg-muted" />
        <div className="h-4 w-full max-w-[40rem] rounded-sm bg-muted/70" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="h-[30rem] rounded-xl border bg-muted/30" />
        <div className="space-y-4">
          <div className="h-9 border-b" />
          <div className="h-64 rounded-lg bg-muted/50" />
        </div>
      </div>
    </div>
  );
}

const GrammarLab = dynamic(() => import("./grammar-lab").then((m) => m.GrammarLab), { ssr: false, loading: LabSkeleton });

export function LabLoader() {
  return (
    <Suspense fallback={<LabSkeleton />}>
      <GrammarLab />
    </Suspense>
  );
}
