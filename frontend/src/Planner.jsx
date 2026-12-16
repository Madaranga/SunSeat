import { useState, useEffect } from "react";
import {
  ArrowRight,
  ArrowLeftRight,
  LoaderCircle,
  History,
} from "lucide-react";
import { api } from "./api";
import Place, { cities } from "./Place";
function localNow(timeZone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const { year, month, day, hour, minute } = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return { date: [year, month, day].join("-"), time: hour + ":" + minute };
}
export default function Planner({ onResult }) {
  const [a, A] = useState({ name: "", initial: true }),
    [b, B] = useState(cities[1]);
  const [chosenDate, D] = useState(null),
    [chosenTime, T] = useState(null);
  const [clock, refresh] = useState(0);
  useEffect(() => {
    if (chosenTime !== null || chosenDate !== null) return;
    const timer = setTimeout(
      () => refresh(clock + 1),
      60000 - (Date.now() % 60000),
    );
    return () => clearTimeout(timer);
  }, [clock, chosenTime, chosenDate]);
  const now = localNow(a.timezone);
  const date = chosenDate ?? now.date,
    time = chosenTime ?? now.time;
  function setDate(v) {
    D(v);
    T(time);
  }
  function setTime(v) {
    T(v);
    D(date);
  }
  const [recent, save] = useState(() => {
    try {
      return JSON.parse(localStorage.trips || "[]");
    } catch {
      return [];
    }
  });
  const [busy, wait] = useState(false),
    [error, warn] = useState("");
  async function submit(e) {
    e.preventDefault();
    warn("");
    const resolve = (p) =>
      p.point
        ? p
        : cities.find(
            (c) => c.name.toLowerCase() === p.name.trim().toLowerCase(),
          );
    const start = resolve(a),
      end = resolve(b);
    if (!start || !end)
      return warn(
        "Select each place from the suggestions or use the search icon.",
      );
    if (String(start.point) === String(end.point))
      return warn("Choose two different locations.");
    const trip = {
      start: start.point,
      end: end.point,
      departure: date + "T" + time,
    };
    wait(true);
    onResult(null);
    try {
      const result = await api("analysis", trip);
      onResult({ result, trip, title: start.name + " → " + end.name });
      if (!start.gps && !end.gps) {
        const next = [
          [start, end],
          ...recent.filter(
            ([x, y]) => x.name !== start.name || y.name !== end.name,
          ),
        ].slice(0, 4);
        save(next);
        try {
          localStorage.trips = JSON.stringify(next);
        } catch {
          warn("History could not be saved on this device.");
        }
      }
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <form className="card" onSubmit={submit}>
        <h2>Plan your journey</h2>
        <fieldset disabled={busy}>
          <div className="locations grid items-end gap-2">
            <Place value={a} set={A} from recent={recent.flat()} />
            <button
              type="button"
              className="swap"
              aria-label="Reverse journey"
              onClick={() => {
                A(b);
                B(a);
              }}
            >
              <ArrowLeftRight size={18} />
            </button>
            <Place value={b} set={B} recent={recent.flat()} />
          </div>
          <div className="dates grid gap-4 mt-5">
            <label>
              Departure date
              <input
                className="field"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <label>
              Departure time
              <input
                className="field"
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </label>
            <button className="primary">
              {busy ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  Analyzing…
                </>
              ) : (
                <>
                  Find my seat <ArrowRight size={19} />
                </>
              )}
            </button>
          </div>
        </fieldset>
        <small>
          Local time at your starting point
          {a.timezone ? " · " + a.timezone : " (device time)"}.
        </small>
        {error && <p role="alert">{error}</p>}
      </form>
      {!!recent.length && (
        <div className="flex gap-3 items-center flex-wrap my-4 text-sm">
          <History size={16} />
          Recent{" "}
          {recent.map(([x, y]) => (
            <button
              key={x.name + y.name}
              onClick={() => {
                A(x);
                B(y);
              }}
            >
              {x.name.split(",")[0]} → {y.name.split(",")[0]}
            </button>
          ))}
          <button
            onClick={() => {
              save([]);
              localStorage.removeItem("trips");
            }}
          >
            Clear
          </button>
        </div>
      )}
    </>
  );
}
