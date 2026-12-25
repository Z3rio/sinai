import { useEffect, useRef } from "react";
import { useGlide } from "../motion";
import { PLACES, placeOf, showPlace } from "../places";
import { useReader } from "../store";

/**
 * The places as plain words: across the window's bar on a computer, and at the head of home's
 * pages on a phone, where the dock has the text. The one showing is in ink, with a small square
 * of the section's colour under it, which glides to the next one shown.
 */
export function Places({ compact = false }: { compact?: boolean }) {
  const here = useReader((state) => placeOf(state.page));
  const current = useRef<HTMLButtonElement>(null);
  const places = useRef<HTMLElement>(null);
  useGlide(places, '[aria-current="page"]');
  // Where they do not all fit they scroll: the one showing is brought into sight.
  // biome-ignore lint/correctness/useExhaustiveDependencies: again when the place changes
  useEffect(() => {
    current.current?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [here]);
  return (
    // On a phone the dock is "Places": these are the ones its home button leads to.
    <nav ref={places} className="places glides" aria-label={compact ? "Home" : "Places"}>
      {PLACES.filter((place) => !compact || place.id !== "read").map((place) => (
        <button
          key={place.id}
          type="button"
          className="place"
          ref={place.id === here ? current : undefined}
          aria-current={place.id === here ? "page" : undefined}
          onClick={() => showPlace(place.id)}
        >
          {place.name}
        </button>
      ))}
    </nav>
  );
}
