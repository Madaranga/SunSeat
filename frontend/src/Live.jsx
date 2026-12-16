import { Crosshair, Sun, Clock, Radio, ArrowUp, Activity } from "lucide-react";
import { useTravel } from "./useTravel";
import Bus from "./Bus";
import LiveMap from "./LiveMap";

function degrees(angle) {
  return angle == null ? "—" : (Math.round(angle) % 360) + "°";
}
function Metric({ icon, label, children }) {
  return (
    <div>
      <dt>
        {icon}
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}
function Compass({ bearing }) {
  return (
    <div className="travel-compass" aria-hidden="true">
      <span>N</span>
      <span>E</span>
      <span>S</span>
      <span>W</span>
      {bearing != null ? (
        <ArrowUp
          size={38}
          strokeWidth={3}
          style={{ transform: "rotate(" + bearing + "deg)" }}
        />
      ) : (
        <div>·</div>
      )}
    </div>
  );
}
export default function Live() {
  const {
    running,
    toggle,
    gps,
    motion,
    message,
    row,
    sun,
    point, course,
    accuracy,
    timestamp,
  } = useTravel();
  const best =
    row?.side === "left" ? "right" : row?.side === "right" ? "left" : "either";
  const direction = row
    ? ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
        Math.round(row.bearing / 45) % 8
      ]
    : "";
  return (
    <section className="card my-8 travel">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 style={{ margin: 0 }}>Live travel</h2>
        <span className="gps-pill" data-good={gps === "Connected"}>
          <Radio size={16} />
          GPS · {gps}
        </span>
      </div>
      {!running && (
        <p className="mt-4">
          See which side gets less sun as you travel. SunSeat sends location
          readings to its API for solar and direction calculations while
          tracking. Start tracking, then tap “Get into a bus?” to plan from your position.
          Live locations and bus destinations stay out of journey history.
        </p>
      )}
      <button className="primary my-5" onClick={toggle}>
        {running ? "Stop tracking" : "Start tracking"}
      </button>
      <div role="status" className="travel-note">
        {message ||
          (row && (
            <>
              <span className="ride-kicker">Right now</span><strong>Choose {best} side</strong>
              {row.side === "night"
                ? "The sun is below the horizon."
                : "Sun from the " + row.side + "."}
            </>
          ))}
      </div>
      {running && (
        <>
          <LiveMap point={point} accuracy={accuracy} row={row} sun={sun} course={course} />
          <div className="travel-grid">
            <div className="travel-dial">
              <Compass bearing={row?.bearing} />
              <div>
                Travel bearing
                <strong>
                  {degrees(row?.bearing)} {direction}
                </strong>
              </div>
            </div>
            <dl>
              <Metric icon={<Crosshair />} label="GPS accuracy">
                {Number.isFinite(accuracy)
                  ? "±" + Math.ceil(accuracy) + " m"
                  : "—"}
              </Metric>
              <Metric icon={<Activity />} label="Movement">
                {motion}
              </Metric>
              <Metric icon={<Sun />} label="Solar azimuth">
                {degrees(sun?.azimuth)}
              </Metric>
              <Metric icon={<Sun />} label="Elevation">
                {sun ? sun.elevation.toFixed(1) + "°" : "—"}
              </Metric>
            </dl>
          </div>
          <small className="flex items-center gap-2">
            <Clock size={15} />
            Last updated{" "}
            {timestamp ? new Date(timestamp).toLocaleTimeString() : "—"}
          </small>
          {row && <Bus row={row} best={best} />}
          <small>
            Seat advice follows GPS movement. The optional phone compass only
            affects the map arrow while waiting for a travel bearing.
          </small>
        </>
      )}
    </section>
  );
}
