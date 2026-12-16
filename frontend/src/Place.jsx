import { useState, useRef } from "react";
import { Search, MapPin, Circle, LocateFixed } from "lucide-react";
import { api } from "./api";
export const cities = [
  ["Colombo", 79.8612, 6.9271],
  ["Kandy", 80.6337, 7.2906],
  ["Galle", 80.217, 6.053],
  ["Jaffna", 80.025, 9.661],
  ["Negombo", 79.835, 7.208],
  ["Matara", 80.548, 5.948],
  ["Ella", 81.046, 6.866],
  ["Nuwara Eliya", 80.77, 6.95],
  ["Anuradhapura", 80.403, 8.31],
  ["Trincomalee", 81.215, 8.588],
].map(([name, x, y]) => ({ name, point: [x, y] }));
export default function Place({ value, set, from, recent }) {
  const [open, show] = useState(false),
    [matches, list] = useState(null),
    [note, say] = useState("");
  const current = useRef(value);
  current.current = value;
  const label = from ? "From" : "To";
  const choices =
    matches ||
    [
      ...new Map(
        [...cities, ...recent]
          .filter((p) =>
            p.name.toLowerCase().includes(value.name.toLowerCase()),
          )
          .map((p) => [p.name, p]),
      ).values(),
    ].slice(0, 5);
  async function search() {
    if (value.name.trim().length < 2) return say("Enter at least two letters");
    say("Searching…");
    try {
      const data = await api("search?q=" + encodeURIComponent(value.name));
      if (current.current !== value) return;
      list(data);
      show(true);
      say(data.length ? "" : "No places found");
    } catch (e) {
      if (current.current === value) say(e.message);
    }
  }
  function choose(p) {
    set(p);
    show(false);
    say("");
    list(null);
  }
  function gps() {
    if (!navigator.geolocation) return say("Location unavailable");
    say("Locating…");
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) =>
        choose({
          name: "Current location",
          point: [c.longitude, c.latitude],
          gps: true,
        }),
      () => say("Location unavailable. Allow GPS or search instead."),
      { timeout: 12000 },
    );
  }
  return (
    <div
      className="place relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
    >
      <label htmlFor={label}>{label}</label>
      <div className="field">
        {from ? (
          <Circle size={17} color="#15966b" />
        ) : (
          <MapPin color="#eb7613" size={20} />
        )}
        <input
          id={label}
          placeholder="City or address"
          autoComplete="off"
          value={value.name}
          onFocus={(e) => {
            e.target.select();
            show(true);
            list(null);
          }}
          onChange={(e) => {
            set({ name: e.target.value });
            list(null);
            say("");
            show(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
            if (e.key === "Escape") show(false);
          }}
        />
        <button type="button" aria-label={"Search " + label} onClick={search}>
          <Search size={18} />
        </button>
        {from && (
          <button type="button" aria-label="Use current location" onClick={gps}>
            <LocateFixed size={19} />
          </button>
        )}
      </div>
      {open && (
        <div className="choices">
          {choices.map((p) => (
            <button type="button" key={p.name} onClick={() => choose(p)}>
              {p.name}
            </button>
          ))}
          <button type="button" onClick={search}>
            Search worldwide
          </button>
        </div>
      )}
      {note && <small role="status">{note}</small>}
    </div>
  );
}
