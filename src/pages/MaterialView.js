import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../style/MaterialCreate.css";

function MaterialView() {
  const { materialId } = useParams();
  const navigate = useNavigate();
  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const backPath = role === "security" ? "/material/security/outward" : "/material";
  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");
  const [record, setRecord] = useState(null);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`http://localhost:5000/api/materials/${materialId}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Unable to load record");
        setRecord(data);
      } catch (e) {
        setError(e.message);
      }
    };

    load();
  }, [materialId]);

  const totalQty = useMemo(() => (record?.items || []).reduce((sum, it) => sum + (Number(it.qty) || 0), 0), [record]);
  const totalValue = useMemo(() => (record?.items || []).reduce((sum, it) => sum + (Number(it.approxValue) || 0), 0), [record]);

  const markAsReceived = async () => {
    if (!record) return;
    const confirmed = window.confirm("Confirm final receipt? This will close the challan.");
    if (!confirmed) return;
    try {
      setBusy(true);
      setActionMessage("");
      const employeeName = localStorage.getItem("username") || record.requestBy || "employee";
      const identifier = record._id || record.challanNumber;
      const res = await fetch(`http://localhost:5000/api/materials/employee/received/${identifier}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to mark received");
      setRecord(data.record);
      setActionMessage(data.message || "Material marked as received");
    } catch (e) {
      setActionMessage(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`dashboard-layout material-create-page ${darkMode ? "dark-mode" : ""}`}>
      <Sidebar role={role || "employee"} />
      <div className="main-area">
        <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />

        <div className="mc-container">
          <div className="mc-head">
            <h2>Material Request Detail</h2>
            <p>Challan view with all submitted fields and item rows.</p>
          </div>

          {error && <p className="mc-message">{error}</p>}
          {actionMessage && <p className="mc-message">{actionMessage}</p>}

          {record && (
            <>
              <div className="mc-card">
                <h3>Summary</h3>
                <div className="mc-fields">
                  <label>Challan Number<input value={record.challanNumber || ""} readOnly /></label>
                  <label>Status<input value={record.status || ""} readOnly /></label>
                  <label>Material Type<input value={record.materialType || ""} readOnly /></label>
                  <label>Request Date<input value={record.requestDate || ""} readOnly /></label>
                  <label>Request By<input value={record.requestBy || ""} readOnly /></label>
                  <label>Department<input value={record.department || ""} readOnly /></label>
                  <label>Supplier<input value={record.supplierName || ""} readOnly /></label>
                  <label>Mode Of Transport<input value={record.modeOfTransport || ""} readOnly /></label>
                  <label>Admin Approved By<input value={record.adminApprovedBy || "--"} readOnly /></label>
                  <label>Admin Rejected By<input value={record.adminRejectedBy || "--"} readOnly /></label>
                  <label>Admin Remark<input value={record.adminRemark || "--"} readOnly /></label>
                  <label>Inward SLA (Hours)<input value={record.inwardSlaHours || "--"} readOnly /></label>
                  <label>Inward Due By<input value={record.inwardDueAt ? new Date(record.inwardDueAt).toLocaleString() : "--"} readOnly /></label>
                  <label>Escalated<input value={record.isEscalated ? "Yes" : "No"} readOnly /></label>
                  <label>Escalation Remark<input value={record.escalationRemark || "--"} readOnly /></label>
                  <label>Exception Type<input value={record.exceptionType || "--"} readOnly /></label>
                  <label>Exception Raised By<input value={record.exceptionRaisedBy || "--"} readOnly /></label>
                  <label>Exception Remark<input value={record.exceptionRemark || "--"} readOnly /></label>
                  <label>Exception Resolved By<input value={record.exceptionResolvedBy || "--"} readOnly /></label>
                  <label>Resolution Remark<input value={record.exceptionResolutionRemark || "--"} readOnly /></label>
                  <label>Outward Cleared By<input value={record.outwardClearedBy || "--"} readOnly /></label>
                  <label>Inward Processed By<input value={record.inwardProcessedBy || "--"} readOnly /></label>
                  <label>Employee Received By<input value={record.employeeReceivedBy || "--"} readOnly /></label>
                  <label>Employee Received At<input value={record.employeeReceivedAt ? new Date(record.employeeReceivedAt).toLocaleString() : "--"} readOnly /></label>
                </div>
              </div>

              <div className="mc-card">
                <h3>Items</h3>
                <div className="mc-item-table-wrap">
                  <table className="mc-item-table">
                    <thead>
                      <tr><th>Item Code</th><th>Description</th><th>UOM</th><th>Qty</th><th>Received Qty</th><th>Approx Value</th></tr>
                    </thead>
                    <tbody>
                      {(record.items || []).map((it, idx) => (
                        <tr key={idx}>
                          <td>{it.itemCode}</td>
                          <td>{it.description}</td>
                          <td>{it.uom}</td>
                          <td>{it.qty}</td>
                          <td>{it.receivedQty || 0}</td>
                          <td>{it.approxValue}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mc-summary">
                  <span>Total Qty: <strong>{totalQty}</strong></span>
                  <span>Total Approx Value: <strong>{totalValue}</strong></span>
                </div>
                <div className="mc-actions">
                  {role === "employee" && record.status === "Returned Inward" && (
                    <button className="mc-btn primary" onClick={markAsReceived} disabled={busy}>
                      {busy ? "Submitting..." : "Mark as Received"}
                    </button>
                  )}
                  <button className="mc-btn" onClick={() => navigate(backPath)}>Back to List</button>
                </div>
              </div>

              <div className="mc-card">
                <h3>Audit Trail</h3>
                <div className="mc-item-table-wrap">
                  <table className="mc-item-table">
                    <thead>
                      <tr>
                        <th>When</th>
                        <th>Action</th>
                        <th>Actor</th>
                        <th>From</th>
                        <th>To</th>
                        <th>Remark</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(record.auditTrail || []).length === 0 ? (
                        <tr><td colSpan="6">No audit entries available.</td></tr>
                      ) : (
                        [...(record.auditTrail || [])]
                          .sort((a, b) => new Date(b.at || 0).getTime() - new Date(a.at || 0).getTime())
                          .map((entry, idx) => (
                            <tr key={`${entry.at || "time"}-${idx}`}>
                              <td>{entry.at ? new Date(entry.at).toLocaleString() : "--"}</td>
                              <td>{entry.action || "--"}</td>
                              <td>{entry.actorName || "--"} ({entry.actorRole || "--"})</td>
                              <td>{entry.fromStatus || "--"}</td>
                              <td>{entry.toStatus || "--"}</td>
                              <td>{entry.remark || "--"}</td>
                            </tr>
                          ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default MaterialView;
