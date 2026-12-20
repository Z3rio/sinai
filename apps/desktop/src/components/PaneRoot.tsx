import type { CSSProperties, ReactNode } from "react";

/**
 * The page of a text pane: the text, home or a book's page. Alone it is the window's `main`.
 * In the workspace the pane being read is the `main` one and the others are named regions, so
 * there is one main landmark however many panes there are; the role changes in place, so the
 * page keeps its scroll when another pane takes the lead.
 */
export function PaneRoot({
  docked,
  lead,
  label,
  className,
  style,
  scrolled,
  children,
}: {
  docked: boolean;
  lead: boolean;
  /** What a pane that is not being read is called, such as "John 3". */
  label: string;
  className: string;
  style?: CSSProperties;
  scrolled: boolean;
  children: ReactNode;
}) {
  if (!docked) {
    return (
      <main className={className} style={style} data-scrolled={scrolled}>
        {children}
      </main>
    );
  }
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is main or region, and a region is named
    <div
      role={lead ? "main" : "region"}
      aria-label={lead ? undefined : label}
      className={className}
      style={style}
      data-scrolled={scrolled}
      data-lead={lead ? "" : undefined}
    >
      {children}
    </div>
  );
}
