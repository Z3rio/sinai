import { type ReactNode, useId } from "react";

/**
 * One thing to choose in the settings: its name and what it does, and the control beside them,
 * or under them where it has too many choices to stand beside (`wide`).
 */
export function Setting({
  title,
  detail,
  wide = false,
  children,
}: {
  title: string;
  detail: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <fieldset className={wide ? "setting setting-wide" : "setting"} aria-labelledby={id}>
      <div className="setting-words">
        <p id={id} className="setting-title">
          {title}
        </p>
        <p className="setting-detail">{detail}</p>
      </div>
      <div className="setting-control">{children}</div>
    </fieldset>
  );
}

/** A setting that is on or off. The whole row turns it. */
export function Toggle({
  title,
  detail,
  on,
  onChange,
}: {
  title: string;
  detail: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <label className="setting">
      <span className="setting-words">
        <span className="setting-title">{title}</span>
        <span id={id} className="setting-detail">
          {detail}
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-checked={on}
        className="switch"
        aria-label={title}
        aria-describedby={id}
        checked={on}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
