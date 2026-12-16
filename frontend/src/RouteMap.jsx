import {
  MapContainer,
  TileLayer,
  Polyline,
  Popup,
  CircleMarker,
} from "react-leaflet";
import { useMemo } from "react";
import TrackingLayer from "./TrackingLayer";
const colors = {
  left: "#a143bc",
  right: "#e36b13",
  front: "#2278ca",
  rear: "#ab8011",
  night: "#394153",
};
const flip = ([x, y]) => [y, x];
export default function RouteMap({ data, tracking }) {
  const { lines, bounds } = useMemo(() => {
    const lines = [],
      bounds = [];
    for (const row of data?.segments ?? []) {
      let line = lines.at(-1);
      if (!line || line.side !== row.side || line.points.length > 25) {
        line = { ...row, points: [flip(row.path[0])] };
        lines.push(line);
      }
      line.points.push(flip(row.path[1]));
      bounds.push(...row.path.map(flip));
    }
    return { lines, bounds };
  }, [data]);
  return (
    <section className={tracking ? "map-panel" : "card"}>
      {!tracking && <h2>Sunlight along your route</h2>}
      <MapContainer
        bounds={data ? bounds : undefined}
        center={data ? undefined : flip(tracking.point)}
        zoom={data ? undefined : 16}
        preferCanvas={false}
        boundsOptions={{ padding: [24, 24] }}
        style={{ height: 365, borderRadius: 16 }}
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {lines.map((l, i) => (
          <Polyline
            key={i}
            positions={l.points}
            pathOptions={{ color: colors[l.side], weight: tracking ? 7 : 6 }}
          >
            <Popup>
              {l.side === "night" ? "Below horizon" : "Sun from " + l.side} ·{" "}
              {new Date(l.at).toLocaleTimeString([], { timeZone: data.origin })}{" "}
              ({data.origin})<br />
              First sample · Azimuth {Math.round(l.azimuth)}° · Elevation{" "}
              {Math.round(l.elevation)}° · Bearing {Math.round(l.bearing)}°
            </Popup>
          </Polyline>
        ))}
        {data && [bounds[0], bounds.at(-1)].map((p, i) => (
          <CircleMarker
            key={i}
            center={p}
            radius={9}
            pathOptions={{
              color: "#fff",
              fillColor: i ? "#db6300" : "#00855c",
              fillOpacity: 1,
            }}
          >
            <Popup>{i ? "Destination" : "Start"}</Popup>
          </CircleMarker>
        ))}
        {tracking?.point && <TrackingLayer tracking={tracking} bounds={bounds} />}
      </MapContainer>
      {data && <>
      <div className="flex flex-wrap gap-4 mt-4 capitalize text-sm">
        {Object.entries(colors).map(([k, c]) => (
          <span key={k}>
            <b style={{ color: c }}>●</b> {k}
          </span>
        ))}
      </div>
      <small>
        Tap a colored section for its first sample. Night means the sun is below
        the horizon.
      </small>
    </>}
    </section>
  );
}
