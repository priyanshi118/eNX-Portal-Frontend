import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../style/MaterialSecurity.css";

function MaterialAdminApproval() {
  const navigate = useNavigate();
  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const adminName = localStorage.getItem("username") || "admin";
  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");
  const [records, setRecords] = useState([]);
  const [slaSummary, setSlaSummary] = useState(null);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState("");
  const [remarks, setRemarks] = useState({});

  useEffect(() => {
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const loadRecords = async () => {
    try {
      const [listRes, summaryRes] = await Promise.all([
        fetch("http://localhost:5000/api/materials"),
        fetch("http://localhost:5000/api/materials/admin/sla/summary"),
      ]);

      const listData = await listRes.json().catch(() => []);
      if (listRes.ok) {
        setRecords(Array.isArray(listData) ? listData : []);
      }

      const summaryData = await summaryRes.json().catch(() => null);
      if (summaryRes.ok) {
        setSlaSummary(summaryData || null);
      }
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const stats = useMemo(() => ({
    total: records.length,
    pendingAdmin: records.filter((row) => row.status === "Pending Admin Approval").length,
    readyForSecurity: records.filter((row) => row.status === "Pending at Security").length,
    rejected: records.filter((row) => row.status === "Rejected by Admin").length,
    exceptionOpen: records.filter((row) => String(row.status || "").startsWith("Exception -")).length,
  }), [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter((row) => {
      const blob = [
        row.challanNumber,
        row.requestBy,
        row.department,
        row.supplierName,
        row.status,
      ]
        .join(" ")
        .toLowerCase();
      return blob.includes(q);
    });
  }, [records, query]);

  const now = Date.now();

  const isOverdue = (row) => {
    if (row.status !== "Outward Cleared") return false;
    if (!row.inwardDueAt) return false;
    return new Date(row.inwardDueAt).getTime() < now;
  };

  const approveRecord = async (row) => {
    try {
      setBusyId(String(row._id || row.challanNumber));
      setMessage("");
      const res = await fetch(`http://localhost:5000/api/materials/admin/approve/${row._id || row.challanNumber}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminName,
          adminRemark: remarks[row._id || row.challanNumber] || "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Approval failed");
      setMessage(data.message || "Request approved");
      await loadRecords();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusyId("");
    }
  };

  const rejectRecord = async (row) => {
    try {
      setBusyId(String(row._id || row.challanNumber));
      setMessage("");
      const res = await fetch(`http://localhost:5000/api/materials/admin/reject/${row._id || row.challanNumber}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminName,
          adminRemark: remarks[row._id || row.challanNumber] || "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Rejection failed");
      setMessage(data.message || "Request rejected");
      await loadRecords();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusyId("");
    }
  };

  const escalateRecord = async (row) => {
    try {
      setBusyId(String(row._id || row.challanNumber));
      setMessage("");
      const rowId = row._id || row.challanNumber;
      const res = await fetch(`http://localhost:5000/api/materials/admin/escalate/${rowId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminName,
          escalationRemark: remarks[rowId] || "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Escalation failed");
      setMessage(data.message || "Request escalated");
      await loadRecords();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusyId("");
    }
  };

  const resolveException = async (row) => {
    try {
      setBusyId(String(row._id || row.challanNumber));
      setMessage("");
      const rowId = row._id || row.challanNumber;
      const res = await fetch(`http://localhost:5000/api/materials/admin/exception/resolve/${rowId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminName,
          resolutionRemark: remarks[rowId] || "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Exception resolution failed");
      setMessage(data.message || "Exception resolved");
      await loadRecords();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusyId("");
    }
  };

  if (role !== "admin") {
    return <div className="material-security-denied">Admin access required.</div>;
  }

  return (
    <div className={`dashboard-layout material-security-page ${darkMode ? "dark-mode" : ""}`}>
      <Sidebar role="admin" />
      <div className="main-area">
        <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />
        <div className="ms-container">
          <div className="ms-hero">
            <div>
              <h2>Material Approval Desk</h2>
              <p>Approve or reject employee outward requests before they are released to security.</p>
            </div>
            <button className="ms-top-btn" onClick={loadRecords}>Refresh</button>
          </div>

          <div className="ms-stats">
            <div className="ms-stat"><h4>Total Requests</h4><p>{stats.total}</p></div>
            <div className="ms-stat"><h4>Pending Approval</h4><p>{stats.pendingAdmin}</p></div>
            <div className="ms-stat"><h4>Ready for Security</h4><p>{stats.readyForSecurity}</p></div>
            <div className="ms-stat"><h4>Rejected</h4><p>{stats.rejected}</p></div>
            <div className="ms-stat"><h4>Exception Open</h4><p>{stats.exceptionOpen}</p></div>
            <div className="ms-stat"><h4>Overdue Inward</h4><p>{slaSummary?.overdueOpen ?? 0}</p></div>
            <div className="ms-stat"><h4>Escalated Open</h4><p>{slaSummary?.escalatedOpen ?? 0}</p></div>
          </div>

          <div className="ms-panel">
            <div className="ms-search">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by challan, requester, department, supplier, or status"
              />
            </div>

            {message && <p className="ms-message">{message}</p>}

            <div className="ms-item-table-wrap">
              <table className="ms-item-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Challan</th>
                    <th>Requested By</th>
                    <th>Department</th>
                    <th>Supplier</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Inward Due By</th>
                    <th>Escalation</th>
                    <th>Admin Remark</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan="11">No material requests found.</td></tr>
                  ) : (
                    filtered.map((row) => {
                      const rowId = String(row._id || row.challanNumber);
                      const isPending = row.status === "Pending Admin Approval";
                      const isException = String(row.status || "").startsWith("Exception -");
                      const canEscalate = isOverdue(row) && !row.isEscalated;
                      const isBusy = busyId === rowId;

                      return (
                        <tr key={rowId}>
                          <td>{String(row._id || "").slice(-6)}</td>
                          <td>{row.challanNumber}</td>
                          <td>{row.requestBy || "--"}</td>
                          <td>{row.department || "--"}</td>
                          <td>{row.supplierName || "--"}</td>
                          <td>{row.requestDate || "--"}</td>
                          <td>
                            <span className={`ms-chip ${String(row.status || "").toLowerCase().replace(/\s+/g, "-")}`}>
                              {row.status}
                            </span>
                          </td>
                          <td>{row.inwardDueAt ? new Date(row.inwardDueAt).toLocaleString() : "--"}</td>
                          <td>
                            {row.isEscalated ? (
                              <span className="ms-chip escalated">Escalated</span>
                            ) : canEscalate ? (
                              <span className="ms-chip pending-at-security">Overdue</span>
                            ) : (
                              "--"
                            )}
                          </td>
                          <td>
                            <input
                              value={remarks[rowId] || ""}
                              onChange={(e) => setRemarks((prev) => ({ ...prev, [rowId]: e.target.value }))}
                              placeholder="Remark or escalation note"
                              disabled={(!isPending && !canEscalate && !isException) || isBusy}
                            />
                          </td>
                          <td>
                            <div className="d-flex gap-2 flex-wrap">
                              <button className="ms-btn ghost" onClick={() => navigate(`/material/view/${row._id || row.challanNumber}`)}>
                                View
                              </button>
                              <button className="ms-btn primary" onClick={() => approveRecord(row)} disabled={!isPending || isBusy}>
                                {isBusy ? "Saving..." : "Approve"}
                              </button>
                              <button className="ms-btn reject" onClick={() => rejectRecord(row)} disabled={!isPending || isBusy}>
                                Reject
                              </button>
                              <button className="ms-btn" onClick={() => escalateRecord(row)} disabled={!canEscalate || isBusy}>
                                Escalate
                              </button>
                              <button className="ms-btn primary" onClick={() => resolveException(row)} disabled={!isException || isBusy}>
                                Resolve Exception
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MaterialAdminApproval;
