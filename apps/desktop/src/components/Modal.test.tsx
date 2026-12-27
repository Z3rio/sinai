import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { Modal } from "./Modal";

test("keeps Tab inside the window, round from its last stop to its first and back", async () => {
  const user = userEvent.setup();
  render(
    <>
      <button type="button">Behind</button>
      <Modal label="A window" className="" onClose={() => {}}>
        <button type="button">First</button>
        <button type="button" disabled>
          Not now
        </button>
      </Modal>
    </>,
  );
  const [first, close] = [screen.getByText("First"), screen.getByLabelText("Close a window")];

  await user.tab();
  expect(first).toHaveFocus();
  await user.tab();
  expect(close).toHaveFocus();
  await user.tab();
  expect(first).toHaveFocus();
  await user.tab({ shift: true });
  expect(close).toHaveFocus();
});

test("leaves a focus that is somewhere else alone", async () => {
  const user = userEvent.setup();
  render(
    <>
      <button type="button">Beside</button>
      <button type="button">After it</button>
      <Modal label="A window" className="" onClose={() => {}}>
        <button type="button">First</button>
      </Modal>
    </>,
  );
  screen.getByText("Beside").focus();
  await user.tab();
  expect(screen.getByText("After it")).toHaveFocus();
});
