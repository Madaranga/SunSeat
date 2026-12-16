import { useEffect, useRef, useState } from "react";
import { BusFront, LocateFixed, Map, Navigation2, Sun, X } from "lucide-react";
import Place, { cities } from "./Place";
import RouteMap from "./RouteMap";
import { api } from "./api";

function destinations() {
  try {
    const saved = JSON.parse(localStorage.getItem("sunseat.places") || "[]");
    const named = JSON.parse(localStorage.getItem("trips") || "[]").flat();
    return [...new Map([...cities, ...named.reverse(), ...saved.reverse()]
      .filter(p => p?.point && !p.gps && p.name)
      .map(p => [p.name, p])).values()].reverse();
  } catch {
    return cities;
  }
}

function useCompass() {
  const [heading, setHeading] = useState(null);
  const [note, setNote] = useState("");
  const [enabled, enable] = useState(false);
  async function start() {
    try {
      const sensor = window.DeviceOrientationEvent;
      if (!sensor || (sensor.requestPermission &&
        (await sensor.requestPermission(true)) !== "granted")) {
        setNote("Compass unavailable. Move to get GPS direction.");
        return;
      }
      enable(true);
      setNote("Waiting for compass. Hold your phone flat.");
    } catch {
      setNote("Compass unavailable. Move to get GPS direction.");
    }
  }
  useEffect(() => {
    if (!enabled) return;
    let expiry;
    function read(e) {
      const angle = Number.isFinite(e.webkitCompassHeading)
        ? e.webkitCompassHeading
        : e.absolute && Number.isFinite(e.alpha) ? 360 - e.alpha : null;
      if (angle == null) return;
      setHeading((360 + Math.round(angle + (window.screen.orientation?.angle ?? 0))) % 360);
      setNote("");
      clearTimeout(expiry);
      expiry = setTimeout(() => {
        setHeading(null);
        setNote("Compass signal lost. Move to get GPS direction.");
      }, 10000);
    }
    window.addEventListener("deviceorientationabsolute", read);
    window.addEventListener("deviceorientation", read);
    return () => {
      clearTimeout(expiry);
      window.removeEventListener("deviceorientationabsolute", read);
      window.removeEventListener("deviceorientation", read);
    };
  }, [enabled]);
  return { heading, note, start, enabled };
}

const minutes = seconds => Math.round(seconds / 60) + " min";

function RideSummary({ ride }) {
  const { data, name } = ride;
  const { duration, percent } = data;
  return <div className="ride-summary">
    <div className="ride-kicker">Whole trip · {name}</div>
    <strong>{data.best === "either" ? "Either side works" : "Sit on the " + data.best + " side"}</strong>
    <p>{(data.distance / 1000).toFixed(1)} km · {minutes(data.seconds)} · Arrive {data.arrival.slice(11,16)} ({data.destination})</p>
    <div className="ride-sides">
      {["left","right"].map(s => <div key={s} data-seat={data.best === "either" ? "tie" : s === data.best ? "best" : "sun"}>
        <b>{s} window</b>
        <span>{minutes(duration[s])} sun · {Math.round(percent[s])}%</span>
      </div>)}
    </div>
    <small>{percent.night === 100 ? "Sun below the horizon for this trip." : data.best === "either" ? "Both sides have equal exposure." :
      "Green means less side sunlight. Conditions can change at each turn."}{" "}
      {data.provider} driving estimate from boarding. Your bus may take another route.</small>
  </div>;
}

