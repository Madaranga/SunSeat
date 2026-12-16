import { useEffect, useRef, useState } from "react";
import Bus from "./Bus";
import RouteMap from "./RouteMap";
import { api } from "./api";
const minutes = (s) =>
  s > 0 && s < 30 ? "<1 min" : Math.round(s / 60) + " min";
const local = (t) => t.slice(11, 16);
export default function Results({ analysis: { result: r, trip, title } }) {
  const ref = useRef(null),
    [compare, C] = useState(null),
    [weather, W] = useState("");
  useEffect(() => {
    ref.current.scrollIntoView({ behavior: "smooth" });
  }, []);
  async function times() {
    C("Comparing…");
    try {
      C(await api("compare", trip));
    } catch (e) {
      C(e.message);
    }
  }
  async function clouds() {
    W("Checking…");
    try {
      const d = await api(
        "weather?lat=" + trip.start[1] + "&lon=" + trip.start[0],
      );
      W(d.cloud_cover + "% cloud cover now at departure point · Open-Meteo");
    } catch (e) {
      W(e.message);
    }
  }
  const exposed =
    r.best === "left" ? "right" : r.best === "right" ? "left" : null;
  const row = exposed
    ? { side: exposed, angle: exposed === "right" ? 90 : 270 }
    : null;
  return (
    <div ref={ref} className="grid gap-5 my-6">
      <section className="card">
        <p>{title}</p>
        <h2>
          {r.best === "either"
            ? "Either side works"
            : "Sit on the " + r.best + " side"}
        </h2>
        <p>
          {(r.distance / 1000).toFixed(1)} km · {minutes(r.seconds)} ·{" "}
          {local(r.departure)} → {local(r.arrival)} on {r.arrival.slice(0, 10)}{" "}
          ({r.destination})
        </p>
        <div className="grid md:grid-cols-[240px_1fr] items-center">
          <div className="text-center">
            <Bus best={r.best} row={row} />
            <small>
              {exposed
                ? "More direct sun on the " + exposed + " over the whole trip"
                : r.percent.night === 100
                  ? "Sun below the horizon"
                  : "Equal exposure on both sides"}
            </small>
          </div>
          <div>
            <h3>Direct sunlight by travel time</h3>
            {Object.entries(r.percent).map(([k, v]) => (
              <div className="mt-3" key={k}>
                <div className="flex justify-between capitalize text-sm">
                  <span>{k}</span>
                  <span>
                    {minutes(r.duration[k])} · {v.toFixed(1)}%
                  </span>
                </div>
                <div className="track">
                  <div
                    style={{
                      width: v + "%",
                      background:
                        ["left", "right"].includes(k) && r.best !== "either"
                          ? k === r.best
                            ? "#14ac75"
                            : "#f7903b"
                          : "#91a3b2",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-5">
          {r.best === "either"
            ? "Both sides have equal expected exposure."
            : "The " +
              r.best +
              " windows face direct sun for about " +
              minutes(Math.abs(r.duration.left - r.duration.right)) +
              " less."}{" "}
          {r.provider} estimates driving time. Actual bus stops, clouds, trees,
          buildings, window tint and vehicle structure can change exposure.
        </p>
        <details>
          <summary>Weighted exposure score</summary>Left{" "}
          {r.score.left.toFixed(1)} / 100 · Right {r.score.right.toFixed(1)} /
          100. This estimates light projected onto vertical windows. Seat choice
          uses time alone.
        </details>
        <div className="flex gap-4 flex-wrap mt-5">
          <button onClick={times}>Compare ±1 hour</button>
          <button onClick={clouds}>Check current clouds</button>
        </div>
        <p>{weather}</p>
        {Array.isArray(compare)
          ? compare.map((t) => (
              <p key={t.departure}>
                {local(t.departure)} · {t.best} · Left{" "}
                {minutes(t.duration.left)}, right {minutes(t.duration.right)}
              </p>
            ))
          : compare}
      </section>
      <RouteMap data={r} />
    </div>
  );
}
