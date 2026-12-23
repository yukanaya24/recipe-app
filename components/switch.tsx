"use client";

export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <span className="relative h-9 w-[60px] flex-none rounded-pill bg-line transition-colors has-checked:bg-melon-deep has-focus-visible:outline-3 has-focus-visible:outline-azuki has-focus-visible:outline-offset-3">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        aria-checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute -inset-1.5 z-1 h-12 w-[72px] cursor-pointer opacity-0"
      />
      <span
        aria-hidden
        className="absolute top-1 left-1 size-7 rounded-pill bg-white transition-transform peer-checked:translate-x-6 peer-checked:bg-azuki"
      />
    </span>
  );
}
