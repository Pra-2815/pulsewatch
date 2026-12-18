import { useEffect, useMemo, useState } from "react";

const API_BASE = "http://localhost:5000/api";

export default function App() {
  const [endpoints, setEndpoints] = useState([]);
  const [latestByEndpoint, setLatestByEndpoint] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const [logs, setLogs] = useState([]);
  const [incidents, setIncidents] = useState([]);

  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [interval, setIntervalSec] = useState(60);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loadingAdd, setLoadingAdd] = useState(false);
  const [checkingId, setCheckingId] = useState(null);

  const getId = (ep) => ep?.id || ep?._id;

  const selectedEndpoint = useMemo(
    () => endpoints.find((ep) => getId(ep) === selectedId) || null,
    [endpoints, selectedId]
  );

  async function fetchLogsForId(endpointId) {
    const res = await fetch(`${API_BASE}/endpoints/${endpointId}/logs`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to load logs");
    return Array.isArray(data.logs) ? data.logs : [];
  }

  async function loadEndpoints(preferredId = null) {
    try {
      setErrorMsg("");
      const res = await fetch(`${API_BASE}/endpoints`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load endpoints");

      const list = Array.isArray(data.endpoints) ? data.endpoints : [];
      setEndpoints(list);

      const targetId = preferredId || selectedId || (list[0] ? getId(list[0]) : null);
      if (targetId && list.some((ep) => getId(ep) === targetId)) {
        setSelectedId(targetId);
      } else if (list.length > 0) {
        setSelectedId(getId(list[0]));
      } else {
        setSelectedId(null);
        setLogs([]);
      }

      // Fetch latest check for each endpoint so Status & Response Time show accurately
      const entries = await Promise.all(
        list.map(async (ep) => {
          const id = getId(ep);
          try {
            const epLogs = await fetchLogsForId(id);
            return [id, epLogs[0] || null];
          } catch {
            return [id, null];
          }
        })
      );
      setLatestByEndpoint(Object.fromEntries(entries));
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function loadLogs(endpointId) {
    if (!endpointId) {
      setLogs([]);
      return;
    }
    try {
      setErrorMsg("");
      const epLogs = await fetchLogsForId(endpointId);
      setLogs(epLogs);
      setLatestByEndpoint((prev) => ({
        ...prev,
        [endpointId]: epLogs[0] || null,
      }));
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function loadIncidents() {
    try {
      const res = await fetch(`${API_BASE}/incidents`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load incidents");
      const rawList = Array.isArray(data.incidents) ? data.incidents : [];
      // Normalize wrapped { incident, uptimePercentage, totalChecks, healthyChecks }
      const normalized = rawList.map((row) => {
        const inc = row?.incident && typeof row.incident === "object" ? row.incident : row;
        return {
          ...inc,
          _id: inc?._id || inc?.id || row?._id,
          uptimePercentage: row?.uptimePercentage ?? inc?.uptimePercentage ?? null,
          totalChecks: row?.totalChecks ?? inc?.totalChecks ?? null,
          healthyChecks: row?.healthyChecks ?? inc?.healthyChecks ?? null,
        };
      });
      setIncidents(normalized);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  useEffect(() => {
    loadEndpoints();
    loadIncidents();
  }, []);

  useEffect(() => {
    if (selectedId) loadLogs(selectedId);
  }, [selectedId]);

  async function handleAddEndpoint(e) {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanUrl = url.trim();
    if (!cleanName || !cleanUrl) return;

    setLoadingAdd(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${API_BASE}/endpoints`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          url: cleanUrl,
          interval: Number(interval) || 60,
        }),
      });
      const created = await res.json();
      if (!res.ok) throw new Error(created.error || "Could not create endpoint");

      setName("");
      setUrl("");
      setStatusMsg(`Added "${created.name}"`);
      const newId = getId(created);
      await loadEndpoints(newId);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoadingAdd(false);
    }
  }

  async function handleToggleActive(ep) {
    const id = getId(ep);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${API_BASE}/endpoints/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !ep.isActive }),
      });
      const updated = await res.json();
      if (!res.ok) throw new Error(updated.error || "Could not update endpoint");
      setStatusMsg(`${ep.name} is now ${!ep.isActive ? "Active" : "Paused"}`);
      await loadEndpoints(selectedId);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleCheckNow(ep) {
    const id = getId(ep);
    setCheckingId(id);
    setStatusMsg(`Checking ${ep.name}...`);
    setErrorMsg("");
    try {
      const res = await fetch(`${API_BASE}/endpoints/${id}/check`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Health check failed");
      setStatusMsg(data.message || `Health check completed for ${ep.name}`);
      setSelectedId(id);
      await Promise.all([loadEndpoints(id), loadLogs(id), loadIncidents()]);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setCheckingId(null);
    }
  }

  async function handleDelete(ep) {
    const id = getId(ep);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${API_BASE}/endpoints/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Could not delete endpoint");
      }
      setStatusMsg(`Deleted "${ep.name}"`);
      const remainingId = selectedId === id ? null : selectedId;
      await Promise.all([loadEndpoints(remainingId), loadIncidents()]);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleResolveIncident(inc) {
    const id = getId(inc);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${API_BASE}/incidents/${id}/resolve`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not resolve incident");
      setStatusMsg("Incident marked as resolved");
      await loadIncidents();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  const openIncidentsCount = incidents.filter(
    (inc) => String(inc.status || "").toLowerCase() === "open"
  ).length;

  const upEndpointsCount = endpoints.filter(
    (ep) => String(latestByEndpoint[getId(ep)]?.status || "").toLowerCase() === "up"
  ).length;

  const maxLatency = useMemo(() => {
    const times = logs.map((l) => Number(l.responseTime) || 0);
    return Math.max(100, ...times);
  }, [logs]);

  const badgeStyle = (val) => {
    const v = String(val || "").toLowerCase();
    const isGood = v === "up" || v === "resolved" || v === "healthy";
    const isBad = v === "down" || v === "open" || v === "critical" || v === "high";
    return {
      display: "inline-block",
      padding: "3px 10px",
      borderRadius: 999,
      fontSize: "0.78rem",
      fontWeight: 700,
      textTransform: "uppercase",
      letterSpacing: "0.04em",
      background: isGood ? "rgba(34, 197, 94, 0.16)" : isBad ? "rgba(239, 68, 68, 0.18)" : "rgba(148, 163, 184, 0.16)",
      color: isGood ? "#4ade80" : isBad ? "#f87171" : "#cbd5e1",
      border: `1px solid ${isGood ? "rgba(74, 222, 128, 0.35)" : isBad ? "rgba(248, 113, 113, 0.35)" : "rgba(148, 163, 184, 0.25)"}`,
    };
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0b1120",
        color: "#f1f5f9",
        fontFamily: "Inter, system-ui, -apple-system, sans-serif",
        padding: "2rem 1.25rem 4rem",
      }}
    >
      <div style={{ maxWidth: 1120, margin: "0 auto" }}>
        {/* Header */}
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "1rem",
            marginBottom: "1.75rem",
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "1.85rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
              PulseWatch
            </h1>
            <p style={{ margin: "0.25rem 0 0", color: "#94a3b8", fontSize: "0.95rem" }}>
              Endpoint uptime monitor, response latency logs &amp; incident tracker
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              loadEndpoints(selectedId);
              loadIncidents();
              if (selectedId) loadLogs(selectedId);
            }}
            style={btnStyle("#1e293b", "#e2e8f0", "#334155")}
          >
            Refresh All
          </button>
        </header>

        {/* Summary KPI Strip */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "1rem",
            marginBottom: "1.5rem",
          }}
        >
          <StatCard label="Endpoints" value={endpoints.length} accent="#38bdf8" />
          <StatCard label="Currently Up" value={upEndpointsCount} accent="#4ade80" />
          <StatCard label="Open Incidents" value={openIncidentsCount} accent={openIncidentsCount > 0 ? "#f87171" : "#94a3b8"} />
          <StatCard
            label="Selected Logs"
            value={logs.length}
            sub={selectedEndpoint ? selectedEndpoint.name : "None selected"}
            accent="#a78bfa"
          />
        </section>

        {/* Feedback Banners */}
        {errorMsg && (
          <div
            style={{
              background: "rgba(239, 68, 68, 0.14)",
              border: "1px solid rgba(248, 113, 113, 0.4)",
              color: "#fca5a5",
              padding: "0.75rem 1rem",
              borderRadius: 10,
              marginBottom: "1.25rem",
            }}
          >
            {errorMsg}
          </div>
        )}
        {statusMsg && !errorMsg && (
          <div
            style={{
              background: "rgba(56, 189, 248, 0.12)",
              border: "1px solid rgba(56, 189, 248, 0.35)",
              color: "#bae6fd",
              padding: "0.75rem 1rem",
              borderRadius: 10,
              marginBottom: "1.25rem",
            }}
          >
            {statusMsg}
          </div>
        )}

        {/* Add Endpoint Form */}
        <form
          onSubmit={handleAddEndpoint}
          style={{
            background: "#111827",
            border: "1px solid #1e293b",
            borderRadius: 12,
            padding: "1rem 1.15rem",
            display: "flex",
            gap: "0.75rem",
            flexWrap: "wrap",
            alignItems: "center",
            marginBottom: "1.75rem",
          }}
        >
          <input
            placeholder="Service name (e.g. GitHub API)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            style={inputStyle("1 1 180px")}
          />
          <input
            placeholder="Endpoint URL (https://example.com)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
            style={inputStyle("2 1 260px")}
          />
          <label style={{ display: "flex", alignItems: "center", gap: 6, color: "#94a3b8", fontSize: "0.85rem" }}>
            Interval (s)
            <input
              type="number"
              min={10}
              value={interval}
              onChange={(e) => setIntervalSec(e.target.value)}
              style={{ ...inputStyle("none"), width: 85 }}
            />
          </label>
          <button
            type="submit"
            disabled={loadingAdd}
            style={btnStyle("#2563eb", "#ffffff", "#3b82f6")}
          >
            {loadingAdd ? "Adding..." : "+ Add Endpoint"}
          </button>
        </form>

        {/* Endpoints Table */}
        <section style={cardStyle}>
          <div style={sectionHeaderStyle}>
            <h2 style={h2Style}>Monitored Endpoints</h2>
            <span style={{ color: "#94a3b8", fontSize: "0.85rem" }}>
              Click a row or "Logs" to inspect check history
            </span>
          </div>

          {endpoints.length === 0 ? (
            <p style={{ color: "#94a3b8", margin: 0 }}>No endpoints configured yet. Add one above to start monitoring.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th style={thStyle}>Name</th>
                    <th style={thStyle}>URL</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Last Latency</th>
                    <th style={thStyle}>Schedule</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {endpoints.map((ep) => {
                    const id = getId(ep);
                    const latest = latestByEndpoint[id];
                    const isSelected = selectedId === id;
                    const isChecking = checkingId === id;

                    return (
                      <tr
                        key={id}
                        onClick={() => setSelectedId(id)}
                        style={{
                          cursor: "pointer",
                          background: isSelected ? "rgba(56, 189, 248, 0.08)" : "transparent",
                          borderBottom: "1px solid #1e293b",
                        }}
                      >
                        <td style={{ ...tdStyle, fontWeight: 600 }}>{ep.name}</td>
                        <td style={{ ...tdStyle, color: "#cbd5e1", wordBreak: "break-all" }}>{ep.url}</td>
                        <td style={tdStyle}>
                          <span style={badgeStyle(latest?.status)}>{latest?.status || "unchecked"}</span>
                        </td>
                        <td style={tdStyle}>
                          {latest?.responseTime != null ? `${latest.responseTime} ms` : "—"}
                        </td>
                        <td style={tdStyle}>
                          <span style={{ color: ep.isActive ? "#4ade80" : "#94a3b8", fontWeight: 500 }}>
                            {ep.isActive ? "Active" : "Paused"}
                          </span>{" "}
                          <span style={{ color: "#64748b", fontSize: "0.82rem" }}>({ep.interval}s)</span>
                        </td>
                        <td style={tdStyle} onClick={(e) => e.stopPropagation()}>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              disabled={isChecking}
                              onClick={() => handleCheckNow(ep)}
                              style={btnStyle("#0f766e", "#f0fdfa", "#14b8a6")}
                            >
                              {isChecking ? "Checking..." : "Check Now"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(ep)}
                              style={btnStyle("#1e293b", "#e2e8f0", "#334155")}
                            >
                              {ep.isActive ? "Pause" : "Activate"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedId(id)}
                              style={btnStyle("#1e293b", "#93c5fd", "#334155")}
                            >
                              Logs
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(ep)}
                              style={btnStyle("rgba(127, 29, 29, 0.45)", "#fca5a5", "rgba(248, 113, 113, 0.35)")}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Logs & Incidents Two-Column Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))",
            gap: "1.5rem",
            marginTop: "1.5rem",
          }}
        >
          {/* Health Check Logs */}
          <section style={cardStyle}>
            <div style={sectionHeaderStyle}>
              <h2 style={h2Style}>
                Health Check Logs{selectedEndpoint ? ` — ${selectedEndpoint.name}` : ""}
              </h2>
              <span style={{ color: "#64748b", fontSize: "0.78rem" }}>{selectedId || ""}</span>
            </div>

            {logs.length === 0 ? (
              <p style={{ color: "#94a3b8", margin: 0 }}>
                No check logs recorded yet. Click <strong>Check Now</strong> on an endpoint.
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Status</th>
                      <th style={thStyle}>Code</th>
                      <th style={thStyle}>Latency</th>
                      <th style={thStyle}>Checked At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => {
                      const ms = Number(log.responseTime) || 0;
                      const pct = Math.min(100, Math.round((ms / maxLatency) * 100));
                      return (
                        <tr key={getId(log)} style={{ borderBottom: "1px solid #1e293b" }}>
                          <td style={tdStyle}>
                            <span style={badgeStyle(log.status)}>{log.status}</span>
                          </td>
                          <td style={tdStyle}>{log.statusCode ?? "—"}</td>
                          <td style={tdStyle}>
                            <div style={{ fontSize: "0.85rem" }}>{log.responseTime != null ? `${ms} ms` : "—"}</div>
                            <div
                              style={{
                                height: 4,
                                width: 84,
                                background: "#1e293b",
                                borderRadius: 999,
                                marginTop: 4,
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  width: `${pct}%`,
                                  height: "100%",
                                  background: String(log.status).toLowerCase() === "up" ? "#38bdf8" : "#f87171",
                                }}
                              />
                            </div>
                          </td>
                          <td style={{ ...tdStyle, color: "#94a3b8", fontSize: "0.83rem" }}>
                            {log.checkedAt ? new Date(log.checkedAt).toLocaleString() : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Incidents */}
          <section style={cardStyle}>
            <div style={sectionHeaderStyle}>
              <h2 style={h2Style}>Incidents ({incidents.length})</h2>
              <span style={{ color: "#94a3b8", fontSize: "0.85rem" }}>
                {openIncidentsCount} open
              </span>
            </div>

            {incidents.length === 0 ? (
              <p style={{ color: "#94a3b8", margin: 0 }}>No incidents recorded.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {incidents.map((inc) => {
                  const incId = getId(inc);
                  const isResolved = String(inc.status || "").toLowerCase() === "resolved";
                  return (
                    <div
                      key={incId}
                      style={{
                        background: "#0b1120",
                        border: "1px solid #1e293b",
                        borderRadius: 10,
                        padding: "0.85rem 1rem",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          gap: 8,
                          marginBottom: 6,
                        }}
                      >
                        <strong style={{ fontSize: "0.95rem", color: "#f8fafc" }}>
                          {inc.title || "Untitled Incident"}
                        </strong>
                        <span style={badgeStyle(inc.status)}>{inc.status || "unknown"}</span>
                      </div>

                      <p style={{ margin: "0 0 8px", color: "#94a3b8", fontSize: "0.86rem" }}>
                        {inc.description || "No description provided."}
                      </p>

                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 8,
                          fontSize: "0.8rem",
                          color: "#94a3b8",
                        }}
                      >
                        <span>
                          Severity: <strong style={{ color: "#e2e8f0" }}>{inc.severity || "—"}</strong>
                          {inc.uptimePercentage != null ? ` · Uptime: ${inc.uptimePercentage}%` : ""}
                          {inc.totalChecks != null ? ` (${inc.healthyChecks ?? 0}/${inc.totalChecks} healthy)` : ""}
                        </span>

                        {!isResolved && (
                          <button
                            type="button"
                            onClick={() => handleResolveIncident(inc)}
                            style={btnStyle("#166534", "#dcfce7", "#22c55e")}
                          >
                            Resolve
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, accent }) {
  return (
    <div
      style={{
        background: "#111827",
        border: "1px solid #1e293b",
        borderRadius: 12,
        padding: "1rem 1.15rem",
      }}
    >
      <div style={{ color: "#94a3b8", fontSize: "0.82rem", marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: "1.6rem", fontWeight: 700, color: accent }}>{value}</div>
      {sub && <div style={{ color: "#64748b", fontSize: "0.78rem", marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

const cardStyle = {
  background: "#111827",
  border: "1px solid #1e293b",
  borderRadius: 12,
  padding: "1.15rem",
};

const sectionHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "baseline",
  flexWrap: "wrap",
  gap: 8,
  marginBottom: "1rem",
};

const h2Style = {
  margin: 0,
  fontSize: "1.15rem",
  fontWeight: 600,
};

const tableStyle = {
  width: "100%",
  borderCollapse: "collapse",
};

const thStyle = {
  textAlign: "left",
  padding: "0.65rem 0.75rem",
  color: "#94a3b8",
  fontSize: "0.78rem",
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  borderBottom: "1px solid #334155",
};

const tdStyle = {
  padding: "0.7rem 0.75rem",
  fontSize: "0.9rem",
  verticalAlign: "middle",
};

const inputStyle = (flex) => ({
  flex,
  padding: "0.6rem 0.75rem",
  borderRadius: 8,
  border: "1px solid #334155",
  background: "#0b1120",
  color: "#f8fafc",
  fontSize: "0.9rem",
});

const btnStyle = (bg, color, border) => ({
  padding: "0.45rem 0.8rem",
  borderRadius: 8,
  border: `1px solid ${border}`,
  background: bg,
  color,
  fontSize: "0.84rem",
  fontWeight: 600,
  cursor: "pointer",
});
