import { test, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
} from "@testing-library/react";
import Live from "./Live";
import { api } from "./api";
vi.mock("./api", () => ({ api: vi.fn() }));
const sun = { azimuth: 92, elevation: 30 };
function setup() {
  vi.useFakeTimers();
  let update;
  const gps = {
    watchPosition: vi.fn((cb) => {
      update = cb;
      return 1;
    }),
    clearWatch: vi.fn(),
    getCurrentPosition: vi.fn(),
  };
  vi.stubGlobal("navigator", { geolocation: gps });
  api.mockResolvedValue(sun);
  render(<Live />);
  fireEvent.click(screen.getByText("Start tracking"));
  const emit = (longitude, accuracy = 5, seconds = 5) =>
    act(async () => {
      vi.advanceTimersByTime(seconds * 1000);
      await update({
        coords: { longitude, latitude: 7, accuracy },
        timestamp: Date.now(),
      });
    });
  return { gps, emit };
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  api.mockReset();
});
const has = (text) => expect(screen.getByText(text)).toBeTruthy();
test("stationary fixes show solar readings without inventing a bearing", async () => {
  const { emit, gps } = setup();
  await emit(80);
  has("GPS · Connected");
  has("±5 m");
  has("92°");
  has("30.0°");
  await act(async () => vi.advanceTimersByTime(12000));
  expect(gps.getCurrentPosition).toHaveBeenCalled();
  await emit(80);
  has(/You’re stationary/);
  has("Stationary");
  expect(api).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/Choose/)).toBeNull();
});
test("reversing changes compass and seat, stopping removes advice", async () => {
  const { emit } = setup();
  await emit(80);
  api.mockResolvedValueOnce({ ...sun, side: "left", bearing: 90, angle: 270 });
  await emit(80.0005);
  has("90° E");
  has("Choose right side");
  api.mockResolvedValueOnce({ ...sun, side: "right", bearing: 270, angle: 90 });
  await emit(80);
  has("270° W");
  has("Choose left side");
  await emit(80);
  has("Stationary");
  expect(screen.queryByText(/Choose/)).toBeNull();
});
test("poor accuracy resets motion and stale readings expire", async () => {
  const { emit } = setup();
  await emit(80, 80);
  has("GPS · Weak signal");
  expect(api).not.toHaveBeenCalled();
  await emit(80);
  has("Waiting");
  await emit(80.00007);
  has("Measuring");
  await emit(81);
  has("Uncertain");
  await act(async () => vi.advanceTimersByTime(26000));
  has("GPS · Signal lost");
  expect(screen.queryByText("92°")).toBeNull();
});
test("night and front light recommend either side, stop cleans up", async () => {
  const { emit, gps } = setup();
  await emit(80);
  for (const [i, side] of ["night", "front"].entries()) {
    api.mockResolvedValueOnce({ ...sun, side, bearing: 0, angle: 0 });
    await emit(80 + (i + 1) * 0.001);
    has("Choose either side");
  }
  fireEvent.click(screen.getByText("Stop tracking"));
  expect(gps.clearWatch).toHaveBeenCalledWith(1);
  has("GPS · Off");
  expect(screen.queryByText(/Choose/)).toBeNull();
});
test("network failure does not leave old advice behind", async () => {
  const { emit } = setup();
  await emit(80);
  api.mockRejectedValueOnce(Error("offline"));
  await emit(80.001);
  has(/Could not refresh/);
  expect(screen.queryByText(/Choose/)).toBeNull();
});
test("late response after losing accuracy cannot restore a recommendation", async () => {
  const { gps, emit } = setup();
  await emit(80);
  let finish;
  api.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  act(() => {
    vi.advanceTimersByTime(5000);
    gps.watchPosition.mock.calls[0][0]({
      coords: { longitude: 80.001, latitude: 7, accuracy: 5 },
      timestamp: Date.now(),
    });
  });
  await emit(80.002, 100);
  await act(async () =>
    finish({ ...sun, bearing: 90, side: "right", angle: 90 }),
  );
  has("GPS · Weak signal");
  expect(screen.queryByText(/Choose/)).toBeNull();
});
test("temporary GPS failure followed by a fix keeps the watch running", async () => {
  const { gps, emit } = setup();
  act(() => gps.watchPosition.mock.calls[0][1]({ code: 2 }));
  has("GPS · Unavailable");
  await emit(80);
  await emit(80);
  has("Stop tracking");
  has("Stationary");
  expect(gps.clearWatch).not.toHaveBeenCalled();
});
test("a brief provider interruption between valid fixes retains a recent baseline", async () => {
  const { gps, emit } = setup();
  await emit(80);
  act(() => gps.watchPosition.mock.calls[0][1]({ code: 2 }));
  await emit(80);
  has("Stationary");
});
