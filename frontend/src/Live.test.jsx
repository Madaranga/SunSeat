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

test("board from a stationary fix, separate trip advice and clear the trip", async () => {
  const { emit } = setup();
  await emit(80);
  expect(document.querySelector(".location-dot")).toBeTruthy();
  expect(document.querySelector(".sun-ray").style.transform).toBe("rotate(92deg)");
  fireEvent.click(screen.getByText("Get into a bus?"));
  fireEvent.change(screen.getByLabelText("To"), {target:{value:"Kan"}});
  fireEvent.click(screen.getByText("Kandy"));
  api.mockResolvedValueOnce({
    segments:[{ path:[[80,7],[80.01,7]], bearing:90, side:"right", at:"2026-01-01T08:00:00Z",
      elevation:30, azimuth:92, seconds:60 }],
    duration:{left:0,right:60},percent:{left:0,right:100,night:0},
    arrival:"2026-01-01T08:01", origin:"Asia/Colombo", destination:"Asia/Colombo",
    distance:1000,seconds:60,best:"left",provider:"Test",
  });
  await act(async () => fireEvent.click(screen.getByText("Start bus trip")));
  expect(api).toHaveBeenCalledWith("ride",{start:[80,7],end:[80.6337,7.2906]}, expect.anything());
  has("Sit on the left side");
  expect(document.querySelector(".ride-icon")).toBeTruthy();
  api.mockResolvedValueOnce({...sun,bearing:270,side:"left",angle:270});
  await emit(79.999);
  has("Choose right side");
  has("Sit on the left side");
  expect(document.querySelector(".heading-ray").style.transform).toBe("rotate(270deg)");
  await emit(80,100);
  expect(document.querySelector(".ride-icon")).toBeNull();
  has("Sit on the left side");
  fireEvent.click(screen.getByText("End bus trip"));
  expect(screen.queryByText("Sit on the left side")).toBeNull();
});
test("at night the map hides the solar ray and stopping clears the map",async () => {
  const { emit } = setup();
  api.mockResolvedValueOnce({azimuth:10,elevation:-10});
  await emit(80);
  expect(document.querySelector(".sun-ray")).toBeNull();
  fireEvent.click(screen.getByText("Stop tracking"));
  expect(document.querySelector(".leaflet-container")).toBeNull();
});

test("a device compass rotates the arrow without making up seat advice", async () => {
  vi.stubGlobal("DeviceOrientationEvent", class {});
  const {emit} = setup();
  await emit(80);
  fireEvent.click(screen.getByText("Enable compass"));
  const sensor = new Event("deviceorientationabsolute");
  Object.assign(sensor, {absolute:true, alpha:270});
  act(() => window.dispatchEvent(sensor));
  expect(document.querySelector(".heading-ray").style.transform).toBe("rotate(90deg)");
  expect(screen.queryByText(/Choose/)).toBeNull();
  fireEvent.click(screen.getByText("Stop tracking"));
  expect(document.querySelector(".gps-symbol")).toBeNull();
});
