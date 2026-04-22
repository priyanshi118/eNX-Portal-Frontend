import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../style/MaterialMovement.css";

function MaterialMovement() {
  const navigate = useNavigate();
  const location = useLocation();
  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await fetch("http://localhost:5000/api/materials");
        const data = await res.json().catch(() => []);
        if (res.ok) setRecords(Array.isArray(data) ? data : []);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search || "");
    const showPendingReceipt = params.get("pendingReceipt") === "1";
    if (showPendingReceipt) {
      setQuery("Returned Inward");
    }
  }, [location.search]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      return [
        r.challanNumber,
        r.supplierName,
        r.materialType,
        r.status,
        r.requestBy,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [records, query]);

  const stats = useMemo(() => {
    return {
      total: records.length,
      pendingSecurity: records.filter((r) => r.status === "Pending at Security").length,
      outwardCleared: records.filter((r) => r.status === "Outward Cleared").length,
      returnedInward: records.filter((r) => r.status === "Returned Inward").length,
      exceptionOpen: records.filter((r) => String(r.status || "").startsWith("Exception -")).length,
      closed: records.filter((r) => r.status === "Closed").length,
      rgp: records.filter((r) => r.materialType === "RGP").length,
    };
  }, [records]);

  const markAsReceived = async (row) => {
    const identifier = row._id || row.challanNumber;
    if (!identifier) return;

    const confirmed = window.confirm("Confirm final receipt? This will close the challan.");
    if (!confirmed) return;

    try {
      setBusyId(identifier);
      const employeeName = localStorage.getItem("username") || row.requestBy || "employee";
      const res = await fetch(`http://localhost:5000/api/materials/employee/received/${identifier}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to mark as received");
      setRecords((prev) => prev.map((item) => ((item._id || item.challanNumber) === identifier ? data.record : item)));
    } catch (error) {
      alert(error.message);
    } finally {
      setBusyId("");
    }
  };

  if (role !== "employee") {
    return (
      <div className="material-access-denied">
        <div>
          <h2>Employee Authentication Required</h2>
          <p>This module is currently enabled for employee users only.</p>
          <button onClick={() => navigate("/")}>Back to Login</button>
        </div>
      </div>
    );
  }

  return (
    <div className={`dashboard-layout material-page ${darkMode ? "dark-mode" : ""}`}>
      <Sidebar role="employee" />
      <div className="main-area">
        <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />

        <div className="mm-container">
          <div className="mm-head">
            <div>
              <h2>Material Outward Dashboard</h2>
              <p>Track all outward challans with smart status visibility and quick actions.</p>
            </div>
            <div className="mm-actions">
              <button className="mm-btn ghost" onClick={() => setQuery("")}>Reset</button>
              <button className="mm-btn primary" onClick={() => navigate("/material/new")}>+ New</button>
            </div>
          </div>

          <div className="mm-stats">
            <div className="mm-card"><h4>Total Requests</h4><p>{stats.total}</p></div>
            <div className="mm-card"><h4>Ready at Security</h4><p>{stats.pendingSecurity}</p></div>
            <div className="mm-card"><h4>Outward Cleared</h4><p>{stats.outwardCleared}</p></div>
            <div className="mm-card"><h4>Awaiting Employee</h4><p>{stats.returnedInward}</p></div>
            <div className="mm-card"><h4>Exception Open</h4><p>{stats.exceptionOpen}</p></div>
            <div className="mm-card"><h4>Closed</h4><p>{stats.closed}</p></div>
            <div className="mm-card"><h4>RGP Requests</h4><p>{stats.rgp}</p></div>
          </div>

          <div className="mm-table-wrap">
            <table className="mm-table">
              <thead>
                <tr>
                  <th>Challan Number</th>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Supplier</th>
                  <th>Item Rows</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
                <tr>
                  <th colSpan="7">
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search by challan, supplier, type, status..."
                    />
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="7">Loading material requests...</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan="7">No material request found</td></tr>
                ) : (
                  filtered.map((row) => (
                    <tr key={row._id || row.challanNumber}>
                      <td>{row.challanNumber}</td>
                      <td>{row.requestDate}</td>
                      <td>{row.materialType}</td>
                      <td>{row.supplierName}</td>
                      <td>{(row.items || []).length}</td>
                      <td>
                        <span className={`mm-chip ${String(row.status || "").toLowerCase().replace(/\s+/g, "-")}`}>
                          {row.status}
                        </span>
                      </td>
                      <td>
                        <div className="d-flex gap-2 flex-wrap">
                          <button className="mm-link-btn" onClick={() => navigate(`/material/view/${row._id || row.challanNumber}`)}>
                            View
                          </button>
                          {row.status === "Returned Inward" && (
                            <button className="mm-link-btn" onClick={() => markAsReceived(row)} disabled={busyId === (row._id || row.challanNumber)}>
                              {busyId === (row._id || row.challanNumber) ? "Submitting..." : "Mark Received"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MaterialMovement;