export default function LiveMap({ point, accuracy, row, sun, course }) {
  const [destination, select] = useState({ name: "" });
  const [suggestions] = useState(destinations);
  const [editing, edit] = useState(false);
  const [ride, setRide] = useState(null);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [follow, setFollow] = useState(true);
  const [refocus, center] = useState(0);
  const request = useRef(null);
  const compass = useCompass();
  useEffect(() => () => request.current?.abort(), []);
  function focus(followMe) {
    setFollow(followMe);
    center(x => x + 1);
  }
  function cancel() {
    request.current?.abort();
    request.current = null;
    wait(false);
    warn("");
    edit(false);
  }
  async function board() {
    if (!point || !destination.point) return;
    const controller = new AbortController();
    request.current = controller;
    wait(true);
    warn("");
    try {
      const data = await api("ride", { start: point, end: destination.point },
        AbortSignal.any([controller.signal, AbortSignal.timeout(55000)]));
      if (controller.signal.aborted) return;
      if (!data.segments?.length) throw Error("No timed road found. Try another destination.");
      setRide({ name: destination.name, data });
      edit(false);
      focus(false);
    } catch (e) {
      if (!controller.signal.aborted)
        warn(e.name === "TimeoutError" ? "Route timed out. Please retry." : e.message);
    } finally {
      if (request.current === controller) wait(false);
    }
  }
  const movement = row?.bearing ?? course;
  const heading = movement ?? (ride ? null : compass.heading);
  const planned = ride?.data.segments[0].bearing;
  const atStart = ride && point && ride.data.segments[0].path[0];
  const nearStart = atStart && Math.hypot(point[0]-atStart[0],point[1]-atStart[1]) < 0.001;
  const arrow = heading ?? (nearStart ? planned : null);
  const source = movement != null ? "GPS course" : ride ? "Planned departure" : "Phone compass";

  return <div className="live-map">
    {!editing && !ride && <button className="board-action" onClick={() => edit(true)}>
      <BusFront size={21} /> Get into a bus?
    </button>}
    {editing && <div className="boarding">
      <div className="flex justify-between items-center">
        <h3>Where are you going?</h3>
        <button aria-label="Cancel destination" onClick={cancel}><X /></button>
      </div>
      <fieldset disabled={busy}>
        <Place value={destination} set={select} recent={suggestions} />
        <button className="primary" disabled={!point || !destination.point} onClick={board}>
          <BusFront size={20} /> {busy ? "Finding your route…" : "Start bus trip"}
        </button>
      </fieldset>
      <small>{point ? "Starting at your GPS position now. Select a destination from the list."
        : "Waiting for a reliable location before starting the trip."}</small>
      {error && <p role="alert">{error}</p>}
    </div>}
    {ride && <>
      <RideSummary ride={ride} />
      <div className="map-actions">
        <button onClick={() => { cancel(); select({name:""}); edit(true); }}>Change destination</button>
        <button onClick={() => { cancel(); setRide(null); select({name:""}); focus(true); }}>End bus trip</button>
      </div>
    </>}
    {(point || ride) && <>
      <div className="map-actions">
        <button aria-pressed={follow} disabled={!point} onClick={() => focus(true)}>
          <LocateFixed size={17}/> Follow me
        </button>
        {ride ? <button onClick={() => focus(false)}><Map size={17}/> Full route</button>
          : !compass.enabled && <button onClick={compass.start}><Navigation2 size={16}/> Enable compass</button>}
      </div>
      {point && <div className="map-caption">
        <span><Navigation2 size={16}/>{arrow == null ? "Waiting for direction" : source + " · " + Math.round(arrow) % 360 + "°"}</span>
        <span><Sun size={17}/>{!sun ? "Locating sun…" : sun.elevation > 0 ?
          "Sun · " + Math.round(sun.azimuth) % 360 + "°" : "Sun below horizon"}</span>
      </div>}
      {!ride && compass.note && <small>{compass.note}</small>}
      <RouteMap key={ride ? "ride" : "gps"} data={ride?.data}
        tracking={{ point, accuracy, sun, heading: arrow, follow, refocus, pause: () => setFollow(false) }} />
      <small>North is up. The blue arrow shows direction. {sun?.elevation > 0 && "The gold ray points toward the sun."} {ride && "Drag the time slider to check the journey. The marker stays live."}</small>
    </>}
  </div>;
}
