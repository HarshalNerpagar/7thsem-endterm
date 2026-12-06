import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <Link href="/" className="text-sm underline">Back to the subjects</Link>
    </div>
  );
}
