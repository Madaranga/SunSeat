import { test, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import App from "./App";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
test("reverses places", () => {
  render(<App />);
  fireEvent.click(screen.getByLabelText("Reverse journey"));
  expect(screen.getByLabelText("From").value).toBe("Kandy");
});
test("rejects identical places and unknown addresses", () => {
  render(<App />);
  const submit = screen.getByText("Find my seat");
  fireEvent.change(screen.getByLabelText("From"), {
    target: { value: "Kandy" },
  });
  fireEvent.click(submit);
  expect(screen.getByRole("alert").textContent).toMatch(/different/);
  fireEvent.change(screen.getByLabelText("From"), {
    target: { value: "invalid" },
  });
  fireEvent.click(submit);
  expect(screen.getByRole("alert").textContent).toMatch(/Select/);
});
test("denial stops GPS", () => {
  const clearWatch = vi.fn();
  vi.stubGlobal("navigator", {
    geolocation: {
      watchPosition: (_, fail) => {
        fail({ code: 1 });
        return 7;
      },
      clearWatch,
    },
  });
  render(<App />);
  fireEvent.click(screen.getByText("Live travel"));
  fireEvent.click(screen.getByText("Start tracking"));
  expect(screen.getByRole("status").textContent).toMatch(/denied/);
  expect(clearWatch).toHaveBeenCalledWith(7);
});
test("local autocomplete does not transmit keystrokes", () => {
  vi.stubGlobal("fetch", vi.fn());
  render(<App />);
  fireEvent.change(screen.getByLabelText("To"), { target: { value: "Jaf" } });
  fireEvent.click(screen.getByText("Jaffna"));
  expect(screen.getByLabelText("To").value).toBe("Jaffna");
  expect(fetch).not.toHaveBeenCalled();
});
