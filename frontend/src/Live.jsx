import { useState, useEffect } from "react";
import { api } from "./api";
import Bus from "./Bus";
export default function Live() {
  const [running, start] = useState(false),
    [msg, M] = useState(""),
    [row, R] = useState(null);
  useEffect(() => {
    if (!running) return;
    if (!navigator.geolocation) {
      M("GPS unavailable");
      start(false);
      return;
    }
    let prev,
      active = true,
      busy = false;
    M("Waiting for GPS movement…");
    const id = navigator.geolocation.watchPosition(
      async (p) => {
        if (!active || busy) return;
        const c = p.coords,
          point = [c.longitude, c.latitude],
          elapsed = (p.timestamp - prev?.timestamp) / 1000;
        if (c.accuracy > 50 || !prev || elapsed > 120) {
          prev =
            c.accuracy > 50
              ? null
              : { point, timestamp: p.timestamp, accuracy: c.accuracy };
          R(null);
          M(prev ? "Waiting for movement…" : "GPS accuracy is too low");
          return;
        }
        if (elapsed < 4) return;
        busy = true;
        try {
          const data = await api("live", {
            previous: prev.point,
            point,
            elapsed,
            accuracy: Math.max(prev.accuracy, c.accuracy),
          });
          if (active) {
            R(data);
            M("");
            prev = { point, timestamp: p.timestamp, accuracy: c.accuracy };
          }
        } catch (e) {
          if (active) {
            R(null);
            M(e.message);
          }
        } finally {
          busy = false;
        }
      },
      (e) => {
        if (active) {
          R(null);
          M(
            e.code === 1
              ? "GPS permission denied. Allow location to use live mode."
              : "GPS unavailable. Try again.",
          );
          start(false);
        }
      },
      { enableHighAccuracy: true, timeout: 25000 },
    );
    return () => {
      active = false;
      navigator.geolocation.clearWatch(id);
    };
  }, [running]);
  const best =
    row?.side === "left" ? "right" : row?.side === "right" ? "left" : "either";
  return (
    <section className="card my-10">
      <h2>Live travel</h2>
      <p>
        While moving, pairs of GPS readings go to SunSeat to calculate
        direction. Live readings are not saved in journey history.
      </p>
      <button
        className="primary my-5"
        onClick={() => {
          start(!running);
          R(null);
          M("");
        }}
      >
        {running ? "Stop tracking" : "Start tracking"}
      </button>
      <p role="status">{msg}</p>
      {row && (
        <>
          <Bus best={best} row={row} />
          <h2>Choose {best} side</h2>Sun · {row.side} · Bearing{" "}
          {Math.round(row.bearing)}° · Elevation {Math.round(row.elevation)}°
        </>
      )}
    </section>
  );
}
