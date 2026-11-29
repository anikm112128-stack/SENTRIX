import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Bell,
  Camera,
  CheckCircle2,
  Clock3,
  Eye,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Users,
  Video,
  Wifi,
  X,
} from "lucide-react";
import "./style.css";

// Vite replaces this value during the frontend build. Keep the local URL as
// the default so the project still runs with the documented Docker setup.
const API_BASE = (import.meta.env.VITE_API_BASE || "http://localhost:8080")
  .replace(/\/+$/, "");

const DEMO_EVENTS = [
  {
    id: "EV-1048",
    cameraId: "ENTRANCE-01",
    sessionId: "S-8F21A",
    eventType: "ENTRY",
    observedItems: ["backpack"],
    source: "DEMO",
    createdAt: new Date(Date.now() - 2 * 60000).toISOString(),
  },
  {
    id: "EV-1047",
    cameraId: "ENTRANCE-01",
    sessionId: "S-8F219",
    eventType: "ENTRY",
    observedItems: ["handbag", "shopping_bag"],
    source: "DEMO",
    createdAt: new Date(Date.now() - 6 * 60000).toISOString(),
  },
  {
    id: "EV-1046",
    cameraId: "NORTH-GATE",
    sessionId: "S-8F218",
    eventType: "EXIT",
    observedItems: ["backpack"],
    source: "DEMO",
    createdAt: new Date(Date.now() - 11 * 60000).toISOString(),
  },
  {
    id: "EV-1045",
    cameraId: "ENTRANCE-02",
    sessionId: "S-8F217",
    eventType: "ENTRY",
    observedItems: ["suitcase"],
    source: "DEMO",
    createdAt: new Date(Date.now() - 18 * 60000).toISOString(),
  },
];

const CAMERAS = [
  "ENTRANCE-01",
  "ENTRANCE-02",
  "NORTH-GATE",
  "WEST-LOBBY",
];

function formatTimeAgo(value) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "Unknown time";

  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes === 1) return "1 min ago";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours === 1) return "1 hr ago";
  if (hours < 24) return `${hours} hrs ago`;
  return new Date(timestamp).toLocaleDateString();
}

function isToday(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return false;

  const today = new Date();
  return date.getFullYear() === today.getFullYear()
    && date.getMonth() === today.getMonth()
    && date.getDate() === today.getDate();
}

