import { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Circle, Marker, useMap } from "react-leaflet";
import { divIcon } from "leaflet";
import { BusFront, Navigation2, Sun } from "lucide-react";

export default function TrackingLayer({ tracking, bounds }) {
  const map = useMap();
  const { point, heading, sun, accuracy, follow, pause, refocus } = tracking;
  const [lon, lat] = point;
  const riding = bounds.length > 0;
  const marker = useMemo(() => {
    const node = document.createElement("div");
    const icon = divIcon({ html: node, className: "gps-marker", iconSize: [40, 40] });
    return { node, icon };
  }, []);
  useEffect(() => {
    if (!follow && riding) map.fitBounds(bounds, { padding: [Math.min(96, map.getSize().x / 3), 96], maxZoom: 17 });
  }, [map, bounds, riding, refocus]); // Refit on trip change or explicit overview.
  useEffect(() => {
    if (follow) map.setView([lat, lon], map.getZoom() < 12 ? 16 : map.getZoom(), { animate: false });
  }, [map, follow, lat, lon, refocus]);
  useEffect(() => {
    map.on("dragstart", pause);
    return () => { map.off("dragstart", pause); };
  }, [map, pause]);

  return <>
    <Circle center={[lat, lon]} radius={accuracy} interactive={false}
      pathOptions={{color:"#1467e0", weight:1, fillOpacity:0.12}} />
    <Marker position={[lat, lon]} icon={marker.icon} interactive={false} zIndexOffset={900} />
    {createPortal(
      <div className="gps-symbol" data-bus={riding}>
        {sun?.elevation > 0 && (
          <div className="sun-ray" style={{transform: "rotate(" + sun.azimuth + "deg)"}}
            aria-label={"Sun at " + Math.round(sun.azimuth) + " degrees"}>
            <Sun size={32} />
          </div>
        )}
        {heading != null && (
          <div className="heading-ray" style={{transform: "rotate(" + heading + "deg)"}}
            aria-label={"Heading " + Math.round(heading) + " degrees"}>
            <Navigation2 fill="currentColor" size={24} />
          </div>
        )}
        {riding ? <BusFront className="ride-icon" size={36} />
          : heading == null && <div className="location-dot" />}
      </div>, marker.node)}
  </>;
}
