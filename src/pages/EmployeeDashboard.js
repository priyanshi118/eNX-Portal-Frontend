import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FaCalendarCheck, FaClock, FaFileSignature, FaPlusCircle, FaClipboardList } from "react-icons/fa";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../style/EmployeeDashboard.css";
    
function EmployeeDashboard() {
  const navigate = useNavigate();
  const currentUsername = (localStorage.getItem("username") || "").trim().toLowerCase();
  const currentRole = (localStorage.getItem("userRole") || "").trim().toLowerCase();
  const [darkMode, setDarkMode] = useState(
    localStorage.getItem("theme") === "dark"
  );
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    const fetchAppointments = async () => {
      try {
        setLoading(true);
        setError("");
        const response = await fetch("http://localhost:5000/api/appointments");
        if (!response.ok) {
          throw new Error("Failed to load appointments");
        }

        const data = await response.json();
        setAppointments(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.message || "Unable to fetch data");
      } finally {
        setLoading(false);
      }
    };

    fetchAppointments();
    const interval = setInterval(fetchAppointments, 30000);
    return () => clearInterval(interval);
  }, []);

  const today = new Date().toISOString().split("T")[0];
  const employeeAppointments = appointments.filter((item) => {
    const createdBy = (item.createdBy || "").toString().trim().toLowerCase();
    const createdByRole = (item.createdByRole || "").toString().trim().toLowerCase();
    return createdBy === currentUsername && createdByRole === currentRole;
  });

  const todayVisits = employeeAppointments.filter((item) => item.date === today).length;
  const pendingCount = employeeAppointments.filter((item) => item.status === "Pending").length;
  const approvedCount = employeeAppointments.filter((item) => item.status === "Approved").length;
  const upcomingCount = employeeAppointments.filter((item) => item.date && item.date > today).length;

  const recentAppointments = [...employeeAppointments].slice(0, 6);
  const upcomingAppointments = employeeAppointments
    .filter((item) => item.date && item.date >= today)
    .sort((a, b) => `${a.date} ${a.time || "00:00"}`.localeCompare(`${b.date} ${b.time || "00:00"}`))
    .slice(0, 4);

  return (
    <div className={`dashboard-layout employee-dashboard ${darkMode ? "dark-mode" : ""}`}>
      <Sidebar role="employee" />

      <div className="main-area">
        <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />

        <div className="dashboard-content">
          <div className="ed-header">
            <div>
              <h2>Employee Command Center</h2>
              <p>Track visitor flow, raise requests quickly, and monitor approvals in real time.</p>
            </div>
            <div className="ed-header-actions">
              <button className="ed-btn primary" onClick={() => navigate("/visitor-entry/create", { state: { role: "employee" } })}>
                <FaPlusCircle /> New Appointment
              </button>
              <button className="ed-btn ghost" onClick={() => navigate("/visitor-entry", { state: { role: "employee" } })}>
                <FaClipboardList /> Open Appointment List
              </button>
            </div>
          </div>

          <div className="stats-grid">
            <div className="ed-card metric">
              <div className="metric-icon"><FaCalendarCheck /></div>
              <div>
                <h4>Today Visits</h4>
                <p>{todayVisits}</p>
              </div>
            </div>

            <div className="ed-card metric pending">
              <div className="metric-icon"><FaClock /></div>
              <div>
                <h4>Pending Approvals</h4>
                <p>{pendingCount}</p>
              </div>
            </div>

            <div className="ed-card metric approved">
              <div className="metric-icon"><FaFileSignature /></div>
              <div>
                <h4>Approved Passes</h4>
                <p>{approvedCount}</p>
              </div>
            </div>

            <div className="ed-card metric upcoming">
              <div className="metric-icon"><FaCalendarCheck /></div>
              <div>
                <h4>Upcoming Visits</h4>
                <p>{upcomingCount}</p>
              </div>
            </div>
          </div>

          <div className="ed-grid">
            <div className="ed-card table-card">
              <div className="section-head">
                <h3>Recent Requests</h3>
                <span>{loading ? "Loading..." : `${recentAppointments.length} my records`}</span>
              </div>

              {error ? (
                <p className="ed-error">{error}</p>
              ) : (
                <div className="ed-table-wrap">
                  <table className="ed-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Visitor</th>
                        <th>Date</th>
                        <th>Time</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentAppointments.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="empty-cell">No requests available</td>
                        </tr>
                      ) : (
                        recentAppointments.map((item) => (
                          <tr key={item._id || item.appointmentId}>
                            <td>{item.appointmentId}</td>
                            <td>{item.visitor}</td>
                            <td>{item.date}</td>
                            <td>{item.time || "--"}</td>
                            <td>
                              <span className={`status-pill ${String(item.status || "Pending").toLowerCase()}`}>
                                {item.status || "Pending"}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="ed-card side-card">
              <div className="section-head">
                <h3>Upcoming Schedule</h3>
              </div>

              <div className="timeline">
                {upcomingAppointments.length === 0 ? (
                  <p className="empty-cell">No upcoming visits</p>
                ) : (
                  upcomingAppointments.map((item) => (
                    <div className="timeline-item" key={`up-${item._id || item.appointmentId}`}>
                      <div className="timeline-dot" />
                      <div>
                        <strong>{item.visitor}</strong>
                        <p>{item.date} {item.time ? `at ${item.time}` : ""}</p>
                        <small>{item.company}</small>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button
                className="ed-btn full"
                onClick={() => navigate("/visitor-entry", { state: { role: "employee" } })}
              >
                View Full Queue
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export default EmployeeDashboard;