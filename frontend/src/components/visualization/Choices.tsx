import { cn } from "@/lib/ui";

/** A row of buttons of which one is picked. `plain`: words rather than code. */
export function Choices({ labels, picked, onPick, plain }: { labels: string[]; picked: number; onPick: (i: number) => void; plain?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {labels.map((label, i) => (
        <button
          key={label}
          type="button"
          aria-pressed={i === picked}
          onClick={() => onPick(i)}
          className={cn(
            "rounded-lg border px-3 py-1.5 text-sm",
            !plain && "font-mono",
            i === picked ? "border-blue-700 bg-blue-50 font-semibold text-blue-800" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
