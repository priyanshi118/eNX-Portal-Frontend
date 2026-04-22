import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../style/MaterialSecurity.css";

function MaterialSecurityOutward() {
  const navigate = useNavigate();
  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const securityName = localStorage.getItem("username") || "security";
  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");
  const [records, setRecords] = useState([]);
  const [scanValue, setScanValue] = useState("");
  const [activeRecord, setActiveRecord] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const fetchRecords = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/materials");
      const data = await res.json().catch(() => []);
      if (res.ok) setRecords(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const stats = useMemo(() => ({
    pending: records.filter((r) => r.status === "Pending at Security").length,
    cleared: records.filter((r) => r.status === "Outward Cleared").length,
    closed: records.filter((r) => r.status === "Closed").length,
  }), [records]);

  const recent = useMemo(() => records.slice(0, 6), [records]);
  const canClearOutward = activeRecord?.status === "Pending at Security";

  if (role !== "security") {
    return <div className="material-security-denied">Security access required.</div>;
  }

  const searchRecord = async () => {
    const id = scanValue.trim();
    if (!id) return setMessage("Enter challan number to continue.");
    try {
      setLoading(true);
      setMessage("");
      const res = await fetch(`http://localhost:5000/api/materials/${encodeURIComponent(id)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Challan not found");
      setActiveRecord(data);
    } catch (error) {
      setActiveRecord(null);
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  const clearOutward = async () => {
    if (!activeRecord) return;
    try {
      setBusy(true);
      const res = await fetch(`http://localhost:5000/api/materials/security/outward/${activeRecord._id || activeRecord.challanNumber}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ securityName }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to clear outward");
      setActiveRecord(data.record);
      setMessage(data.message || "Outward cleared");
      fetchRecords();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`dashboard-layout material-security-page ${darkMode ? "dark-mode" : ""}`}>
      <Sidebar role="security" />
      <div className="main-area">
        <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />
        <div className="ms-container">
          <div className="ms-hero">
            <div>
              <h2>Material Outward Security Desk</h2>
              <p>Verify challan, inspect supplier details, and clear outward movement from the gate.</p>
            </div>
            <button className="ms-top-btn" onClick={() => navigate("/material/security/inward")}>Open Inward Desk</button>
          </div>

          <div className="ms-stats">
            <div className="ms-stat"><h4>Pending</h4><p>{stats.pending}</p></div>
            <div className="ms-stat"><h4>Outward Cleared</h4><p>{stats.cleared}</p></div>
            <div className="ms-stat"><h4>Closed</h4><p>{stats.closed}</p></div>
          </div>

          <div className="ms-grid">
            <div className="ms-panel">
              <div className="ms-search">
                <input value={scanValue} onChange={(e) => setScanValue(e.target.value)} placeholder="Scan / Enter Challan Number" onKeyDown={(e) => e.key === "Enter" && searchRecord()} />
                <button onClick={searchRecord} disabled={loading}>{loading ? "Checking..." : "GO"}</button>
              </div>

              {message && <p className="ms-message">{message}</p>}

              {activeRecord && (
                <div className="ms-form-grid">
                  <div className="ms-card-block"><label>Challan</label><input value={activeRecord.challanNumber || ""} readOnly /></div>
                  <div className="ms-card-block"><label>Status</label><input value={activeRecord.status || ""} readOnly /></div>
                  <div className="ms-card-block"><label>Material Type</label><input value={activeRecord.materialType || ""} readOnly /></div>
                  <div className="ms-card-block"><label>Date</label><input value={activeRecord.requestDate || ""} readOnly /></div>
                  <div className="ms-card-block"><label>Request By</label><input value={activeRecord.requestBy || ""} readOnly /></div>
                  <div className="ms-card-block"><label>Department</label><input value={activeRecord.department || ""} readOnly /></div>
                  <div className="ms-card-block"><label>Supplier</label><input value={activeRecord.supplierName || ""} readOnly /></div>
                  <div className="ms-card-block"><label>Contact Person</label><input value={activeRecord.contactPerson || ""} readOnly /></div>
                  <div className="ms-card-block"><label>Mode</label><input value={activeRecord.modeOfTransport || ""} readOnly /></div>
                  <div className="ms-card-block"><label>Visitor Name</label><input value={activeRecord.visitorName || ""} readOnly /></div>

                  <div className="ms-full">
                    <h4>Item Summary</h4>
                    <div className="ms-item-list">
                      {(activeRecord.items || []).map((item, index) => (
                        <div className="ms-item-row" key={`${item.itemCode}-${index}`}>
                          <span>{item.itemCode}</span>
                          <span>{item.description}</span>
                          <span>{item.qty} {item.uom}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="ms-actions">
                    <button className="ms-btn ghost" onClick={() => navigate(`/material/view/${activeRecord._id || activeRecord.challanNumber}`)}>View Full Challan</button>
                    <button className="ms-btn primary" onClick={clearOutward} disabled={busy || !canClearOutward}>{busy ? "Submitting..." : "Clear Outward"}</button>
                  </div>
                </div>
              )}
            </div>

            <div className="ms-panel">
              <h3>Recent Outward Queue</h3>
              <div className="ms-queue">
                {recent.map((row) => (
                  <button key={row._id || row.challanNumber} className="ms-queue-row" onClick={() => { setScanValue(row.challanNumber); setActiveRecord(row); setMessage(""); }}>
                    <div>
                      <strong>{row.challanNumber}</strong>
                      <p>{row.supplierName}</p>
                    </div>
                    <span className={`ms-chip ${String(row.status || "").toLowerCase().replace(/\s+/g, "-")}`}>{row.status}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MaterialSecurityOutward;
