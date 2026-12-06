// Same rule as assets/hub.js `daysLeft`: whole days until 09:00 on the exam date.
export function daysLeft(date: string, now: Date = new Date()): number | null {
  if (!date) return null;
  const ms = new Date(`${date}T09:00:00`).getTime() - now.getTime();
  return Number.isFinite(ms) ? Math.ceil(ms / 86_400_000) : null;
}
