/** Mirrors the backend's timingProblem(): end must be after start unless the window is flagged overnight. */
export const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((v) => parseInt(v, 10));
  return h * 60 + m;
}

/** Returns an error message, or null when the window is fine. */
export function timingProblem(start: string, end: string, overnight: boolean): string | null {
  const s = hhmmToMinutes(start);
  const e = hhmmToMinutes(end);
  if (s === e) return `Closing time (${end}) must be different from opening time (${start}).`;
  if (overnight) {
    return e < s ? null : `Overnight hours must close after midnight (earlier than ${start}). Turn off "Closes after midnight" for ${start}-${end}.`;
  }
  return e > s ? null : `Closing time (${end}) must be after opening time (${start}). If you close after midnight, switch on "Closes after midnight".`;
}
