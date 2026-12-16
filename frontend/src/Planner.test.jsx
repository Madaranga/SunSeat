import { test, expect, afterEach, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  act,
} from "@testing-library/react";
import Planner from "./Planner";
import Results from "./Results";
import { api } from "./api";
vi.mock("./api", () => ({ api: vi.fn() }));
vi.mock("./RouteMap", () => ({ default: () => null }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  api.mockReset();
});
const field = (name) => screen.getByLabelText(name);
function mount() {
  let fix, fail;
  vi.stubGlobal("navigator", {
    geolocation: {
      getCurrentPosition: (ok, no) => {
        fix = ok;
        fail = no;
      },
    },
  });
  render(<Planner onResult={() => {}} />);
  return {
    locate: () => act(() => fix({ coords: { longitude: 80, latitude: 7 } })),
    deny: () => act(() => fail({ code: 1 })),
  };
}
test("defaults to GPS and sends its coordinates only on submit", async () => {
  const { locate } = mount();
  locate();
  expect(field("From").value).toBe("Current location");
  expect(api).not.toHaveBeenCalled();
  await act(async () => fireEvent.click(screen.getByText("Find my seat")));
  expect(api).toHaveBeenCalledWith(
    "analysis",
    expect.objectContaining({ start: [80, 7] }),
  );
});
test("a late GPS fix cannot replace a selected city", () => {
  const { locate } = mount();
  fireEvent.change(field("From"), { target: { value: "Gal" } });
  fireEvent.click(screen.getByText("Galle"));
  locate();
  expect(field("From").value).toBe("Galle");
});
test("denied GPS allows manual selection; touch blur does not discard remote matches", async () => {
  const { deny } = mount();
  deny();
  expect(field("From").value).toBe("");
  api.mockResolvedValue([
    { name: "York, England", point: [-1, 54], timezone: "Europe/London" },
  ]);
  fireEvent.change(field("From"), { target: { value: "York" } });
  await act(async () => fireEvent.keyDown(field("From"), { key: "Enter" }));
  const result = screen.getByText("York, England");
  fireEvent.pointerDown(result);
  fireEvent.blur(field("From"), { relatedTarget: null });
  fireEvent.click(result);
  expect(field("From").value).toBe("York, England");
});
test("clock follows origin through midnight then respects manual changes", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T18:29:50Z"));
  mount();
  fireEvent.change(field("From"), { target: { value: "Gal" } });
  fireEvent.click(screen.getByText("Galle"));
  expect(field("Departure time").value).toBe("23:59");
  act(() => vi.advanceTimersByTime(15000));
  expect(field("Departure time").value).toBe("00:00");
  expect(field("Departure date").value).toBe("2026-01-02");
  fireEvent.change(field("Departure time"), { target: { value: "12:34" } });
  act(() => vi.advanceTimersByTime(120000));
  expect(field("Departure time").value).toBe("12:34");
});
test.each([
  ["left", 90],
  ["right", 270],
  ["either", null],
])("summary sun follows total exposure with %s recommended", (best, angle) => {
  Element.prototype.scrollIntoView = vi.fn();
  const result = {
    best,
    segments: [{ side: best, angle: best === "left" ? 270 : 90 }],
    distance: 500,
    seconds: 120,
    departure: "2026-01-01T08:00",
    arrival: "2026-01-01T08:02",
    duration: {
      left: best === "left" ? 20 : 100,
      right: best === "right" ? 20 : 100,
    },
    percent: { night: 0 },
    score: { left: 2, right: 5 },
  };
  const { container } = render(<Results analysis={{ result }} />);
  const sun = container.querySelector(".diagram .lucide-sun");
  if (angle === null) expect(sun).toBeNull();
  else expect(sun.style.transform).toContain("rotate(" + angle + "deg)");
});
