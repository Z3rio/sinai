import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// The tests are of the app after its welcome, which the first opening of Today would show; a
// test of the welcome says so itself.
localStorage.setItem("bible.welcome", JSON.stringify({ seen: true }));

afterEach(() => {
  cleanup();
});
