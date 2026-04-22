import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../style/MaterialSecurity.css";

const ALL_STATUSES = [
  "Pending Admin Approval",
  "Pending at Security",
  "Outward Cleared",
  "Closed",
  "Rejected by Admin",
  "Exception - Partial Return",
  "Exception - Damaged Return",
  "Exception - Not Returned",
];

const MATERIAL_TYPES = ["RGP", "Non-RGP", "Consumable", "Capital", "Scrap", "Other"];
const EXCEPTION_TYPES = ["Partial Return", "Damaged Return", "Not Returned"];

function statusChipClass(status) {
  return "ms-chip " + (status || "").toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "-");
}

function fmtDate(val) {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtDateTime(val) {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d)) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function buildCsvRow(cols) {
  return cols.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",");
}

function exportCsv(records) {
  const header = buildCsvRow([
    "Challan No", "Material Type", "Request Date", "Department", "Requested By",
    "Supplier", "Status", "Created At", "Outward Cleared At", "Inward Due By",
    "Inward Processed At", "Inward Processed By", "Exception Type",
    "Escalated", "SLA Passed",
  ]);

  const rows = records.map((r) => {
    const slaOk =
      r.inwardDueAt && r.inwardProcessedAt
        ? new Date(r.inwardProcessedAt) <= new Date(r.inwardDueAt)
          ? "Yes"
          : "No"
        : "N/A";
    return buildCsvRow([
      r.challanNumber,
      r.materialType,
      r.requestDate,
      r.department,
      r.requestBy,
      r.supplierName,
      r.status,
      fmtDateTime(r.createdAt),
      fmtDateTime(r.outwardClearedAt),
      fmtDateTime(r.inwardDueAt),
      fmtDateTime(r.inwardProcessedAt),
      r.inwardProcessedBy || "",
      r.exceptionType || "",
      r.isEscalated ? "Yes" : "No",
      slaOk,
    ]);
  });

  const csv = [header, ...rows].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `material-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const PAGE_SIZE = 10;

export default function MaterialAdminReports() {
  const navigate = useNavigate();
  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");

  // Filter state
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [department, setDepartment] = useState("");
  const [supplier, setSupplier] = useState("");
  const [materialType, setMaterialType] = useState("");
  const [selectedStatuses, setSelectedStatuses] = useState([]);
  const [exceptionType, setExceptionType] = useState("");

  // Results state
  const [summary, setSummary] = useState(null);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);

  React.useEffect(() => {
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const toggleStatus = (s) => {
    setSelectedStatuses((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  };

  const buildQueryString = () => {
    const params = new URLSearchParams();
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    if (department.trim()) params.set("department", department.trim());
    if (supplier.trim()) params.set("supplier", supplier.trim());
    if (materialType) params.set("materialType", materialType);
    if (exceptionType) params.set("exceptionType", exceptionType);
    if (selectedStatuses.length > 0) params.set("status", selectedStatuses.join(","));
    return params.toString();
  };

  const applyFilters = async () => {
    setLoading(true);
    setError("");
    setPage(1);
    try {
      const qs = buildQueryString();
      const res = await fetch(`http://localhost:5000/api/materials/admin/reports${qs ? "?" + qs : ""}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load report");
        setRecords([]);
        setSummary(null);
      } else {
        const { records: recs, ...kpis } = data;
        setRecords(Array.isArray(recs) ? recs : []);
        setSummary(kpis);
      }
    } catch (err) {
      setError("Network error. Please check the server.");
      setRecords([]);
      setSummary(null);
    } finally {
      setLoading(false);
      setHasSearched(true);
    }
  };

  const resetFilters = () => {
    setDateFrom("");
    setDateTo("");
    setDepartment("");
    setSupplier("");
    setMaterialType("");
    setSelectedStatuses([]);
    setExceptionType("");
    setPage(1);
    setRecords([]);
    setSummary(null);
    setError("");
    setHasSearched(false);
  };

  const paged = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return records.slice(start, start + PAGE_SIZE);
  }, [records, page]);

  const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));

  const slaLabel =
    summary?.slaCompliancePct !== null && summary?.slaCompliancePct !== undefined
      ? `${summary.slaCompliancePct}%`
      : "N/A";

  const kpiCards = summary
    ? [
        { label: "Total Records", value: summary.total, cls: "" },
        { label: "Closed", value: summary.closed, cls: "closed" },
        { label: "Outward Open", value: summary.outwardOpen, cls: "" },
        { label: "Overdue", value: summary.overdue, cls: "danger" },
        { label: "Escalated", value: summary.escalated, cls: "warn" },
        { label: "Exceptions Open", value: summary.exceptions, cls: "exception" },
        { label: "SLA Compliance", value: slaLabel, cls: summary?.slaCompliancePct >= 80 ? "closed" : summary?.slaCompliancePct !== null ? "warn" : "" },
      ]
    : [];

  return (
    <div className={`dashboard-layout material-security-page${darkMode ? " dark-mode" : ""}`}>
      <Sidebar role={role} />
      <div className="main-area">
        <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />
        <div className="ms-container">

          {/* Header */}
          <div className="ms-hero">
            <div>
              <h2>Material Reports</h2>
              <p>Filter and export material movement records with SLA, exception, and status breakdowns.</p>
            </div>
          </div>

          {/* Filter Panel */}
          <div className="ms-panel mr-filter-panel">
            <div className="ms-card-title">Filter Records</div>
            <div className="mr-filter-grid">
              <div className="mr-filter-field">
                <label>Date From</label>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
              </div>
              <div className="mr-filter-field">
                <label>Date To</label>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </div>
              <div className="mr-filter-field">
                <label>Department</label>
                <input
                  type="text"
                  placeholder="e.g. IT, HR, Stores"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </div>
              <div className="mr-filter-field">
                <label>Supplier Name</label>
                <input
                  type="text"
                  placeholder="Supplier keyword"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                />
              </div>
              <div className="mr-filter-field">
                <label>Material Type</label>
                <select value={materialType} onChange={(e) => setMaterialType(e.target.value)}>
                  <option value="">All Types</option>
                  {MATERIAL_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="mr-filter-field">
                <label>Exception Type</label>
                <select value={exceptionType} onChange={(e) => setExceptionType(e.target.value)}>
                  <option value="">Any / None</option>
                  {EXCEPTION_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mr-status-filter">
              <label className="mr-status-label">Status Filter</label>
              <div className="mr-status-chips">
                {ALL_STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`mr-status-chip${selectedStatuses.includes(s) ? " active" : ""}`}
                    onClick={() => toggleStatus(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="mr-filter-actions">
              <button className="ms-btn primary" onClick={applyFilters} disabled={loading}>
                {loading ? "Loading…" : "Apply Filters"}
              </button>
              <button className="ms-btn ghost" onClick={resetFilters} disabled={loading}>
                Reset
              </button>
            </div>
          </div>

          {error && <p className="ms-error">{error}</p>}

          {/* KPI Cards */}
          {summary && (
            <div className="ms-stats">
              {kpiCards.map((k) => (
                <div key={k.label} className="ms-stat">
                  <h4>{k.label}</h4>
                  <p>{k.value}</p>
                </div>
              ))}
            </div>
          )}

          {/* Results Table */}
          {hasSearched && (
            <div className="ms-panel">
              <div className="mr-panel-header">
                <span className="mr-panel-title">
                  Results — {records.length} record{records.length !== 1 ? "s" : ""}
                </span>
                {records.length > 0 && (
                  <button className="ms-btn ghost" onClick={() => exportCsv(records)}>
                    Export CSV
                  </button>
                )}
              </div>

              {records.length === 0 ? (
                <p className="ms-empty">No records match the selected filters.</p>
              ) : (
                <>
                  <div className="ms-item-table-wrap">
                    <table className="ms-item-table">
                      <thead>
                        <tr>
                          <th>Challan</th>
                          <th>Type</th>
                          <th>Department</th>
                          <th>Supplier</th>
                          <th>Requested By</th>
                          <th>Request Date</th>
                          <th>Status</th>
                          <th>Inward Due By</th>
                          <th>Exception</th>
                          <th>SLA</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paged.map((row) => {
                          const slaOk =
                            row.inwardDueAt && row.inwardProcessedAt
                              ? new Date(row.inwardProcessedAt) <= new Date(row.inwardDueAt)
                              : null;
                          return (
                            <tr key={row._id}>
                              <td>
                                <span className="ms-challan-badge">{row.challanNumber}</span>
                              </td>
                              <td>{row.materialType || "—"}</td>
                              <td>{row.department || "—"}</td>
                              <td>{row.supplierName || "—"}</td>
                              <td>{row.requestBy || "—"}</td>
                              <td>{fmtDate(row.requestDate || row.createdAt)}</td>
                              <td>
                                <span className={statusChipClass(row.status)}>{row.status}</span>
                              </td>
                              <td>
                                {row.inwardDueAt ? (
                                  <span className={new Date(row.inwardDueAt) < new Date() && row.status === "Outward Cleared" ? "ms-overdue-text" : ""}>
                                    {fmtDateTime(row.inwardDueAt)}
                                  </span>
                                ) : "—"}
                              </td>
                              <td>{row.exceptionType || "—"}</td>
                              <td>
                                {slaOk === null ? (
                                  <span className="ms-chip">N/A</span>
                                ) : slaOk ? (
                                  <span className="ms-chip closed">On Time</span>
                                ) : (
                                  <span className="ms-chip rejected-by-admin">Late</span>
                                )}
                              </td>
                              <td>
                                <button
                                  className="ms-btn ghost"
                                  style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                                  onClick={() => navigate(`/material/view/${row._id}`)}
                                >
                                  View
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {totalPages > 1 && (
                    <div className="ms-pagination">
                      <button
                        className="ms-page-btn"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={page === 1}
                      >
                        Previous
                      </button>
                      <span className="ms-page-info">
                        Page {page} of {totalPages}
                      </span>
                      <button
                        className="ms-page-btn"
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        disabled={page === totalPages}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
