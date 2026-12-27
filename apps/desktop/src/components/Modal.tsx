import { X } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useRef } from "react";

const STOPS = "a[href], button, input, select, textarea, summary, [tabindex]";

/**
 * Keeps Tab inside a window that stands over the rest of the app: after its last stop comes its
 * first, so the keyboard never ends up behind it. A focus that is somewhere else already (a
 * drawer laid over it, a window above it) is left alone.
 */
export function useTabInside(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const within = box.current;
      if (event.key !== "Tab" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (within === null || within.closest("[inert]") !== null) return;
      const at = document.activeElement;
      const inside = within.contains(at);
      // Lost, on nothing: the window on top takes it. Anywhere else, it is not this one's to move.
      const top = [...document.querySelectorAll('[aria-modal="true"]')].at(-1) === within;
      if (!inside && !((at === null || at === document.body) && top)) return;
      const stops = [...within.querySelectorAll<HTMLElement>(STOPS)].filter(
        (stop) =>
          stop.tabIndex >= 0 &&
          !stop.hasAttribute("disabled") &&
          stop.closest("[inert]") === null &&
          (stop.checkVisibility?.() ?? true),
      );
      const [first, last] = [stops[0], stops.at(-1)];
      const leaves = event.shiftKey
        ? !inside || at === first || at === within
        : !inside || at === last;
      if (!leaves) return;
      event.preventDefault();
      ((event.shiftKey ? last : first) ?? within).focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [box]);
}

/** A window over the app's own, with a scrim behind it: Escape, the cross or the scrim closes it. */
export function Modal({
  label,
  className,
  onClose,
  children,
}: {
  label: string;
  className: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useTabInside(box);

  useEffect(() => {
    const before = document.activeElement;
    box.current?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-30 grid place-items-center p-6">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close"
        onClick={onClose}
        className="scrim absolute inset-0 bg-[var(--scrim)] backdrop-blur-[3px]"
      />
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`${className} pop`}
      >
        {children}
        <button
          type="button"
          className="icon-button modal-close"
          aria-label={`Close ${label.toLowerCase()}`}
          title="Close"
          onClick={onClose}
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
