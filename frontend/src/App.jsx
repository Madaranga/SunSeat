import { useState } from "react";
import { BusFront, Sun, Moon, Radio, Route, Armchair } from "lucide-react";
import Planner from "./Planner";
import Results from "./Results";
import Live from "./Live";
export default function App() {
  const [page, P] = useState("Plan journey"),
    [data, D] = useState(null),
    [dark, T] = useState(localStorage.theme === "dark");
  return (
    <div className={dark ? "app dark" : "app"}>
      <header>
        <div className="wrap flex items-center justify-between">
          <button
            className="brand flex items-center gap-2"
            onClick={() => P("Plan journey")}
          >
            <span>
              <BusFront size={25} />
            </span>
            SunSeat
          </button>
          <nav className="flex">
            {["Plan journey", "Live travel", "How it works"].map((p) => (
              <button key={p} aria-pressed={page === p} onClick={() => P(p)}>
                {p === "Live travel" && <Radio size={17} />}
                {p}
              </button>
            ))}
          </nav>
          <button
            aria-label="Toggle theme"
            className="theme"
            onClick={() => {
              T(!dark);
              localStorage.theme = dark ? "light" : "dark";
            }}
          >
            {dark ? <Sun /> : <Moon size={20} />}
          </button>
        </div>
      </header>
      <main className="wrap">
        {page === "Plan journey" ? (
          <>
            <div className="hero">
              <div>
                <h1>
                  Find the <em>shady side</em>
                  <br />
                  of your bus.
                </h1>
                <p>
                  Plan your ride and see which side gets less sun, from the
                  first stop to the last.
                </p>
              </div>
              <img
                src="/hills.svg"
                alt="Yellow bus winding through palm-covered hills"
              />
            </div>
            <Planner onResult={D} />
            {data && <Results analysis={data} />}
          </>
        ) : page === "Live travel" ? (
          <Live />
        ) : (
          <section className="card my-10">
            <h2>How SunSeat works</h2>
            <h3>
              <Route /> Choose a journey
            </h3>
            <p>
              Type a city, street or landmark and tap a suggestion, or search worldwide. Enter the date and time at
              your starting point. SunSeat estimates a driving route, which can
              differ from your bus line.
            </p>
            <h3>
              <Sun /> Follow the sun
            </h3>
            <p>
              We calculate the direction of the road and the sun at timed
              points. Sunlight within 15° of straight ahead or behind is counted
              separately. Below the horizon, neither side gets direct sun.
            </p>
            <h3>
              <Armchair /> Choose a seat
            </h3>
            <p>
              Face the front of the bus. Green marks the side with fewer minutes
              of direct sunlight. Tap the map to see where conditions change.
              Trees, clouds, buildings and window tint can change what you
              experience. Shade is never guaranteed.
            </p>
            <h3>Location privacy</h3>
            <p>
              The planner asks for your current location once when it opens. You
              can decline and type a starting point. After a pause, three or more characters go to Photon for suggestions.
              Worldwide searches go to Nominatim, endpoints to the routing provider, map areas to
              OpenStreetMap and optional cloud requests to Open-Meteo. Selected
              places and recent named trips stay in this browser until you
              clear history. Live GPS stops
              when you leave Live travel.
            </p>
          </section>
        )}
        <footer>
          SunSeat · Estimates only. Shade is not guaranteed. &nbsp;{" "}
          <a href="https://www.openstreetmap.org/copyright">
            © OpenStreetMap contributors
          </a>
        </footer>
      </main>
    </div>
  );
}
