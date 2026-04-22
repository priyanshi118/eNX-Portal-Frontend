import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FiChevronDown, FiClock, FiPackage, FiRefreshCw, FiSearch, FiTruck } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../style/Courier.css";

const PAGE_SIZE = 8;

function getRowId(row) {
  return String(row?._id || row?.appointmentId || "");
}

function toCsvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function exportRowsToCsv(rows) {
  const header = [
    "Packet ID",
    "Date",
    "Time",
    "Company",
    "Person",
    "Mobile",
    "Purpose",
    "Visit Type",
    "Admin Status",
    "Courier Status",
    "Gate Status",
    "Last Updated",
  ]
    .map(toCsvCell)
    .join(",");

  const body = rows.map((row) => {
    return [
      row.appointmentId,
      row.date,
      row.time,
      row.company,
      row.visitor,
      row.mobile,
      row.purpose,
      row.visitType,
      row.status,
      row.courierStatus,
      row.securityStatus,
      row.updatedAt ? new Date(row.updatedAt).toLocaleString() : "",
    ]
      .map(toCsvCell)
      .join(",");
  });

  const csv = [header, ...body].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `courier-report-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function parseRouteFromPurpose(purpose) {
  const raw = String(purpose || "");
  const match = raw.match(/\|\s*([^|]+?)\s+to\s+([^|]+)/i);
  if (!match) {
    return { fromCity: "--", toCity: "--" };
  }

  return {
    fromCity: match[1]?.trim() || "--",
    toCity: match[2]?.trim() || "--",
  };
}

function Courier() {
  const navigate = useNavigate();
  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const isEmployee = role === "employee";
  const isSecurity = role === "security";
  const username = localStorage.getItem("username") || "Employee";

  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [courierFilter, setCourierFilter] = useState("All");
  const [securityFilter, setSecurityFilter] = useState("All");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState("");
  const [page, setPage] = useState(1);
  const [activeId, setActiveId] = useState("");
  const [creating, setCreating] = useState(false);
  const [employeeMenuOpen, setEmployeeMenuOpen] = useState(false);
  const [employeeView, setEmployeeView] = useState("inward-manage");
  const [securityMenuOpen, setSecurityMenuOpen] = useState(false);
  const [securityView, setSecurityView] = useState("inward");
  const [securityBusyId, setSecurityBusyId] = useState("");
  const [inwardForm, setInwardForm] = useState({
    recordId: "",
    checkInTime: new Date().toTimeString().slice(0, 5),
    docketNumber: "",
    deliveryProvider: "",
    senderName: "",
    senderCity: "",
    documentDetails: "",
    recipientName: "",
    recipientRegion: "",
    recipientDepartment: "",
    packetType: "",
    remark: "",
  });
  const [createForm, setCreateForm] = useState({
    packetType: "Document",
    company: "",
    personName: "",
    mobile: "",
    fromCity: "",
    toCity: "",
    purpose: "",
    date: new Date().toISOString().slice(0, 10),
    time: new Date().toTimeString().slice(0, 5),
  });

  useEffect(() => {
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("http://localhost:5000/api/appointments");
      const data = await res.json().catch(() => []);
      if (!res.ok) throw new Error(data.error || "Failed to load courier records");

      const courierRows = (Array.isArray(data) ? data : []).filter((row) => row.movementType === "courier");
      setRecords(courierRows);

      setActiveId((prev) => prev || (courierRows[0]?._id ? String(courierRows[0]._id) : ""));
    } catch (error) {
      setMessage(error.message || "Could not load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const updateCourierStatus = async (row, nextStatus) => {
    try {
      const rowId = String(row._id || row.appointmentId);
      setBusyId(rowId);
      setMessage("");

      const res = await fetch(`http://localhost:5000/api/appointments/${row._id || row.appointmentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movementType: "courier",
          courierStatus: nextStatus,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to update courier status");

      setMessage(`Courier status updated to '${nextStatus}' for ${row.appointmentId || "record"}.`);
      await loadRecords();
    } catch (error) {
      setMessage(error.message || "Update failed");
    } finally {
      setBusyId("");
    }
  };

  const handleCreateInput = (e) => {
    const { name, value } = e.target;
    setCreateForm((prev) => ({ ...prev, [name]: value }));
  };

  const submitCourierEntry = async () => {
    if (!createForm.company.trim() || !createForm.personName.trim() || !createForm.mobile.trim()) {
      setMessage("Please fill Company, Person Name and Mobile.");
      return;
    }

    try {
      setCreating(true);
      setMessage("");
      const random = Math.floor(100000 + Math.random() * 900000);
      const appointmentId = `AP${random}`;

      const res = await fetch("http://localhost:5000/api/appointments/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId,
          company: createForm.company.trim(),
          visitor: createForm.personName.trim(),
          mobile: createForm.mobile.trim(),
          purpose: `${createForm.packetType}${createForm.fromCity || createForm.toCity ? ` | ${createForm.fromCity || "--"} to ${createForm.toCity || "--"}` : ""}${createForm.purpose ? ` | ${createForm.purpose}` : ""}`,
          visitType: createForm.packetType,
          movementType: "courier",
          courierStatus: "Pending",
          date: createForm.date,
          time: createForm.time,
          createdBy: username,
          createdByRole: role,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not create courier entry");

      setMessage(`Courier entry created successfully (${appointmentId}).`);
      setEmployeeView("outward-manage");
      setCreateForm({
        packetType: "Document",
        company: "",
        personName: "",
        mobile: "",
        fromCity: "",
        toCity: "",
        purpose: "",
        date: new Date().toISOString().slice(0, 10),
        time: new Date().toTimeString().slice(0, 5),
      });
      await loadRecords();
    } catch (error) {
      setMessage(error.message || "Failed to create courier entry.");
    } finally {
      setCreating(false);
    }
  };

  const stats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return {
      total: records.length,
      pending: records.filter((r) => r.courierStatus === "Pending").length,
      received: records.filter((r) => r.courierStatus === "Received").length,
      approved: records.filter((r) => r.status === "Approved").length,
      gateIn: records.filter((r) => r.securityStatus === "In").length,
      today: records.filter((r) => String(r.date || "") === today).length,
    };
  }, [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((row) => {
      if (courierFilter !== "All" && row.courierStatus !== courierFilter) return false;
      if (securityFilter !== "All" && row.securityStatus !== securityFilter) return false;

      if (!q) return true;
      const blob = [
        row.appointmentId,
        row.company,
        row.visitor,
        row.mobile,
        row.purpose,
        row.status,
        row.courierStatus,
        row.securityStatus,
      ]
        .join(" ")
        .toLowerCase();
      return blob.includes(q);
    });
  }, [records, query, courierFilter, securityFilter]);

  const displayedRows = useMemo(() => {
    if (!isEmployee) return filtered;
    if (employeeView === "inward-manage") {
      return filtered.filter((row) => row.courierStatus === "Pending");
    }
    if (employeeView === "outward-manage") {
      return filtered;
    }
    return [];
  }, [isEmployee, employeeView, filtered]);

  const totalPages = Math.max(1, Math.ceil(displayedRows.length / PAGE_SIZE));
  const pagedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return displayedRows.slice(start, start + PAGE_SIZE);
  }, [displayedRows, page]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  useEffect(() => {
    if (isEmployee) {
      setPage(1);
    }
  }, [isEmployee, employeeView]);

  const activeRow = useMemo(() => {
    const match = displayedRows.find((r) => String(r._id) === String(activeId));
    if (match) return match;
    return pagedRows[0] || null;
  }, [displayedRows, activeId, pagedRows]);

  const securityInwardQueue = useMemo(() => {
    return records.filter((row) => row.status === "Approved" && row.securityStatus !== "In");
  }, [records]);

  const securityOutwardQueue = useMemo(() => {
    return records.filter((row) => row.status === "Approved" && row.securityStatus === "In");
  }, [records]);

  useEffect(() => {
    if (!isSecurity) return;
    const first = securityInwardQueue[0];
    if (!first) return;

    setInwardForm((prev) => {
      const hasSelection = prev.recordId && securityInwardQueue.some((row) => getRowId(row) === prev.recordId);
      if (hasSelection) return prev;

      return {
        ...prev,
        recordId: getRowId(first),
        docketNumber: first.appointmentId || "",
        deliveryProvider: first.company || "",
        senderName: first.visitor || "",
        senderCity: "",
        documentDetails: first.purpose || "",
        recipientName: first.visitor || "",
        recipientRegion: "",
        recipientDepartment: first.visitType || "",
        packetType: first.visitType || "",
      };
    });
  }, [isSecurity, securityInwardQueue]);

  const markSecurityStatus = async (row, nextStatus) => {
    try {
      const rowId = getRowId(row);
      setSecurityBusyId(rowId);
      setMessage("");

      const res = await fetch(`http://localhost:5000/api/appointments/security-check/${row._id || row.appointmentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          securityStatus: nextStatus,
          securityCheckedBy: username,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Unable to mark ${nextStatus}`);

      setMessage(`Packet '${row.appointmentId}' marked ${nextStatus}.`);
      await loadRecords();
    } catch (error) {
      setMessage(error.message || "Security update failed");
    } finally {
      setSecurityBusyId("");
    }
  };

  const onPickInwardRecord = (recordId) => {
    const selected = securityInwardQueue.find((row) => getRowId(row) === recordId);
    if (!selected) return;

    setInwardForm((prev) => ({
      ...prev,
      recordId,
      docketNumber: selected.appointmentId || "",
      deliveryProvider: selected.company || "",
      senderName: selected.visitor || "",
      documentDetails: selected.purpose || "",
      recipientName: selected.visitor || "",
      recipientDepartment: selected.visitType || "",
      packetType: selected.visitType || "",
    }));
  };

  const submitInwardEntry = async () => {
    const selected = securityInwardQueue.find((row) => getRowId(row) === inwardForm.recordId);
    if (!selected) {
      setMessage("Please select a valid packet for inward entry.");
      return;
    }

    await markSecurityStatus(selected, "In");
  };

  if (!isEmployee && !isSecurity) {
    return (
      <div className="courier-denied">
        <div>
          <h2>Access Restricted</h2>
          <p>Courier module is enabled for employee and security users.</p>
          <button onClick={() => navigate("/")}>Back to Login</button>
        </div>
      </div>
    );
  }

  if (isSecurity) {
    return (
      <div className={`dashboard-layout courier-page ${darkMode ? "dark-mode" : ""}`}>
        <Sidebar role="security" />
        <div className="main-area">
          <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />

          <div className="cr-container">
            <div className="cr-hero">
              <div>
                <h2>Security Courier Desk</h2>
                <p>Use the dropdown to switch between inward packet entry and outward dispatch management on the same screen.</p>
              </div>
              <div
                className="cr-security-menu-wrap"
                onMouseEnter={() => setSecurityMenuOpen(true)}
                onMouseLeave={() => setSecurityMenuOpen(false)}
              >
                <button
                  className="cr-security-menu-btn"
                  onClick={() => setSecurityMenuOpen((prev) => !prev)}
                  type="button"
                >
                  Courier/Logistics Menu <FiChevronDown className={securityMenuOpen ? "rotated" : ""} />
                </button>
                {securityMenuOpen && (
                  <div className="cr-security-menu">
                    <button
                      className={securityView === "inward" ? "active" : ""}
                      onClick={() => {
                        setSecurityView("inward");
                        setSecurityMenuOpen(false);
                      }}
                    >
                      Inward Packet Entry
                    </button>
                    <button
                      className={securityView === "outward" ? "active" : ""}
                      onClick={() => {
                        setSecurityView("outward");
                        setSecurityMenuOpen(false);
                      }}
                    >
                      Manage Outward Packet
                    </button>
                  </div>
                )}
              </div>
            </div>

            {message && <p className="cr-message">{message}</p>}

            {securityView === "inward" ? (
              <div className="cr-entry-form security-mode">
                <h3>Inward Packet Entry</h3>
                <div className="cr-form-grid">
                  <div className="full">
                    <label>Select Packet ID</label>
                    <select value={inwardForm.recordId} onChange={(e) => onPickInwardRecord(e.target.value)}>
                      {securityInwardQueue.length === 0 ? (
                        <option value="">No packets available</option>
                      ) : (
                        securityInwardQueue.map((row) => (
                          <option key={getRowId(row)} value={getRowId(row)}>
                            {row.appointmentId} - {row.company}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label>Check-in Time</label>
                    <input type="time" value={inwardForm.checkInTime} onChange={(e) => setInwardForm((p) => ({ ...p, checkInTime: e.target.value }))} />
                  </div>
                  <div>
                    <label>Docket Number</label>
                    <input value={inwardForm.docketNumber} onChange={(e) => setInwardForm((p) => ({ ...p, docketNumber: e.target.value }))} />
                  </div>
                  <div>
                    <label>Delivery Provider</label>
                    <input value={inwardForm.deliveryProvider} onChange={(e) => setInwardForm((p) => ({ ...p, deliveryProvider: e.target.value }))} />
                  </div>
                  <div>
                    <label>Sender Name</label>
                    <input value={inwardForm.senderName} onChange={(e) => setInwardForm((p) => ({ ...p, senderName: e.target.value }))} />
                  </div>
                  <div>
                    <label>Sender City</label>
                    <input value={inwardForm.senderCity} onChange={(e) => setInwardForm((p) => ({ ...p, senderCity: e.target.value }))} />
                  </div>
                  <div className="full">
                    <label>Document Details</label>
                    <textarea rows="2" value={inwardForm.documentDetails} onChange={(e) => setInwardForm((p) => ({ ...p, documentDetails: e.target.value }))} />
                  </div>
                  <div>
                    <label>Recipient Name</label>
                    <input value={inwardForm.recipientName} onChange={(e) => setInwardForm((p) => ({ ...p, recipientName: e.target.value }))} />
                  </div>
                  <div>
                    <label>Recipient Region</label>
                    <input value={inwardForm.recipientRegion} onChange={(e) => setInwardForm((p) => ({ ...p, recipientRegion: e.target.value }))} />
                  </div>
                  <div>
                    <label>Recipient Department</label>
                    <input value={inwardForm.recipientDepartment} onChange={(e) => setInwardForm((p) => ({ ...p, recipientDepartment: e.target.value }))} />
                  </div>
                  <div>
                    <label>Packet Type</label>
                    <input value={inwardForm.packetType} onChange={(e) => setInwardForm((p) => ({ ...p, packetType: e.target.value }))} />
                  </div>
                  <div className="full">
                    <label>Remark</label>
                    <textarea rows="2" value={inwardForm.remark} onChange={(e) => setInwardForm((p) => ({ ...p, remark: e.target.value }))} />
                  </div>
                </div>
                <div className="cr-form-actions">
                  <button className="cr-btn" onClick={submitInwardEntry} disabled={!inwardForm.recordId || securityInwardQueue.length === 0 || Boolean(securityBusyId)}>
                    {securityBusyId ? "Submitting..." : "Submit"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="cr-panel security-mode">
                <h3>Manage Outward Packet</h3>
                <div className="cr-table-wrap">
                  <table className="cr-table">
                    <thead>
                      <tr>
                        <th>Action</th>
                        <th>Packet ID</th>
                        <th>Date</th>
                        <th>Company</th>
                        <th>Person</th>
                        <th>Contact No</th>
                        <th>Documents</th>
                        <th>Dispatch Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {securityOutwardQueue.length === 0 ? (
                        <tr><td colSpan="8">No outward packets ready for dispatch.</td></tr>
                      ) : (
                        securityOutwardQueue.map((row) => {
                          const rowId = getRowId(row);
                          const isBusy = securityBusyId === rowId;
                          return (
                            <tr key={rowId}>
                              <td>
                                <button
                                  className="cr-mini received"
                                  onClick={() => markSecurityStatus(row, "Out")}
                                  disabled={isBusy}
                                >
                                  {isBusy ? "Dispatching..." : "Dispatch"}
                                </button>
                              </td>
                              <td>{row.appointmentId || "--"}</td>
                              <td>{row.date || "--"}</td>
                              <td>{row.company || "--"}</td>
                              <td>{row.visitor || "--"}</td>
                              <td>{row.mobile || "--"}</td>
                              <td>{row.purpose || "--"}</td>
                              <td>{row.time || "--"}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`dashboard-layout courier-page ${darkMode ? "dark-mode" : ""}`}>
      <Sidebar role="employee" />
      <div className="main-area">
        <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />

        <div className="cr-container">
          <div className="cr-hero">
            <div>
              <h2>Courier Movement Desk</h2>
              <p>
                Manage courier entries, monitor packet status, and keep daily movement clear for employee teams.
              </p>
            </div>
            <div className="cr-hero-actions">
              <div
                className="cr-security-menu-wrap"
                onMouseEnter={() => setEmployeeMenuOpen(true)}
                onMouseLeave={() => setEmployeeMenuOpen(false)}
              >
                <button
                  className="cr-security-menu-btn"
                  onClick={() => setEmployeeMenuOpen((prev) => !prev)}
                  type="button"
                >
                  Courier/Logistics Menu <FiChevronDown className={employeeMenuOpen ? "rotated" : ""} />
                </button>
                {employeeMenuOpen && (
                  <div className="cr-security-menu">
                    <button
                      className={employeeView === "outward-entry" ? "active" : ""}
                      onClick={() => {
                        setEmployeeView("outward-entry");
                        setEmployeeMenuOpen(false);
                      }}
                    >
                      Outward Packet Entry
                    </button>
                    <button
                      className={employeeView === "outward-manage" ? "active" : ""}
                      onClick={() => {
                        setEmployeeView("outward-manage");
                        setEmployeeMenuOpen(false);
                      }}
                    >
                      Manage Outward Packet
                    </button>
                    <button
                      className={employeeView === "inward-manage" ? "active" : ""}
                      onClick={() => {
                        setEmployeeView("inward-manage");
                        setEmployeeMenuOpen(false);
                      }}
                    >
                      Manage Inward Packet
                    </button>
                  </div>
                )}
              </div>

              <button className="cr-btn csv" onClick={() => exportRowsToCsv(filtered)} disabled={filtered.length === 0}>
                Export CSV
              </button>
              <button className="cr-btn" onClick={loadRecords}>
                <FiRefreshCw /> Refresh
              </button>
            </div>
          </div>

          {employeeView === "outward-entry" && (
            <div className="cr-entry-form">
              <h3>Outward Packet Entry</h3>
              <div className="cr-form-grid">
                <div>
                  <label>Packet Type</label>
                  <select name="packetType" value={createForm.packetType} onChange={handleCreateInput}>
                    <option value="Document">Document</option>
                    <option value="Parcel">Parcel</option>
                    <option value="Sample">Sample</option>
                  </select>
                </div>
                <div>
                  <label>Date</label>
                  <input type="date" name="date" value={createForm.date} onChange={handleCreateInput} />
                </div>
                <div>
                  <label>Time</label>
                  <input type="time" name="time" value={createForm.time} onChange={handleCreateInput} />
                </div>
                <div>
                  <label>To Company Name</label>
                  <input name="company" value={createForm.company} onChange={handleCreateInput} placeholder="Company name" />
                </div>
                <div>
                  <label>Name of Person</label>
                  <input name="personName" value={createForm.personName} onChange={handleCreateInput} placeholder="Receiver person" />
                </div>
                <div>
                  <label>Contact No</label>
                  <input name="mobile" value={createForm.mobile} onChange={handleCreateInput} placeholder="10-15 digit mobile" />
                </div>
                <div>
                  <label>From City</label>
                  <input name="fromCity" value={createForm.fromCity} onChange={handleCreateInput} placeholder="Source city" />
                </div>
                <div>
                  <label>To City</label>
                  <input name="toCity" value={createForm.toCity} onChange={handleCreateInput} placeholder="Destination city" />
                </div>
                <div className="full">
                  <label>Details / Remark</label>
                  <textarea
                    name="purpose"
                    rows="3"
                    value={createForm.purpose}
                    onChange={handleCreateInput}
                    placeholder="Packet details, document names, remarks"
                  />
                </div>
              </div>
              <div className="cr-form-actions">
                <button className="cr-btn ghost" onClick={() => setEmployeeView("outward-manage")} disabled={creating}>Cancel</button>
                <button className="cr-btn" onClick={submitCourierEntry} disabled={creating}>
                  {creating ? "Saving..." : "Submit Courier Entry"}
                </button>
              </div>
            </div>
          )}

          <div className="cr-stats">
            <div className="cr-stat-card">
              <span className="cr-stat-icon"><FiTruck /></span>
              <div><h4>Total Couriers</h4><p>{stats.total}</p></div>
            </div>
            <div className="cr-stat-card pending">
              <span className="cr-stat-icon"><FiClock /></span>
              <div><h4>Pending Receive</h4><p>{stats.pending}</p></div>
            </div>
            <div className="cr-stat-card received">
              <span className="cr-stat-icon"><FiPackage /></span>
              <div><h4>Received</h4><p>{stats.received}</p></div>
            </div>
            <div className="cr-stat-card">
              <span className="cr-stat-icon"><FiPackage /></span>
              <div><h4>Approved</h4><p>{stats.approved}</p></div>
            </div>
            <div className="cr-stat-card">
              <span className="cr-stat-icon"><FiSearch /></span>
              <div><h4>Gate In</h4><p>{stats.gateIn}</p></div>
            </div>
            <div className="cr-stat-card">
              <span className="cr-stat-icon"><FiClock /></span>
              <div><h4>Today Entries</h4><p>{stats.today}</p></div>
            </div>
          </div>

          {employeeView !== "outward-entry" && (
          <div className="cr-grid single">
            <div className="cr-panel">
              <h3>{employeeView === "inward-manage" ? "Manage Inward Packet" : "Manage Outward Packet"}</h3>
              <div className="cr-toolbar">
                <div className="cr-search">
                  <FiSearch />
                  <input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search by packet ID, company, person, mobile, purpose..."
                  />
                </div>

                <select
                  value={courierFilter}
                  onChange={(e) => {
                    setCourierFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="All">All Courier Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Received">Received</option>
                </select>

                <select
                  value={securityFilter}
                  onChange={(e) => {
                    setSecurityFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="All">All Gate Status</option>
                  <option value="Not Checked">Not Checked</option>
                  <option value="In">In</option>
                  <option value="Out">Out</option>
                </select>
              </div>

              {message && <p className="cr-message">{message}</p>}

              <div className="cr-table-wrap">
                <table className="cr-table">
                  <thead>
                    {employeeView === "inward-manage" ? (
                      <tr>
                        <th>Action</th>
                        <th>Packet ID</th>
                        <th>Date</th>
                        <th>Region</th>
                        <th>Department</th>
                        <th>Recipient Name</th>
                        <th>City</th>
                        <th>Documents</th>
                        <th>Receive Time</th>
                        <th>Docket No.</th>
                      </tr>
                    ) : (
                      <tr>
                        <th>Action</th>
                        <th>Packet ID</th>
                        <th>Date</th>
                        <th>Company</th>
                        <th>Person</th>
                        <th>Contact No</th>
                        <th>City</th>
                        <th>Address</th>
                        <th>Documents</th>
                        <th>Dispatch Time</th>
                      </tr>
                    )}
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="10">Loading courier records...</td></tr>
                    ) : pagedRows.length === 0 ? (
                      <tr><td colSpan="10">No courier records found for selected filters.</td></tr>
                    ) : (
                      pagedRows.map((row) => {
                        const rowId = getRowId(row);
                        const isBusy = rowId === busyId;
                        const isReceived = row.courierStatus === "Received";
                        const route = parseRouteFromPurpose(row.purpose);

                        return (
                          <tr key={rowId} className={String(activeRow?._id) === String(row._id) ? "active" : ""}>
                            {employeeView === "inward-manage" ? (
                              <>
                                <td>
                                  <button
                                    className="cr-mini received"
                                    disabled={isBusy || isReceived}
                                    onClick={() => updateCourierStatus(row, "Received")}
                                    title="Acknowledge inward packet"
                                  >
                                    {isBusy ? "Saving..." : "Acknowledge"}
                                  </button>
                                </td>
                                <td>
                                  <button className="cr-link" onClick={() => setActiveId(String(row._id))}>
                                    {row.appointmentId || "--"}
                                  </button>
                                </td>
                                <td>{row.date || "--"}</td>
                                <td>{row.visitType || "PNI"}</td>
                                <td>{row.visitType || "--"}</td>
                                <td>{row.visitor || "--"}</td>
                                <td>{route.toCity}</td>
                                <td>{row.purpose || "--"}</td>
                                <td>{row.time || "--"}</td>
                                <td>{row.appointmentId || "--"}</td>
                              </>
                            ) : (
                              <>
                                <td>
                                  <button
                                    className="cr-mini received"
                                    disabled={isBusy || isReceived}
                                    onClick={() => updateCourierStatus(row, "Received")}
                                    title="Dispatch packet"
                                  >
                                    {isBusy ? "Saving..." : "Dispatch"}
                                  </button>
                                </td>
                                <td>
                                  <button className="cr-link" onClick={() => setActiveId(String(row._id))}>
                                    {row.appointmentId || "--"}
                                  </button>
                                </td>
                                <td>{row.date || "--"}</td>
                                <td>{row.company || "--"}</td>
                                <td>{row.visitor || "--"}</td>
                                <td>{row.mobile || "--"}</td>
                                <td>{route.toCity}</td>
                                <td>{route.fromCity}</td>
                                <td>{row.purpose || "--"}</td>
                                <td>{row.time || "--"}</td>
                              </>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {displayedRows.length > PAGE_SIZE && (
                <div className="cr-pagination">
                  <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Previous</button>
                  <span>Page {page} of {totalPages}</span>
                  <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Next</button>
                </div>
              )}
            </div>
          </div>
          )}

          <div className="cr-footnote">
            <strong>Hello {username},</strong> use this desk to keep courier movement clean and searchable for audits.
          </div>
        </div>
      </div>
    </div>
  );
}

export default Courier;
