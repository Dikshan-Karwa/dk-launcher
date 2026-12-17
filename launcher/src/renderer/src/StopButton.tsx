/** Takes the Play button's place while the selected instance is running. */
import { useEffect, useState } from 'react';

/** 5:07, or 1:05:07 after an hour. */
export function playTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const seconds = String(total % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

/** How long a game gets to save and close before ending it by force is offered. */
const FORCE_AFTER_MS = 15_000;

export function StopButton({ since, name, onStop }: { since: number; name: string; onStop: (force: boolean) => void }) {
  const [now, setNow] = useState(Date.now());
  const [askedAt, setAskedAt] = useState<number | null>(null);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const stuck = askedAt !== null && now - askedAt >= FORCE_AFTER_MS;
  const closing = askedAt !== null && !stuck;

  return (
    <button type="button" disabled={closing}
      onClick={() => { onStop(stuck); if (!stuck) setAskedAt(Date.now()); }}
      className="lift flex h-20 w-80 flex-col items-center justify-center rounded-2xl border border-danger/60 bg-[#2a1119]/95 text-danger">
      <span className="flex items-center gap-3 text-3xl font-black leading-tight tracking-[3px]">
        <span aria-hidden="true" className="size-5 rounded-[4px] bg-current" />
        {closing ? 'CLOSING...' : stuck ? 'FORCE STOP' : 'STOP'}
      </span>
      <span className="max-w-72 truncate text-xs font-bold opacity-80">
        {stuck ? 'Still open. Unsaved progress may be lost.' : `${name} \u00b7 playing for ${playTime(now - since)}`}
      </span>
    </button>
  );
}
