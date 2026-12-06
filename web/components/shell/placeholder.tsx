// Placeholder page body used by the foundation routes. Each route proves its data
// loads at build time; the owning package replaces the page (see web/README.md).

export function Placeholder({
  eyebrow, title, facts, owner, children,
}: {
  eyebrow: string;
  title: string;
  facts: [string, string | number][];
  owner: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{eyebrow}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      </div>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 rounded-md border bg-card p-4 text-sm" data-testid="facts">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {children}
      <p className="text-xs text-muted-foreground">Placeholder from the foundation build. Owner: {owner}.</p>
    </div>
  );
}
