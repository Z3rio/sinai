import { expect, it } from "vitest";
import { lay } from "../film/film";
import { GENESIS_3 } from "../film/genesis-3";
import { showWords } from "./Film";

it("shows no words of the next line while the film is still at the last one", () => {
  const film = lay(GENESIS_3);
  const [last, next] = [film.lines[0], film.lines[1]];
  if (last === undefined || next === undefined) throw new Error("a film has lines");
  // The voice has turned to the second line, so its words are the ones written.
  const view = document.createElement("div");
  const words = next.words.map(() => "<span data-word></span>").join("");
  view.innerHTML = `<p class="film-line" data-line="1">${words}</p>`;
  const shown = () =>
    [...view.querySelectorAll<HTMLElement>("[data-word]")].filter((w) => !w.hidden);

  showWords(view, film, last.at + last.dur + 0.1);
  expect(view.hasAttribute("data-says")).toBe(false);
  expect(shown()).toHaveLength(0);

  showWords(view, film, next.at + 0.2);
  expect(view.hasAttribute("data-says")).toBe(true);
  expect(shown().length).toBeGreaterThan(0);
});
