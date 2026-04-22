import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../style/MaterialSecurity.css";

function MaterialSecurityInward() {
  const navigate = useNavigate();
  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const securityName = localStorage.getItem("username") || "security";
  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");
  const [scanValue, setScanValue] = useState("");
  const [queueSearch, setQueueSearch] = useState("");
  const [queuePage, setQueuePage] = useState(1);
  const [records, setRecords] = useState([]);
  const [record, setRecord] = useState(null);
  const [exceptionType, setExceptionType] = useState("Auto");
  const [exceptionRemark, setExceptionRemark] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const queuePageSize = 6;

  const loadRecords = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/materials");
      const data = await res.json().catch(() => []);
      if (res.ok) {
        setRecords(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const stats = useMemo(() => ({
    total: records.length,
    pendingOutward: records.filter((row) => row.status === "Pending at Security").length,
    awaitingInward: records.filter((row) => row.status === "Outward Cleared").length,
    exception: records.filter((row) => String(row.status || "").startsWith("Exception -")).length,
    closed: records.filter((row) => row.status === "Closed").length,
  }), [records]);

  const inwardQueueRecords = useMemo(
    () => records.filter((row) => row.status === "Outward Cleared" || row.status === "Returned Inward" || row.status === "Closed" || String(row.status || "").startsWith("Exception -")),
    [records]
  );

  const filteredAwaitingInward = useMemo(() => {
    const query = queueSearch.trim().toLowerCase();
    if (!query) return inwardQueueRecords;
    return inwardQueueRecords.filter((row) => {
      const blob = [
        row.challanNumber,
        row.requestBy,
        row.department,
        row.supplierName,
        row.visitorName,
        row.visitorCompany,
      ]
        .join(" ")
        .toLowerCase();
      return blob.includes(query);
    });
  }, [inwardQueueRecords, queueSearch]);

  const queueTotalPages = useMemo(
    () => Math.max(1, Math.ceil(filteredAwaitingInward.length / queuePageSize)),
    [filteredAwaitingInward.length]
  );

  const displayedAwaitingInward = useMemo(() => {
    const start = (queuePage - 1) * queuePageSize;
    return filteredAwaitingInward.slice(start, start + queuePageSize);
  }, [filteredAwaitingInward, queuePage]);

  const totals = useMemo(() => ({
    qty: (record?.items || []).reduce((sum, item) => sum + (Number(item.qty) || 0), 0),
    received: (record?.items || []).reduce((sum, item) => sum + (Number(item.receivedQty) || 0), 0),
  }), [record]);
  const canProcessInward = record?.status === "Outward Cleared";
  const canRaiseNotReturned = record?.status === "Outward Cleared";
  const inwardBlockReason = useMemo(() => {
    if (!record) return "";
    if (record.status === "Pending at Security") {
      return "Inward processing is available only after this challan is cleared in the Outward Desk.";
    }
    if (record.status === "Closed") {
      return "This challan is already closed after employee receipt confirmation.";
    }
    if (record.status === "Returned Inward") {
      return "Security inward is complete. Waiting for employee to mark final receipt.";
    }
    if (String(record.status || "").startsWith("Exception -")) {
      return "This challan is in exception workflow and requires admin resolution.";
    }
    if (!canProcessInward) {
      return `Current status: ${record.status}. Inward processing is allowed only when status is 'Outward Cleared'.`;
    }
    return "";
  }, [record, canProcessInward]);

  useEffect(() => {
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    loadRecords();
  }, []);

  useEffect(() => {
    setQueuePage(1);
  }, [queueSearch]);

  useEffect(() => {
    if (queuePage > queueTotalPages) {
      setQueuePage(queueTotalPages);
    }
  }, [queuePage, queueTotalPages]);

  if (role !== "security") {
    return <div className="material-security-denied">Security access required.</div>;
  }

  const searchRecord = async () => {
    const id = scanValue.trim();
    if (!id) return setMessage("Enter challan number to open inward form.");
    try {
      setMessage("");
      const res = await fetch(`http://localhost:5000/api/materials/${encodeURIComponent(id)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Challan not found");
      setRecord({
        ...data,
        items: (data.items || []).map((item) => ({ ...item, receivedQty: item.receivedQty || item.qty || 0 })),
      });
      setExceptionType("Auto");
      setExceptionRemark("");
    } catch (error) {
      setRecord(null);
      setMessage(error.message);
    }
  };

  const onReceivedQtyChange = (index, value) => {
    setRecord((prev) => ({
      ...prev,
      items: prev.items.map((item, idx) => {
        if (idx !== index) return item;
        const nextValue = Number(value || 0);
        return {
          ...item,
          receivedQty: Math.max(0, Math.min(nextValue, Number(item.qty) || 0)),
        };
      }),
    }));
  };

  const submitInward = async () => {
    if (!record) return;
    try {
      setBusy(true);
      const res = await fetch(`http://localhost:5000/api/materials/security/inward/${record._id || record.challanNumber}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          securityName,
          exceptionType: exceptionType === "Auto" ? "" : exceptionType,
          exceptionRemark,
          items: (record.items || []).map((item) => ({ itemCode: item.itemCode, receivedQty: Number(item.receivedQty || 0) })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to submit inward");
      setRecord(data.record);
      setMessage(data.message || "Inward processed. Employee receipt pending");
      loadRecords();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  const raiseNotReturnedException = async () => {
    if (!record) return;
    try {
      setBusy(true);
      const res = await fetch(`http://localhost:5000/api/materials/security/exception/not-returned/${record._id || record.challanNumber}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ securityName, exceptionRemark }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to raise not-returned exception");
      setRecord(data.record);
      setMessage(data.message || "Not-returned exception raised");
      loadRecords();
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
              <h2>Material Inward Desk</h2>
              <p>Scan challan, auto-load outward details, enter received quantity, and hand over for employee receipt.</p>
            </div>
            <button className="ms-top-btn" onClick={() => navigate("/material/security/outward")}>Open Outward Desk</button>
          </div>

          <div className="ms-stats">
            <div className="ms-stat"><h4>Total Challans</h4><p>{stats.total}</p></div>
            <div className="ms-stat"><h4>Pending Outward</h4><p>{stats.pendingOutward}</p></div>
            <div className="ms-stat"><h4>Awaiting Inward</h4><p>{stats.awaitingInward}</p></div>
            <div className="ms-stat"><h4>Exception Open</h4><p>{stats.exception}</p></div>
            <div className="ms-stat"><h4>Closed</h4><p>{stats.closed}</p></div>
          </div>

          <div className="ms-panel">
            <div className="ms-search">
              <input value={scanValue} onChange={(e) => setScanValue(e.target.value)} placeholder="Enter challan number for inward" onKeyDown={(e) => e.key === "Enter" && searchRecord()} />
              <button onClick={searchRecord}>Load</button>
            </div>

            {message && <p className="ms-message">{message}</p>}

            {record && (
              <div className="ms-form-grid">
                <div className="ms-card-block"><label>Challan</label><input value={record.challanNumber || ""} readOnly /></div>
                <div className="ms-card-block"><label>Status</label><input value={record.status || ""} readOnly /></div>
                <div className="ms-card-block"><label>Request By</label><input value={record.requestBy || ""} readOnly /></div>
                <div className="ms-card-block"><label>Department</label><input value={record.department || ""} readOnly /></div>
                <div className="ms-card-block"><label>Supplier</label><input value={record.supplierName || ""} readOnly /></div>
                <div className="ms-card-block"><label>GST No.</label><input value={record.gstNo || ""} readOnly /></div>
                <div className="ms-card-block"><label>Transport Mode</label><input value={record.modeOfTransport || ""} readOnly /></div>
                <div className="ms-card-block"><label>Visitor Company</label><input value={record.visitorCompany || ""} readOnly /></div>
                <div className="ms-card-block"><label>Visitor Name</label><input value={record.visitorName || ""} readOnly /></div>

                <div className="ms-full">
                  <h4>Received Material</h4>
                  <div className="ms-item-table-wrap">
                    <table className="ms-item-table">
                      <thead>
                        <tr><th>Item Code</th><th>Description</th><th>UOM</th><th>Qty</th><th>Received Qty</th></tr>
                      </thead>
                      <tbody>
                        {(record.items || []).map((item, index) => (
                          <tr key={`${item.itemCode}-${index}`}>
                            <td>{item.itemCode}</td>
                            <td>{item.description}</td>
                            <td>{item.uom}</td>
                            <td>{item.qty}</td>
                            <td><input type="number" min="0" max={item.qty} value={item.receivedQty} onChange={(e) => onReceivedQtyChange(index, e.target.value)} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="ms-summary-row">
                  <span>Total Qty: <strong>{totals.qty}</strong></span>
                  <span>Total Received: <strong>{totals.received}</strong></span>
                </div>

                <div className="ms-card-block">
                  <label>Exception Type (Optional)</label>
                  <select value={exceptionType} onChange={(e) => setExceptionType(e.target.value)} disabled={!canProcessInward || busy}>
                    <option value="Auto">Auto (based on received qty)</option>
                    <option value="Partial Return">Partial Return</option>
                    <option value="Damaged Return">Damaged Return</option>
                  </select>
                </div>

                <div className="ms-card-block">
                  <label>Exception Remark</label>
                  <input
                    value={exceptionRemark}
                    onChange={(e) => setExceptionRemark(e.target.value)}
                    placeholder="Add return issue details if any"
                    disabled={busy}
                  />
                </div>

                <div className="ms-actions">
                  <button className="ms-btn ghost" onClick={() => navigate(`/material/view/${record._id || record.challanNumber}`)}>View Challan</button>
                  <button className="ms-btn primary" onClick={submitInward} disabled={busy || !canProcessInward} title={inwardBlockReason || "Submit inward"}>{busy ? "Submitting..." : "Submit Inward"}</button>
                  <button className="ms-btn reject" onClick={raiseNotReturnedException} disabled={busy || !canRaiseNotReturned}>Raise Not Returned</button>
                </div>
                {inwardBlockReason && <p className="ms-message">{inwardBlockReason}</p>}
              </div>
            )}
          </div>

          <div className="ms-panel">
            <h3>Inward Queue (Awaiting + Returned + Exception + Closed)</h3>
            <div className="ms-search">
              <input
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                placeholder="Search by challan, requester, department, supplier, or visitor"
              />
            </div>

            {filteredAwaitingInward.length > queuePageSize && (
              <p className="ms-message">
                Showing page {queuePage} of {queueTotalPages}. Each page displays up to {queuePageSize} records.
              </p>
            )}

            <div className="ms-item-table-wrap">
              <table className="ms-item-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Challan</th>
                    <th>Requested By</th>
                    <th>Department</th>
                    <th>Supplier</th>
                    <th>Visitor</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedAwaitingInward.map((row) => (
                    <tr key={row._id || row.challanNumber}>
                      <td>{String(row._id || "").slice(-6)}</td>
                      <td>{row.challanNumber}</td>
                      <td>{row.requestBy || "--"}</td>
                      <td>{row.department || "--"}</td>
                      <td>{row.supplierName || "--"}</td>
                      <td>{row.visitorName || "--"}</td>
                      <td>{row.requestDate || "--"}</td>
                      <td>
                        <span className={`ms-chip ${String(row.status || "").toLowerCase().replace(/\s+/g, "-")}`}>
                          {row.status || "--"}
                        </span>
                      </td>
                      <td>
                        <div className="d-flex gap-2 flex-wrap">
                          <button
                            className="ms-btn ghost"
                            onClick={() => {
                              setScanValue(row.challanNumber || "");
                              setRecord({
                                ...row,
                                items: (row.items || []).map((item) => ({ ...item, receivedQty: item.receivedQty || item.qty || 0 })),
                              });
                              setMessage("");
                            }}
                          >
                            Open
                          </button>
                          <button className="ms-btn primary" onClick={() => navigate(`/material/view/${row._id || row.challanNumber}`)}>
                            View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {displayedAwaitingInward.length === 0 && (
                    <tr>
                      <td colSpan="9">No matching records found in inward queue.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {filteredAwaitingInward.length > queuePageSize && (
              <div className="ms-actions mt-3">
                <button
                  className="ms-btn ghost"
                  onClick={() => setQueuePage((prev) => Math.max(1, prev - 1))}
                  disabled={queuePage === 1}
                >
                  Previous
                </button>
                <button
                  className="ms-btn primary"
                  onClick={() => setQueuePage((prev) => Math.min(queueTotalPages, prev + 1))}
                  disabled={queuePage === queueTotalPages}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default MaterialSecurityInward;