function App() {
  const [events, setEvents] = useState([]);
  const [status, setStatus] = useState("checking");
  const [section, setSection] = useState("Overview");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");

  async function refresh() {
    try {
      const response = await fetch(`${API_BASE}/api/events?limit=100`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        throw new Error(`Event service returned ${response.status}`);
      }

      const data = await response.json();
      if (!Array.isArray(data)) {
        throw new Error("Event service returned an unexpected response.");
      }

      // An empty database is a real empty state, not a reason to show sample
      // rows. Sample rows are used only when the API cannot be reached.
      setEvents(data);
      setStatus("connected");
    } catch {
      setEvents((current) => current.length ? current : DEMO_EVENTS);
      setStatus("demo");
    }
  }

  useEffect(() => {
    refresh();
    const intervalId = window.setInterval(refresh, 15000);
    return () => window.clearInterval(intervalId);
  }, []);

  async function simulateEntry() {
    const itemOptions = [
      ["backpack"],
      ["handbag"],
      ["shopping_bag"],
      ["backpack", "handbag"],
      [],
    ];
    const observedItems = itemOptions[
      Math.floor(Math.random() * itemOptions.length)
    ];
    const payload = {
      cameraId: "ENTRANCE-01",
      sessionId: `S-${Math.random().toString(16).slice(2, 7).toUpperCase()}`,
      eventType: "ENTRY",
      observedItems,
      source: "DEMO",
    };

    try {
      const response = await fetch(`${API_BASE}/api/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        throw new Error(`Event service returned ${response.status}`);
      }

      await refresh();
      setMessage("Demo event saved to the event service.");
    } catch {
      setEvents((current) => [
        {
          ...payload,
          id: `LOCAL-${Date.now()}`,
          createdAt: new Date().toISOString(),
        },
        ...current,
      ]);
      setMessage("Event added in this browser only. It has not been saved to the database.");
    }

    window.setTimeout(() => setMessage(""), 4000);
  }

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return events;

    return events.filter((event) => [
      event.id,
      event.cameraId,
      event.sessionId,
      event.eventType,
      event.source,
      ...(event.observedItems || []),
    ].join(" ").toLowerCase().includes(query));
  }, [events, search]);

  const todayEvents = events.filter((event) => isToday(event.createdAt));
  const entriesToday = todayEvents.filter(
    (event) => event.eventType === "ENTRY",
  ).length;
  const itemTagsToday = todayEvents.reduce(
    (total, event) => total + (event.observedItems || []).length,
    0,
  );

  const dateLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Eye /></div>
          <div>
            <b>SENTRIX</b>
            <small>RETAIL INTELLIGENCE</small>
          </div>
        </div>
        <label>WORKSPACE</label>
        {["Overview", "Cameras", "Event log"].map((name, index) => (
          <button
            key={name}
            onClick={() => setSection(name)}
            className={`nav ${section === name ? "selected" : ""}`}
          >
            {index === 0 ? <LayoutDashboard /> : index === 1 ? <Video /> : <Activity />}
            {name}
          </button>
        ))}
        <div className="side-bottom">
          <div className="privacy">
            <ShieldCheck />
            <div>
              <b>Privacy-first mode</b>
              <small>No face recognition or identity matching</small>
            </div>
          </div>
          <div className="user">
            <div className="avatar">AM</div>
            <div>
              <b>Mall Operations</b>
              <small>Administrator demo</small>
            </div>
          </div>
        </div>
      </aside>

      <main>
        <header>
          <span>Workspace　/　<b>{section}</b></span>
          <div className="head-right">
            <span className="demo-label">● DEMO ENVIRONMENT</span>
            <Bell size={17} />
            <div className="avatar">AM</div>
          </div>
        </header>

        <div className="content">
          <div className="heading">
            <div>
              <small className="overline">{dateLabel.toUpperCase()}</small>
              <h1>{section === "Overview" ? "Mall overview" : section}</h1>
              <p>A clear view of entrance activity and visible-item observations.</p>
            </div>
            <div className="actions">
              <button className="secondary" onClick={refresh}>
                <RefreshCw size={15} /> Refresh
              </button>
              <button className="primary" onClick={simulateEntry}>
                <Plus size={16} /> Simulate entry
              </button>
            </div>
          </div>

          <div className="status">
            <span className={status === "connected" ? "green-dot" : "amber-dot"} />
            <b>
              {status === "connected"
                ? "Java API connected"
                : status === "demo"
                  ? "Demo data shown · API unavailable"
                  : "Connecting to API"}
            </b>
            <span>·</span>
            <span>{CAMERAS.length} camera slots configured</span>
            <span className="push"><Wifi size={14} /> Local prototype</span>
          </div>

          {message && (
            <div className="notice">
              <CheckCircle2 size={16} />
              {message}
              <button onClick={() => setMessage("")} aria-label="Dismiss message">
                <X size={15} />
              </button>
            </div>
          )}

          {section === "Cameras" ? (
            <div className="camera-grid">
              {CAMERAS.map((camera, index) => (
                <article className="panel camera-card" key={camera}>
                  <div className="preview">
                    <Camera size={32} />
                    <small>DEMO FEED · NO LIVE VIDEO</small>
                    <b>CAM 0{index + 1}</b>
                    <i />
                  </div>
                  <div className="camera-info">
                    <div>
                      <b>{camera}</b>
                      <small>Virtual entrance boundary {index + 1}</small>
                    </div>
                    <span>● Demo</span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <>
              <div className="stats">
                {[
                  [Users, "Entries today", String(entriesToday), "From recorded events"],
                  [ShoppingBag, "Visible item tags", String(itemTagsToday), "From recorded events"],
                  [Camera, "Camera slots", String(CAMERAS.length), "Configured demo slots"],
                  [Activity, "Events today", String(todayEvents.length), "From recorded events"],
                ].map(([Icon, title, value, note]) => (
                  <article className="panel stat" key={title}>
                    <div>
                      <span>{title}</span>
                      <i><Icon size={18} /></i>
                    </div>
                    <strong>{value}</strong>
                    <small className="stat-note">{note}</small>
                  </article>
                ))}
              </div>

              <div className="middle">
                <section className="panel chart-panel">
                  <div className="panel-title">
                    <div>
                      <b>Entrance activity</b>
                      <small>Illustrative example, not measured traffic</small>
                    </div>
                    <span className="today">Sample trend</span>
                  </div>
                  <div className="chart">
                    <div className="y-axis">
                      <span>80</span><span>60</span><span>40</span><span>20</span><span>0</span>
                    </div>
                    <div className="plot">
                      <div className="grid-lines">
                        <i /><i /><i /><i /><i />
                      </div>
                      <svg
                        viewBox="0 0 700 200"
                        preserveAspectRatio="none"
                        role="img"
                        aria-label="Illustrative sample activity trend"
                      >
                        <defs>
                          <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0" stopColor="#5597ff" stopOpacity=".28" />
                            <stop offset="1" stopColor="#5597ff" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M0 165 C40 150 45 155 80 135 S120 145 150 112 S205 130 230 105 S280 120 310 80 S365 115 390 90 S440 95 465 65 S520 92 545 55 S600 75 625 38 S670 52 700 25 L700 200 L0 200Z"
                          fill="url(#area)"
                        />
                        <path
                          d="M0 165 C40 150 45 155 80 135 S120 145 150 112 S205 130 230 105 S280 120 310 80 S365 115 390 90 S440 95 465 65 S520 92 545 55 S600 75 625 38 S670 52 700 25"
                          fill="none"
                          stroke="#609cff"
                          strokeWidth="3"
                        />
                      </svg>
                      <div className="x-axis">
                        <span>9 AM</span><span>11 AM</span><span>1 PM</span>
                        <span>3 PM</span><span>5 PM</span><span>7 PM</span><span>9 PM</span>
                      </div>
                    </div>
                  </div>
                  <div className="chart-note">
                    <span>● Sample activity curve</span>
                    <small>Live charting is not connected yet</small>
                  </div>
                </section>

                <section className="panel camera-list">
                  <div className="panel-title">
                    <div>
                      <b>Camera status</b>
                      <small>Configured monitoring points</small>
                    </div>
                    <button onClick={() => setSection("Cameras")}>View all</button>
                  </div>
                  {CAMERAS.map((camera, index) => (
                    <div className="camera-row" key={camera}>
                      <span className="cam-icon"><Camera size={17} /></span>
                      <div>
                        <b>{camera}</b>
                        <small>{index < 2 ? "Main entrance" : "Public access zone"}</small>
                      </div>
                      <span className="demo-state">● Demo</span>
                    </div>
                  ))}
                </section>
              </div>

              <section className="panel events">
                <div className="panel-title">
                  <div>
                    <b>{section === "Event log" ? "All events" : "Recent events"}</b>
                    <small>Latest anonymous entrance observations</small>
                  </div>
                  <div className="event-tools">
                    <div className="search">
                      <Search size={15} />
                      <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search events"
                        aria-label="Search events"
                      />
                    </div>
                    {section !== "Event log" && (
                      <button onClick={() => setSection("Event log")}>
                        View event log
                      </button>
                    )}
                  </div>
                </div>
                <EventTable
                  events={section === "Event log"
                    ? filteredEvents
                    : filteredEvents.slice(0, 5)}
                />
              </section>
            </>
          )}

          <footer>
            <span>SENTRIX AI · PROTOTYPE 0.2</span>
            <span><ShieldCheck size={13} /> Anonymous analytics · Demo data clearly labelled</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

function EventTable({ events }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>EVENT</th>
            <th>CAMERA</th>
            <th>ANONYMOUS SESSION</th>
            <th>OBSERVED ITEMS</th>
            <th>TYPE</th>
            <th>TIME</th>
          </tr>
        </thead>
        <tbody>
          {events.length ? events.map((event) => (
            <tr key={event.id}>
              <td className="id">{event.id}</td>
              <td>{event.cameraId}</td>
              <td><code>{event.sessionId}</code></td>
              <td>
                {(event.observedItems || []).length
                  ? event.observedItems.map((item, index) => (
                    <span className="tag" key={`${item}-${index}`}>
                      {item.replaceAll("_", " ")}
                    </span>
                  ))
                  : <span className="muted">No visible item tagged</span>}
              </td>
              <td>
                <span className={`event-type ${(event.eventType || "").toLowerCase()}`}>
                  {event.eventType || "UNKNOWN"}
                </span>
              </td>
              <td><Clock3 size={13} /> {formatTimeAgo(event.createdAt)}</td>
            </tr>
          )) : (
            <tr>
              <td colSpan="6" className="empty">No matching events yet.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
