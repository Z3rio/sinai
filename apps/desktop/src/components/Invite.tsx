import { ArrowRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * What an empty place says: one calm sentence on what will stand there, and one button to the
 * thing that fills it. Never a count of nought, and nothing about what was not done.
 */
export function Invite({
  icon: Icon,
  way,
  onPress,
  children,
}: {
  icon?: LucideIcon;
  /** What the button says: where it leads. Without it there is only the sentence. */
  way?: string | undefined;
  onPress?: (() => void) | undefined;
  children: ReactNode;
}) {
  return (
    <div className="invite">
      <p className="invite-words">
        {Icon === undefined ? null : <Icon size={15} strokeWidth={1.75} aria-hidden="true" />}
        <span>{children}</span>
      </p>
      {way === undefined || onPress === undefined ? null : (
        <button type="button" className="today-way" onClick={onPress}>
          {way}
          <ArrowRight className="today-way-arrow" size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
