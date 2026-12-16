import { useEffect, useState } from "react";
import { api } from "./api";

const empty = { gps: "Off", motion: "Paused", message: "" };
const staleMs = 25000;

// A short-distance approximation is enough to filter jitter. The server
// validates the actual displacement and computes the great-circle bearing.
export function assess(a, b) {
  const elapsed = (b.timestamp - a.timestamp) / 1000;
  const accuracy = Math.max(a.accuracy, b.accuracy);
  const longitude = ((b.point[0] - a.point[0] + 540) % 360) - 180;
  const distance =
    111195 *
    Math.hypot(
      longitude * Math.cos((b.point[1] * Math.PI) / 180),
      b.point[1] - a.point[1],
    );
  const minimum = Math.max(12, 2 * accuracy);
  if (distance / elapsed > 65) return "Uncertain";
  if (distance >= minimum) return "Moving";
  return distance <= Math.min(accuracy, 5) && !(b.speed > 0.5)
    ? "Stationary"
    : "Measuring";
}

export function useTravel() {
  const [running, setRunning] = useState(false);
  const [state, set] = useState(empty);
  function toggle() {
    set(
      running
        ? empty
        : {
            gps: "Searching",
            motion: "Waiting",
            message: "Finding your location…",
          },
    );
    setRunning(!running);
  }
  useEffect(() => {
    if (!running) return;
    const gps = navigator.geolocation;
    let active = true,
      anchor,
      lastSample,
      expiry,
      request,
      sun,
      lastSun = 0;
    function reset() {
      clearTimeout(expiry);
      request?.abort();
      request = null;
      anchor = lastSample = sun = null;
    }
    function fail(error) {
      if (!active) return;
      const denied = error.code === 1;
      // A provider may report POSITION_UNAVAILABLE between two valid fixes.
      // Preserve only the recent baseline, never the old recommendation.
      if (!denied && gps && anchor && Date.now() - anchor.timestamp < staleMs) {
        request?.abort();
        request = null;
        lastSample = null;
        sun = null;
      } else reset();
      set({
        ...empty,
        gps: denied ? "Blocked" : "Unavailable",
        message: denied
          ? "GPS permission denied. Allow location to use live mode."
          : "GPS unavailable. Move outdoors or check your location settings.",
      });
      // watchPosition can recover after a timeout or unavailable fix.
      if (denied || !gps) {
        active = false;
        setRunning(false);
      }
    }
    if (!gps) {
      fail({});
      return;
    }
    function stale() {
      reset();
      set((old) => ({
        ...empty,
        timestamp: old.timestamp,
        gps: "Signal lost",
        motion: "Waiting",
        message: "No recent location. Waiting for a fresh GPS reading.",
      }));
    }
    async function receive({ coords, timestamp }) {
      if (!active || timestamp <= lastSample) return;
      const age = Math.max(0, Date.now() - timestamp);
      if (age >= staleMs) {
        stale();
        return;
      }
      const { longitude, latitude, accuracy, speed } = coords;
      const point = [longitude, latitude];
      const fix = { point, accuracy, timestamp, speed };
      if (!Number.isFinite(accuracy) || accuracy > 50) {
        reset();
        set({
          gps: "Weak signal",
          motion: "Uncertain",
          accuracy,
          timestamp,
          message:
            "GPS accuracy is too low. Enable precise location or move closer to a window.",
        });
        lastSample = timestamp;
        expiry = setTimeout(stale, staleMs - age);
        return;
      }
      if (anchor && timestamp - anchor.timestamp > 120000) reset();
      if (lastSample && timestamp - lastSample < 4000) return;
      clearTimeout(expiry);
      expiry = setTimeout(stale, staleMs - age);
      lastSample = timestamp;
      const previous = anchor;
      const motion = previous ? assess(previous, fix) : "Waiting";
      const moving = motion === "Moving";
      if (!previous || moving) anchor = fix;
      const messages = {
        Waiting: "Location found. Waiting for a second GPS reading.",
        Stationary:
          "You’re stationary. Start moving to receive a seat recommendation.",
        Measuring:
          "Keep moving. GPS needs more distance to confirm your direction.",
        Uncertain: "GPS position jumped. Waiting for a consistent reading.",
        Moving: "Updating your seat recommendation…",
      };
      const next = {
        gps: "Connected",
        point: motion === "Uncertain" ? undefined : point,
        course: speed > 0.5 && Number.isFinite(coords.heading) ? coords.heading : null,
        motion,
        timestamp,
        accuracy,
        message: messages[motion],
        sun,
      };
      request?.abort();
      request = null;
      set((old) => (moving && old.row ? { ...old, accuracy, point, timestamp } : next));
      if (!moving && sun && timestamp - lastSun < 30000) return;
      const controller = new AbortController();
      request = controller;
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const data = await api(
          moving ? "live" : "solar",
          moving
            ? {
                point,
                previous: previous.point,
                accuracy: Math.max(accuracy, previous.accuracy),
                elapsed: (timestamp - previous.timestamp) / 1000,
              }
            : { point, at: new Date(timestamp).toISOString() },
          controller.signal,
        );
        if (!active || request !== controller || controller.signal.aborted)
          return;
        sun = data;
        lastSun = timestamp;
        set({
          ...next,
          sun,
          row: moving ? data : null,
          message: moving ? "" : next.message,
        });
      } catch {
        if (active && request === controller)
          set({
            ...next,
            message:
              "Could not refresh sunlight data. Check your connection. Retrying with the next reading.",
          });
      } finally {
        clearTimeout(timer);
      }
    }
    const id = gps.watchPosition(receive, fail, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 25000,
    });
    // Some phones suppress watch callbacks when the device stays still.
    const refresh = setInterval(() => {
      if (
        active &&
        lastSample &&
        Date.now() - lastSample >= 6000 &&
        gps.getCurrentPosition
      ) {
        gps.getCurrentPosition(
          receive,
          (error) => {
            if (error.code === 1) fail(error);
          },
          { enableHighAccuracy: true, maximumAge: 0, timeout: 7000 },
        );
      }
    }, 8000);
    return () => {
      clearInterval(refresh);
      active = false;
      reset();
      gps.clearWatch(id);
    };
  }, [running]);
  return { running, toggle, ...state };
}
