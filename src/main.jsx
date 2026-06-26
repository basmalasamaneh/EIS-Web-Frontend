import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Ambulance,
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FileText,
  Languages,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Plus,
  RadioTower,
  Search,
  ShieldCheck,
  Siren,
  Sun,
  UserRoundCog,
  Users,
  X
} from "lucide-react";
import {
  HOSPITALS,
  INCIDENTS,
  ROLE_PERMISSIONS,
  SERVICE_UNITS,
  STAFF,
  translations
} from "./systemData";
import "./styles.css";
import { authLogin, authRegister, getReports, setToken } from "./api";

const navItems = [
  { id: "dashboard", icon: LayoutDashboard },
  { id: "incidents", icon: Siren },
  { id: "dispatch", icon: Ambulance },
  { id: "hospitals", icon: Building2 },
  { id: "reports", icon: FileText },
  { id: "users", icon: Users },
  { id: "settings", icon: UserRoundCog }
];

const severityRank = { critical: 4, high: 3, moderate: 2, low: 1 };
const statusMap = { pending: "pending", approved: "pending", dispatched: "enRoute", rejected: "closed" };

function reportToIncident(report) {
  const media = report.media_urls?.length ? report.media_urls : report.media || [];
  const confidence = report.accident_confidence ?? report.ai_results?.confidence ?? 0;
  const detectedPeople = report.detected_people?.length ? report.detected_people : report.ai_results?.detectedPeople || [];
  const requester = report.requester_snapshot?.requester;

  return {
    id: `R-${report.id}`,
    backendId: report.id,
    source: report.source,
    location: report.address || report.location?.address || "Unknown location",
    region: report.address || report.location?.region || report.source,
    severity: report.severity || "high",
    status: statusMap[report.status] || "pending",
    summary: report.description || report.title || "Incoming emergency report",
    cameraNode: report.source === "ai" ? "AI accident detector" : "Mobile app",
    confidence: Math.round(Number(confidence) || 0),
    coords: report.latitude && report.longitude ? `${report.latitude}, ${report.longitude}` : "Not provided",
    victims: detectedPeople.length || (requester ? 1 : 0),
    vehicles: requester?.vehicle_plate || requester?.vehicle_number || "Unknown",
    equipment: ["Ambulance", "Police", "Civil defense"],
    media,
    time: report.created_at ? new Date(report.created_at).toLocaleTimeString() : nowTime(),
    timeline: [{ time: report.created_at ? new Date(report.created_at).toLocaleTimeString() : nowTime(), label: "created", actor: report.source }],
    notes: []
  };
}

