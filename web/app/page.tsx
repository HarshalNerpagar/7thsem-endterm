import Link from "next/link";

import { HomeRedirect } from "@/components/hub/home-redirect";
import { href } from "@/components/shell/routes";
import { getSubjects, loadQuestions } from "@/lib/content";

// Subject picker. With one subject (or a last-used one) it redirects on the client, and
// old v1 links (`/#/compiler-design/notes/...`) are mapped to their v2 routes first.
export default function Home() {
  const subjects = getSubjects();
  const single = subjects.length === 1 ? subjects[0] : undefined;
  return (
    <div className="mx-auto w-full max-w-[44rem] py-16">
      <HomeRedirect subjectIds={subjects.map((s) => s.id)} />
      {single ? (
        <p className="text-sm text-muted-foreground">
          Opening <Link href={href.subject(single.id)} className="font-medium text-foreground underline underline-offset-4">{single.title}</Link>…
        </p>
      ) : (
        <>
          <p className="mb-2 text-xs font-semibold tracking-[.07em] text-muted-foreground uppercase">Study hub</p>
          <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.02em]">Choose a subject</h1>
          <ul className="mt-8 divide-y rounded-xl border bg-card shadow-xs dark:shadow-none">
            {subjects.map((s) => (
              <li key={s.id}>
                <Link href={href.subject(s.id)} className="flex items-center gap-4 px-5 py-4 transition-colors duration-100 hover:bg-accent/50">
                  <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary font-mono text-xs text-primary-foreground">{s.mark}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{s.title}</span>
                    <span className="block truncate text-sm text-muted-foreground">{s.long}</span>
                  </span>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {s.blocks.length} blocks · {loadQuestions(s.id).length} questions
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
