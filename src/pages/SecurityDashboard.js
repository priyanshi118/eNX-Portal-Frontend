import React, { useEffect, useMemo, useState } from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../style/SecurityDashboard.css";

function SecurityDashboard() {
  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");
  const [appointments, setAppointments] = useState([]);
  const [scanValue, setScanValue] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("In");
  const [activeAppointment, setActiveAppointment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [formBusy, setFormBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [manualTime, setManualTime] = useState("");

  const getNowHHMM = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  };

  const toHHMM = (value) => {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  };

  useEffect(() => {
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const fetchAppointments = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/appointments");
      if (!response.ok) return;
      const data = await response.json();
      setAppointments(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    fetchAppointments();
    const interval = setInterval(fetchAppointments, 30000);
    return () => clearInterval(interval);
  }, []);

  const today = new Date().toISOString().split("T")[0];
  const stats = useMemo(() => {
    const todayAppointments = appointments.filter((a) => a.date === today).length;
    const upcomingAppointments = appointments.filter((a) => a.date && a.date > today).length;
    const inCount = appointments.filter((a) => a.securityStatus === "In").length;
    const outCount = appointments.filter((a) => a.securityStatus === "Out").length;
    const pendingScan = appointments.filter((a) => a.status === "Approved" && (!a.securityStatus || a.securityStatus === "Not Checked")).length;

    return { todayAppointments, upcomingAppointments, inCount, outCount, pendingScan };
  }, [appointments, today]);

  const recentSecurityLog = useMemo(() => {
    return appointments
      .filter((a) => a.securityStatus && a.securityStatus !== "Not Checked")
      .sort((a, b) => new Date(b.securityCheckedAt || b.updatedAt) - new Date(a.securityCheckedAt || a.updatedAt))
      .slice(0, 6);
  }, [appointments]);

  const handleScan = async () => {
    const id = scanValue.trim();
    if (!id) {
      setMessage("Please enter Appointment ID");
      return;
    }

    try {
      setLoading(true);
      setMessage("");
      const response = await fetch(`http://localhost:5000/api/appointments/${encodeURIComponent(id)}`);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Appointment not found");
      }

      // Check if appointment is approved by admin
      if (data.status !== "Approved") {
        setActiveAppointment(null);
        setMessage(`This appointment is ${data.status}. Admin approval required before security check.`);
        return;
      }

      setActiveAppointment(data);
      const currentSecurityStatus = String(data.securityStatus || "Not Checked");
      let nextStatus = "In";

      if (currentSecurityStatus === "In") {
        nextStatus = "Out";
      } else if (currentSecurityStatus === "Out") {
        nextStatus = "Out";
        setMessage("This appointment is already marked Out.");
      } else {
        nextStatus = "In";
      }

      setSelectedStatus(nextStatus);
      setManualTime(nextStatus === "Out" ? (toHHMM(data.securityOutAt) || getNowHHMM()) : (toHHMM(data.securityInAt) || getNowHHMM()));
    } catch (error) {
      setActiveAppointment(null);
      setMessage(error.message || "Unable to fetch appointment");
    } finally {
      setLoading(false);
    }
  };

  const handleSecuritySubmit = async () => {
    if (!activeAppointment) return;

    if (activeAppointment.securityStatus === "Out") {
      setMessage("This appointment is already marked Out.");
      return;
    }

    try {
      setFormBusy(true);
      setMessage("");
      const securityName = localStorage.getItem("username") || "security";

      const payload = {
        securityStatus: selectedStatus,
        securityCheckedBy: securityName,
      };

      // Add time if provided
      if (selectedStatus === "In" && manualTime) {
        payload.inTime = manualTime;
      }
      if (selectedStatus === "Out" && manualTime) {
        payload.outTime = manualTime;
      }

      const response = await fetch(`http://localhost:5000/api/appointments/security-check/${activeAppointment._id || activeAppointment.appointmentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Failed to update security status");
      }

      setActiveAppointment(data.appointment);
      setMessage(data.message || "Security status updated");
      const latestStatus = String(data.appointment?.securityStatus || "Not Checked");
      const nextStatus = latestStatus === "In" ? "Out" : "In";
      setSelectedStatus(nextStatus);
      setManualTime(getNowHHMM());
      fetchAppointments();
    } catch (error) {
      setMessage(error.message || "Unable to submit security status");
    } finally {
      setFormBusy(false);
    }
  };

  return (
    <div className={`dashboard-layout security-dashboard ${darkMode ? "dark-mode" : ""}`}>
      <Sidebar role="security" />
      <div className="main-area">
        <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />
        <div className="dashboard-content">
          <div className="sd-header">
            <div>
              <h2>Security Gate Dashboard</h2>
              <p>Scan appointment ID, verify details, and instantly mark visitor movement In or Out.</p>
            </div>
          </div>

          <div className="sd-stats">
            <div className="sd-card"><h4>Today's Appointments</h4><p>{stats.todayAppointments}</p></div>
            <div className="sd-card"><h4>Upcoming Appointments</h4><p>{stats.upcomingAppointments}</p></div>
            <div className="sd-card"><h4>Gate Pass In</h4><p>{stats.inCount}</p></div>
            <div className="sd-card"><h4>Gate Pass Out</h4><p>{stats.outCount}</p></div>
            <div className="sd-card"><h4>Pending Scan</h4><p>{stats.pendingScan}</p></div>
          </div>

          <div className="sd-grid">
            <div className="sd-panel">
              <div className="sd-panel-head">
                <h3>Security Check Form</h3>
              </div>

              <div className="scan-box">
                <input
                  value={scanValue}
                  onChange={(e) => setScanValue(e.target.value)}
                  placeholder="Scan / Enter Appointment ID"
                  onKeyDown={(e) => e.key === "Enter" && handleScan()}
                />
                <button onClick={handleScan} disabled={loading}>{loading ? "Searching..." : "Go"}</button>
              </div>

              {message && <p className="sd-message">{message}</p>}

              {activeAppointment && (
                <div className="sd-form-grid">
                  <div className="sd-field"><label>Appointment ID</label><input value={activeAppointment.appointmentId || ""} readOnly /></div>
                  <div className="sd-field"><label>Visitor Name</label><input value={activeAppointment.visitor || ""} readOnly /></div>
                  <div className="sd-field"><label>Visitor Company</label><input value={activeAppointment.company || ""} readOnly /></div>
                  <div className="sd-field"><label>Mobile Number</label><input value={activeAppointment.mobile || ""} readOnly /></div>
                  <div className="sd-field"><label>Purpose</label><input value={activeAppointment.purpose || ""} readOnly /></div>
                  <div className="sd-field"><label>Visit Type</label><input value={activeAppointment.visitType || ""} readOnly /></div>
                  <div className="sd-field"><label>Date</label><input value={activeAppointment.date || ""} readOnly /></div>
                  <div className="sd-field"><label>Time</label><input value={activeAppointment.time || ""} readOnly /></div>
                  <div className="sd-field"><label>Movement Type</label><input value={activeAppointment.movementType || "visitor"} readOnly /></div>
                  <div className="sd-field"><label>Courier Status</label><input value={activeAppointment.courierStatus || "Pending"} readOnly /></div>
                  <div className="sd-field"><label>Approval Status</label><input value={activeAppointment.status || "Pending"} readOnly /></div>
                  <div className="sd-field"><label>Security Action</label>
                    <select
                      value={selectedStatus}
                      onChange={(e) => {
                        const nextStatus = e.target.value;
                        setSelectedStatus(nextStatus);
                        setManualTime(getNowHHMM());
                      }}
                      disabled={activeAppointment.securityStatus === "Out"}
                    >
                      {(activeAppointment.securityStatus || "Not Checked") === "In" ? (
                        <option value="Out">Out</option>
                      ) : (
                        <option value="In">In</option>
                      )}
                      {(activeAppointment.securityStatus || "Not Checked") === "Not Checked" ? (
                        <option value="Out">Out</option>
                      ) : null}
                    </select>
                  </div>

                  <div className="sd-field">
                    <label>{selectedStatus === "Out" ? "Out Time" : "In Time"}</label>
                    <input
                      type="time"
                      value={manualTime}
                      onChange={(e) => setManualTime(e.target.value)}
                      disabled={activeAppointment.securityStatus === "Out"}
                    />
                  </div>

                  {activeAppointment.photo && (
                    <div className="sd-photo-wrap">
                      <img src={activeAppointment.photo} alt={activeAppointment.visitor || "Visitor"} className="sd-photo" />
                    </div>
                  )}

                  <button
                    className="sd-submit"
                    onClick={handleSecuritySubmit}
                    disabled={formBusy || activeAppointment.securityStatus === "Out"}
                  >
                    {formBusy ? "Submitting..." : `Mark ${selectedStatus}`}
                  </button>
                </div>
              )}
            </div>

            <div className="sd-panel">
              <div className="sd-panel-head">
                <h3>Recent Security Log</h3>
              </div>
              <div className="sd-log-list">
                {recentSecurityLog.length === 0 ? (
                  <p className="sd-empty">No IN/OUT activity yet</p>
                ) : (
                  recentSecurityLog.map((item) => (
                    <div className="sd-log-item" key={item._id || item.appointmentId}>
                      <div>
                        <strong>{item.visitor}</strong>
                        <p>{item.appointmentId} | {item.company}</p>
                        <small>{item.date} {item.time || ""}</small>
                      </div>
                      <span className={`sd-chip ${String(item.securityStatus || "Not Checked").toLowerCase()}`}>
                        {item.securityStatus}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SecurityDashboard;
