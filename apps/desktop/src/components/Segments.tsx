import { useRef } from "react";
import { useGlide } from "../motion";

/**
 * A choice between a few things, one of them always taken: a row of buttons in one field. The
 * chip under the one taken glides to the next one chosen.
 */
export function Segments<T extends string | number>({
  options,
  value,
  onChange,
  className = "",
}: {
  options: readonly { value: T; label: string }[];
  /** The option chosen; null when the setting lies between them. */
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  useGlide(box, '[aria-pressed="true"]');
  return (
    <div ref={box} className={`segments glides flex rounded-lg bg-hover p-0.5 ${className}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`h-7 min-w-0 flex-1 truncate rounded-md px-1 text-[12.5px] transition-colors ${
            option.value === value ? "font-medium text-ink" : "text-muted hover:text-ink"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
