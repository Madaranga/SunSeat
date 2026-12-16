import { useState, useRef, useEffect } from "react";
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
].map(([name, x, y]) => ({ name, point: [x, y], timezone: "Asia/Colombo" }));
// A stable sort preserves recency within each group.
function sriLankaFirst(a, b) {
  return Number(b.timezone === "Asia/Colombo") - Number(a.timezone === "Asia/Colombo");
}

export default function Place({ value, set, from, recent, remember }) {
  const [open, show] = useState(false),
    [matches, list] = useState(null),
    [note, say] = useState("");
  const root = useRef(null),
    searching = useRef(false),
    request = useRef(0);
  const current = useRef(value);
  current.current = value;
  useEffect(() => {
    function outside(e) {
      if (!root.current?.contains(e.target)) {
        show(false);
        if (searching.current) {
          request.current++;
          say("");
          searching.current = false;
        }
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      request.current++;
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  useEffect(() => {
    if (!value.editing) show(false);
    list(null);
    say("");
    request.current++;
    searching.current = false;
  }, [value]);
  useEffect(() => {
    if (from && value.initial) gps();
  }, []);
  const label = from ? "From" : "To";
  const prefix = value.name.trim().toLowerCase();
  const choices = matches ?? recent
    .filter((p) => p.name.trim().toLowerCase().startsWith(prefix))
    .sort(sriLankaFirst)
    .slice(0, 5);
  async function search() {
    if (value.name.trim().length < 2) return say("Enter at least two letters");
    const id = ++request.current;
    searching.current = true;
    say("Searching…");
    try {
      const data = await api("search?q=" + encodeURIComponent(value.name));
      if (current.current !== value || id !== request.current) return;
      list([...data].sort(sriLankaFirst));
      show(true);
      say(data.length ? "" : "No places found");
    } catch (e) {
      if (current.current === value && id === request.current) say(e.message);
    } finally {
      if (id === request.current && root.current) searching.current = false;
    }
  }
  function choose(p) {
    request.current++;
    set(p);
    if (!p.gps) remember(p);
    show(false);
    say("");
    list(null);
  }
  function gps() {
    const id = ++request.current;
    searching.current = false;
    show(false);
    if (!navigator.geolocation?.getCurrentPosition)
      return say("Location unavailable. Search for a starting point.");
    say("Locating…");
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) =>
        id === request.current &&
        current.current === value &&
        choose({
          name: "Current location",
          point: [c.longitude, c.latitude],
          gps: true,
        }),
      () =>
        id === request.current &&
        current.current === value &&
        say("Location unavailable. Allow GPS or search instead."),
      { timeout: 12000 },
    );
  }
  return (
    <div className="place relative" ref={root}>
      <label htmlFor={label}>{label}</label>
      <div className="field">
        {from ? (
          <Circle size={17} color="#15966b" />
        ) : (
          <MapPin color="#eb7613" size={20} />
        )}
        <input
          id={label}
          placeholder={
            from && note === "Locating…" ? "Locating…" : "City or address"
          }
          autoComplete="off"
          value={value.name}
          onFocus={(e) => {
            e.target.select();
            show(true);
          }}
          onChange={(e) => {
            request.current++;
            set({ name: e.target.value, editing: true });
            list(null);
            say("");
            show(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
            if (e.key === "Escape") {
              request.current++;
              say("");
              show(false);
            }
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
          {choices.map((p, i) => (
            <button type="button" key={i + p.name} onClick={() => choose(p)}>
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