function App() {
  const [language, setLanguage] = useState("en");
  const [theme, setTheme] = useState("light");
  const [authMode, setAuthMode] = useState("login");
  const [currentUser, setCurrentUser] = useState(null);
  const [page, setPage] = useState("dashboard");
  const [incidents, setIncidents] = useState(INCIDENTS);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [toast, setToast] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const t = translations[language];
  const rtl = language === "ar";

  const accessibleNav = navItems.filter((item) =>
    currentUser ? ROLE_PERMISSIONS[currentUser.role].includes(item.id) : false
  );

  const filteredIncidents = useMemo(() => {
    return incidents
      .filter((incident) => filter === "all" || incident.severity === filter || incident.status === filter)
      .filter((incident) => {
        const text = `${incident.id} ${incident.location} ${incident.region}`.toLowerCase();
        return text.includes(query.toLowerCase());
      })
      .sort((a, b) => severityRank[b.severity] - severityRank[a.severity]);
  }, [incidents, filter, query]);

  const stats = useMemo(() => {
    const active = incidents.filter((item) => item.status !== "closed").length;
    return {
      total: incidents.length,
      active,
      pending: incidents.filter((item) => item.status === "pending").length,
      dispatched: incidents.filter((item) => ["enRoute", "onScene"].includes(item.status)).length,
      closed: incidents.filter((item) => item.status === "closed").length,
      victims: incidents.reduce((sum, item) => sum + item.victims, 0)
    };
  }, [incidents]);

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };

  const can = (section) => currentUser && ROLE_PERMISSIONS[currentUser.role].includes(section);

  const updateIncident = (id, patch) => {
    setIncidents((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  useEffect(() => {
    if (!currentUser?.backendAuthenticated) return;
    getReports()
      .then(({ reports }) => setIncidents(reports.map(reportToIncident)))
      .catch(() => notify("Unable to load backend reports."));
  }, [currentUser]);

  if (!currentUser) {
    return (
      <AuthScreen
        authMode={authMode}
        setAuthMode={setAuthMode}
        language={language}
        setLanguage={setLanguage}
        theme={theme}
        setTheme={setTheme}
        setCurrentUser={setCurrentUser}
        t={t}
        rtl={rtl}
      />
    );
  }

  const pageTitle = t[page];

  return (
    <div className={`app-shell ${theme} ${rtl ? "rtl" : ""}`} dir={rtl ? "rtl" : "ltr"}>
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <ShieldCheck size={24} />
          </div>
          <div>
            <strong>{t.appShort}</strong>
            <span>{t.centerName}</span>
          </div>
        </div>

        <nav className="nav-list">
          {accessibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <button
                className={page === item.id ? "active" : ""}
                key={item.id}
                onClick={() => {
                  setPage(item.id);
                  setSidebarOpen(false);
                }}
              >
                <Icon size={18} />
                <span>{t[item.id]}</span>
              </button>
            );
          })}
        </nav>

        <div className="operator-card">
          <div className="avatar">{initials(currentUser.name)}</div>
          <div>
            <strong>{currentUser.name}</strong>
            <span>{t.roles[currentUser.role]}</span>
          </div>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div>
            <span className="eyebrow">{t.governmentSystem}</span>
            <h1>{pageTitle}</h1>
          </div>
          <div className="topbar-actions">
            <button className="quiet-button" onClick={() => setLanguage(language === "en" ? "ar" : "en")}>
              <Languages size={17} />
              {language === "en" ? "العربية" : "English"}
            </button>
            <button className="icon-button" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button className="icon-button has-dot" aria-label={t.notifications}>
              <Bell size={18} />
            </button>
            <button className="quiet-button" onClick={() => setCurrentUser(null)}>
              <LogOut size={17} />
              {t.logout}
            </button>
          </div>
        </header>

        <section className="content">
          {page === "dashboard" && (
            <Dashboard
              t={t}
              stats={stats}
              incidents={filteredIncidents}
              setPage={setPage}
              setSelectedIncident={setSelectedIncident}
            />
          )}
          {page === "incidents" && (
            <Incidents
              t={t}
              incidents={filteredIncidents}
              query={query}
              setQuery={setQuery}
              filter={filter}
              setFilter={setFilter}
              setSelectedIncident={setSelectedIncident}
            />
          )}
          {page === "dispatch" && (
            <Dispatch
              t={t}
              incidents={incidents}
              updateIncident={updateIncident}
              notify={notify}
              canDispatch={can("dispatch")}
            />
          )}
          {page === "hospitals" && <Hospitals t={t} />}
          {page === "reports" && <Reports t={t} incidents={incidents} />}
          {page === "users" && <UsersPage t={t} canManage={currentUser.role === "nationalCommander"} />}
          {page === "settings" && (
            <Settings
              t={t}
              currentUser={currentUser}
              language={language}
              setLanguage={setLanguage}
              theme={theme}
              setTheme={setTheme}
            />
          )}
        </section>
      </main>

      {sidebarOpen && <button className="scrim" onClick={() => setSidebarOpen(false)} aria-label="Close menu" />}
      {selectedIncident && (
        <IncidentPanel
          incident={incidents.find((item) => item.id === selectedIncident.id)}
          t={t}
          canDispatch={can("dispatch")}
          close={() => setSelectedIncident(null)}
          updateIncident={updateIncident}
          notify={notify}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function AuthScreen({ authMode, setAuthMode, language, setLanguage, theme, setTheme, setCurrentUser, t, rtl }) {
  const [form, setForm] = useState({ name: "", email: "dispatch@nerc.gov", password: "gov2026", role: "dispatchOfficer" });
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const phoneCandidate = form.email.replace(/\D/g, "");

    if (authMode === "signup") {
      if (phoneCandidate.length >= 9) {
        const parts = (form.name || "Government Admin").trim().split(/\s+/);
        const firstName = parts.shift() || "Government";
        const lastName = parts.join(" ") || "Admin";
        try {
          const result = await authRegister(firstName, lastName, phoneCandidate, form.password, "admin");
          setToken(result.token);
          setCurrentUser({
            id: result.user.id,
            name: `${result.user.first_name} ${result.user.last_name}`,
            email: result.user.phone,
            role: "nationalCommander",
            region: "Backend",
            backendAuthenticated: true
          });
          return;
        } catch (error) {
          setError(error.message);
          return;
        }
      }
      setCurrentUser({
        id: 99,
        name: form.name || "New Government Employee",
        email: form.email,
        role: form.role,
        region: "Pending Assignment"
      });
      return;
    }

    if (phoneCandidate.length >= 9) {
      try {
        const result = await authLogin(phoneCandidate, form.password);
        setToken(result.token);
        setCurrentUser({
          id: result.userId,
          name: result.phone,
          email: result.phone,
          role: "nationalCommander",
          region: "Backend",
          backendAuthenticated: true
        });
        return;
      } catch (error) {
        setError(error.message);
        return;
      }
    }

    const user = STAFF.find((item) => item.email === form.email && item.password === form.password);
    if (!user) {
      setError(t.invalidCredentials);
      return;
    }
    setCurrentUser(user);
  };

  return (
    <div className={`auth-page ${theme} ${rtl ? "rtl" : ""}`} dir={rtl ? "rtl" : "ltr"}>
      <div className="auth-toolbar">
        <button className="quiet-button" onClick={() => setLanguage(language === "en" ? "ar" : "en")}>
          <Languages size={17} />
          {language === "en" ? "العربية" : "English"}
        </button>
        <button className="icon-button" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
          {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
        </button>
      </div>
      <section className="auth-panel">
        <div className="seal">
          <ShieldCheck size={40} />
        </div>
        <span className="eyebrow">{t.governmentAccess}</span>
        <h1>{t.centerName}</h1>
        <p>{t.authIntro}</p>

        <div className="mode-switch">
          <button className={authMode === "login" ? "active" : ""} onClick={() => setAuthMode("login")}>
            {t.login}
          </button>
          <button className={authMode === "signup" ? "active" : ""} onClick={() => setAuthMode("signup")}>
            {t.signup}
          </button>
        </div>

        <form onSubmit={submit} className="form-grid">
          {authMode === "signup" && (
            <label>
              {t.fullName}
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
          )}
          <label>
            {t.email}
            <input
              type="text"
              placeholder="Phone number (e.g. 0791234567)"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              required
            />
          </label>
          <label>
            {t.password}
            <input
              type="password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              required
            />
          </label>
          {authMode === "signup" && (
            <label>
              {t.role}
              <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
                {Object.entries(t.roles).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </label>
          )}
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button" type="submit">
            <LockKeyhole size={18} />
            {authMode === "login" ? t.login : t.createAccount}
          </button>
        </form>

        <div className="demo-credentials">
          <strong>{t.demoCredentials}</strong>
          <span>commander@nerc.gov / gov2026</span>
          <span>dispatch@nerc.gov / gov2026</span>
        </div>
      </section>
    </div>
  );
}

function Dashboard({ t, stats, incidents, setPage, setSelectedIncident }) {
  const topIncident = incidents[0];

  return (
    <div className="dashboard-grid">
      <div className="stat-grid">
        <Metric icon={RadioTower} label={t.totalIncidents} value={stats.total} />
        <Metric icon={Siren} label={t.activeIncidents} value={stats.active} tone="warning" />
        <Metric icon={Ambulance} label={t.dispatched} value={stats.dispatched} />
        <Metric icon={CheckCircle2} label={t.resolved} value={stats.closed} tone="success" />
      </div>

      <section className="panel main-alert">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">{t.aiFeed}</span>
            <h2>{t.highestPriority}</h2>
          </div>
          <button className="quiet-button" onClick={() => setPage("incidents")}>
            {t.viewAll}
            <ChevronRight size={16} />
          </button>
        </div>
        {topIncident && (
          <div className="priority-case">
            <div className={`severity-badge ${topIncident.severity}`}>{t.severityLabels[topIncident.severity]}</div>
            <h3>{topIncident.location}</h3>
            <p>{topIncident.summary}</p>
            <div className="case-meta">
              <span><MapPin size={15} />{topIncident.region}</span>
              <span><Camera size={15} />{topIncident.cameraNode}</span>
              <span><Activity size={15} />{topIncident.confidence}%</span>
            </div>
            <button className="primary-button" onClick={() => setSelectedIncident(topIncident)}>
              <ClipboardList size={18} />
              {t.openCase}
            </button>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>{t.commandQueue}</h2>
        </div>
        <div className="queue-list">
          {incidents.slice(0, 5).map((incident) => (
            <button key={incident.id} onClick={() => setSelectedIncident(incident)} className="queue-item">
              <span className={`status-dot ${incident.status}`} />
              <div>
                <strong>{incident.id}</strong>
                <small>{incident.location}</small>
              </div>
              <span>{incident.time}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel map-panel">
        <div className="panel-heading">
          <h2>{t.operationalMap}</h2>
        </div>
        <div className="map-canvas">
          {incidents.slice(0, 4).map((incident, index) => (
            <button
              key={incident.id}
              className={`map-pin ${incident.severity}`}
              style={{ left: `${22 + index * 17}%`, top: `${30 + (index % 2) * 25}%` }}
              title={incident.location}
            >
              <Siren size={16} />
            </button>
          ))}
          <div className="map-grid-line horizontal" />
          <div className="map-grid-line vertical" />
        </div>
      </section>
    </div>
  );
}

function Incidents({ t, incidents, query, setQuery, filter, setFilter, setSelectedIncident }) {
  return (
    <section className="panel">
      <div className="table-toolbar">
        <div className="search-box">
          <Search size={18} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.searchIncidents} />
        </div>
        <div className="segmented">
          {["all", "critical", "high", "pending"].map((item) => (
            <button key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>
              {t.filters[item]}
            </button>
          ))}
        </div>
      </div>
      <div className="responsive-table">
        <table>
          <thead>
            <tr>
              <th>{t.incidentId}</th>
              <th>{t.location}</th>
              <th>{t.severity}</th>
              <th>{t.status}</th>
              <th>{t.unit}</th>
              <th>{t.time}</th>
              <th>{t.actions}</th>
            </tr>
          </thead>
          <tbody>
            {incidents.map((incident) => (
              <tr key={incident.id}>
                <td><strong>{incident.id}</strong></td>
                <td>{incident.location}</td>
                <td><span className={`severity-badge ${incident.severity}`}>{t.severityLabels[incident.severity]}</span></td>
                <td><span className={`status-pill ${incident.status}`}>{t.statusLabels[incident.status]}</span></td>
                <td>{incident.unit || t.unassigned}</td>
                <td>{incident.time}</td>
                <td>
                  <button className="quiet-button" onClick={() => setSelectedIncident(incident)}>
                    {t.review}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Dispatch({ t, incidents, updateIncident, notify, canDispatch }) {
  const pending = incidents.filter((incident) => incident.status !== "closed");

  const dispatchUnit = (incident, unit) => {
    if (!canDispatch) return;
    updateIncident(incident.id, {
      status: "enRoute",
      unit: unit.id,
      timeline: [
        ...incident.timeline,
        { time: nowTime(), label: "unitDispatched", actor: "Dispatch desk" }
      ]
    });
    notify(t.dispatchSent);
  };

  return (
    <div className="dispatch-grid">
      <section className="panel">
        <div className="panel-heading">
          <h2>{t.pendingDispatch}</h2>
        </div>
        <div className="queue-list">
          {pending.map((incident) => (
            <div className="dispatch-card" key={incident.id}>
              <div>
                <span className={`severity-badge ${incident.severity}`}>{t.severityLabels[incident.severity]}</span>
                <h3>{incident.location}</h3>
                <p>{incident.summary}</p>
              </div>
              <div className="unit-list">
                {SERVICE_UNITS.filter((unit) => unit.status === "available").slice(0, 3).map((unit) => (
                  <button key={unit.id} disabled={!canDispatch} onClick={() => dispatchUnit(incident, unit)}>
                    <Ambulance size={17} />
                    <span>{unit.id}</span>
                    <small>{unit.type}</small>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>{t.availableUnits}</h2>
        </div>
        <div className="resource-list">
          {SERVICE_UNITS.map((unit) => (
            <div className="resource-row" key={unit.id}>
              <Ambulance size={19} />
              <div>
                <strong>{unit.id} · {unit.type}</strong>
                <span>{unit.region} · {unit.crew} {t.crewMembers}</span>
              </div>
              <span className={`status-pill ${unit.status}`}>{t.unitStatus[unit.status]}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Hospitals({ t }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">{t.hospitalRouting}</span>
          <h2>{t.hospitalCapacity}</h2>
        </div>
      </div>
      <div className="hospital-grid">
        {HOSPITALS.map((hospital) => (
          <article className="hospital-card" key={hospital.id}>
            <div className="hospital-icon">
              <Building2 size={22} />
            </div>
            <div>
              <h3>{hospital.name}</h3>
              <p>{hospital.region} · {hospital.distance}</p>
            </div>
            <div className="capacity-line">
              <span>{hospital.beds} {t.beds}</span>
              <span className={`status-pill ${hospital.status}`}>{t.hospitalStatus[hospital.status]}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Reports({ t, incidents }) {
  const critical = incidents.filter((incident) => incident.severity === "critical").length;
  const injuries = incidents.reduce((sum, incident) => sum + incident.victims, 0);

  return (
    <div className="reports-grid">
      <Metric icon={FileText} label={t.monthlyCases} value={incidents.length} />
      <Metric icon={Siren} label={t.criticalCases} value={critical} tone="danger" />
      <Metric icon={Activity} label={t.injuries} value={injuries} />
      <section className="panel report-preview">
        <div className="panel-heading">
          <h2>{t.caseReport}</h2>
          <button className="primary-button">
            <FileText size={18} />
            {t.generateReport}
          </button>
        </div>
        <div className="report-sheet">
          <strong>{t.executiveSummary}</strong>
          <p>{t.reportCopy}</p>
          <div className="report-lines">
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </section>
    </div>
  );
}

function UsersPage({ t, canManage }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>{t.userManagement}</h2>
        <button className="primary-button" disabled={!canManage}>
          <Plus size={18} />
          {t.addEmployee}
        </button>
      </div>
      <div className="responsive-table">
        <table>
          <thead>
            <tr>
              <th>{t.fullName}</th>
              <th>{t.email}</th>
              <th>{t.role}</th>
              <th>{t.region}</th>
              <th>{t.lastLogin}</th>
            </tr>
          </thead>
          <tbody>
            {STAFF.map((person) => (
              <tr key={person.id}>
                <td><strong>{person.name}</strong></td>
                <td>{person.email}</td>
                <td>{t.roles[person.role]}</td>
                <td>{person.region}</td>
                <td>{person.lastLogin}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Settings({ t, currentUser, language, setLanguage, theme, setTheme }) {
  return (
    <section className="panel settings-panel">
      <div className="operator-card large">
        <div className="avatar">{initials(currentUser.name)}</div>
        <div>
          <strong>{currentUser.name}</strong>
          <span>{currentUser.email}</span>
          <small>{t.roles[currentUser.role]}</small>
        </div>
      </div>

      <div className="settings-row">
        <div>
          <strong>{t.language}</strong>
          <span>{t.languageHint}</span>
        </div>
        <div className="segmented">
          <button className={language === "en" ? "active" : ""} onClick={() => setLanguage("en")}>English</button>
          <button className={language === "ar" ? "active" : ""} onClick={() => setLanguage("ar")}>العربية</button>
        </div>
      </div>
      <div className="settings-row">
        <div>
          <strong>{t.appearance}</strong>
          <span>{t.appearanceHint}</span>
        </div>
        <div className="segmented">
          <button className={theme === "light" ? "active" : ""} onClick={() => setTheme("light")}>{t.light}</button>
          <button className={theme === "dark" ? "active" : ""} onClick={() => setTheme("dark")}>{t.dark}</button>
        </div>
      </div>
    </section>
  );
}

function IncidentPanel({ incident, t, close, updateIncident, notify, canDispatch }) {
  const [note, setNote] = useState("");

  if (!incident) return null;

  const notifyHospital = () => {
    updateIncident(incident.id, {
      hospital: HOSPITALS[0].name,
      timeline: [...incident.timeline, { time: nowTime(), label: "hospitalNotified", actor: "System routing" }]
    });
    notify(t.hospitalNotified);
  };

  const closeCase = () => {
    updateIncident(incident.id, {
      status: "closed",
      timeline: [...incident.timeline, { time: nowTime(), label: "caseClosed", actor: "Operations center" }]
    });
    notify(t.caseClosed);
    close();
  };

  const addNote = () => {
    if (!note.trim()) return;
    updateIncident(incident.id, {
      notes: [...incident.notes, { author: "Operator", time: nowTime(), text: note }]
    });
    setNote("");
  };

  return (
    <div className="modal-backdrop" onClick={(event) => event.target === event.currentTarget && close()}>
      <article className="incident-panel">
        <header>
          <div>
            <span className="eyebrow">{incident.id}</span>
            <h2>{incident.location}</h2>
          </div>
          <button className="icon-button" onClick={close} aria-label={t.close}>
            <X size={18} />
          </button>
        </header>

        <div className="incident-detail-grid">
          <section>
            <h3>{t.aiAnalysis}</h3>
            <p>{incident.summary}</p>
            <dl>
              <div><dt>{t.cameraNode}</dt><dd>{incident.cameraNode}</dd></div>
              <div><dt>{t.coordinates}</dt><dd>{incident.coords}</dd></div>
              <div><dt>{t.estimatedVictims}</dt><dd>{incident.victims}</dd></div>
              <div><dt>{t.vehicles}</dt><dd>{incident.vehicles}</dd></div>
              <div><dt>{t.confidence}</dt><dd>{incident.confidence}%</dd></div>
            </dl>
          </section>
          <section>
            <h3>{t.recommendedAction}</h3>
            <div className="equipment-list">
              {incident.equipment.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
            <button className="primary-button" disabled={!canDispatch} onClick={notifyHospital}>
              <Building2 size={18} />
              {t.notifyHospital}
            </button>
            <button className="secondary-button" disabled={!canDispatch} onClick={closeCase}>
              <CheckCircle2 size={18} />
              {t.closeCase}
            </button>
          </section>
        </div>

        <div className="notes-grid">
          <section>
            <h3>{t.timeline}</h3>
            <div className="timeline">
              {incident.timeline.map((item, index) => (
                <div key={`${item.time}-${index}`}>
                  <span />
                  <strong>{t.timelineLabels[item.label]}</strong>
                  <small>{item.time} · {item.actor}</small>
                </div>
              ))}
            </div>
          </section>
          <section>
            <h3>{t.caseNotes}</h3>
            <div className="note-list">
              {incident.notes.map((item, index) => (
                <p key={index}><strong>{item.author}</strong> {item.text}</p>
              ))}
            </div>
            <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder={t.addNote} />
            <button className="quiet-button" onClick={addNote}>{t.saveNote}</button>
          </section>
        </div>
      </article>
    </div>
  );
}

function Metric({ icon: Icon, label, value, tone = "neutral" }) {
  return (
    <article className={`metric ${tone}`}>
      <div><Icon size={21} /></div>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function initials(name) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function nowTime() {
  return new Date().toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" });
}

createRoot(document.getElementById("root")).render(<App />);
