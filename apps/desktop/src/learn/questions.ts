// The questions themselves, apart from what the app does with them: scripts/learn.mjs hands these to
// the builder of the web pages with nothing but Node, so this file and the ones it reads name their
// files whole and need nothing else of the app.
import { bible } from "./bible.ts";
import { churches } from "./churches.ts";
import { cross } from "./cross.ts";
import { death } from "./death.ts";
import { god } from "./god.ts";
import { hell } from "./hell.ts";
import { howToLive } from "./howToLive.ts";
import { jesus } from "./jesus.ts";
import { resurrection } from "./resurrection.ts";
import { saved } from "./saved.ts";
import { suffering } from "./suffering.ts";
import type { Question } from "./types.ts";

/** In the order they are best read in, each leading to the next. */
export const QUESTIONS: readonly Question[] = [
  god,
  jesus,
  cross,
  resurrection,
  saved,
  suffering,
  bible,
  churches,
  death,
  hell,
  howToLive,
];
