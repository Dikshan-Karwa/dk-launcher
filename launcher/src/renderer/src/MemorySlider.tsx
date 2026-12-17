export const gb = (mb: number) => `${(mb / 1024).toFixed(mb % 1024 ? 1 : 0)} GB`;

export function MemorySlider({ value, max, onChange, onDone }: {
  value: number;
  max: number;
  onChange: (mb: number) => void;
  /** Called when the player lets go, so a value is saved once. */
  onDone?: () => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <input type="range" aria-label="Memory" min={1024} max={max} step={512} value={value}
        onChange={(e) => onChange(Number(e.target.value))} onPointerUp={onDone} onKeyUp={onDone} onBlur={onDone}
        className="w-full accent-accent" />
      <b className="w-16 text-right text-sm">{gb(value)}</b>
    </div>
  );
}
