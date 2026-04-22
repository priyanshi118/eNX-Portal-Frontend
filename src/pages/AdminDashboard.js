import React, { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import Charts from "../components/Charts";

import "../style/AdminDashboard.css";

function AdminDashboard() {
  const [appointments, setAppointments] = useState([]);
  const [darkMode, setDarkMode] = useState(
    localStorage.getItem("theme") === "dark"
  );
  const [stats, setStats] = useState({
    todayVisitors: 0,
    pendingApprovals: 0,
    approvedPasses: 0,
    rejectedCount: 0,
    courierReceived: 0,
  });

  // Fetch appointments
  useEffect(() => {
    fetchAppointments();
    // Refresh every 30 seconds
    const interval = setInterval(fetchAppointments, 30000);
    return () => clearInterval(interval);
  }, []);
  useEffect(() => {
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const fetchAppointments = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/appointments");
      const data = await res.json();
      setAppointments(data);

      // Calculate stats
      const today = new Date().toISOString().split("T")[0];
      const todayVisitors = data.filter((a) => a.date === today).length;
      const pendingApprovals = data.filter((a) => a.status === "Pending").length;
      const approvedPasses = data.filter((a) => a.status === "Approved" && a.passPageId).length;
      const rejectedCount = data.filter((a) => a.status === "Rejected").length;
      const courierReceived = data.filter((a) => {
        const movement = (a.movementType || "").toLowerCase();
        if (movement) {
          return movement === "courier" && String(a.courierStatus || "Pending") === "Received";
        }

        const content = `${a.purpose || ""} ${a.visitType || ""}`.toLowerCase();
        const isCourier = content.includes("courier") || content.includes("parcel") || content.includes("shipment");
        return isCourier && a.status === "Approved";
      }).length;

      setStats({
        todayVisitors,
        pendingApprovals,
        approvedPasses,
        rejectedCount,
        courierReceived,
      });
    } catch (err) {
      console.error("Error fetching appointments:", err);
    }
  };

  // utility helper
  const approveAppointment = async (appointmentId, visitorName) => {
    try {
      const res = await fetch(`http://localhost:5000/api/appointments/status/${appointmentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "Approved",
          approvedBy: "Admin",
        }),
      });
      
      console.log("Response status:", res.status);
      const responseData = await res.json();
      console.log("Response data:", responseData);
      
      if (res.ok && responseData.appointment) {
        const appointment = responseData.appointment;
        console.log(` Approved: ${visitorName}`, appointment);
        const whatsappNote = appointment?.whatsappSent
          ? " WhatsApp message sent."
          : appointment?.whatsappError
            ? ` WhatsApp message failed: ${appointment.whatsappError}`
            : " WhatsApp message status unavailable.";

        alert(` Appointment approved! QR & PassPage generated for ${visitorName}.${whatsappNote}`);
        fetchAppointments();
      } else {
        console.error("Unexpected response:", responseData);
        alert(" Error approving appointment: " + (responseData?.message || "Unknown error"));
      }
    } catch (error) {
      console.error("Error in approveAppointment:", error);
      alert(" Error approving appointment: " + error.message);
    }
  };

  const rejectAppointment = async (appointmentId) => {
    try {
      const res = await fetch(`http://localhost:5000/api/appointments/status/${appointmentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Rejected", approvedBy: "Admin" }),
      });
      if (res.ok) {
        alert(" Appointment rejected");
        fetchAppointments();
      } else {
        alert(" Error rejecting appointment");
      }
    } catch (error) {
      console.error("Error rejecting appointment:", error);
      alert(" Error rejecting appointment: " + error.message);
    }
  };

  // Get pending appointments for approval
  const pendingAppointments = appointments.filter((a) => a.status === "Pending").slice(0, 5);

  return (
    <div className={`dashboard-layout admin-dashboard ${darkMode ? "dark-mode" : ""}`}>
      <Sidebar role="admin" />

      <div className="main-area">
        <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />

        <div className="dashboard-content">

          {/* ===== Stats Cards ===== */}
          <div className="stats-grid">
            <div className="card">
              <h4>Today's Visitors</h4>
              <p>{stats.todayVisitors}</p>
            </div>

            <div className="card alert">
              <h4>Pending Approvals</h4>
              <p>{stats.pendingApprovals}</p>
            </div>

            <div className="card">
              <h4>Active Passes</h4>
              <p>{stats.approvedPasses}</p>
            </div>

            <div className="card danger">
              <h4>Rejected</h4>
              <p>{stats.rejectedCount}</p>
            </div>

            <div className="card">
              <h4>Courier Received</h4>
              <p>{stats.courierReceived}</p>
            </div>
          </div>

          {/* ===== Pending Approvals ===== */}
          <div className="table-row">
            <div className="table-card" style={{ gridColumn: "1 / -1" }}>
              <h3> Pending Visitor Approvals</h3>
              {pendingAppointments.length === 0 ? (
                <p style={{ padding: "20px", textAlign: "center" }}>
                   All appointments approved!
                </p>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Appointment ID</th>
                      <th>Visitor</th>
                      <th>Photo</th>
                      <th>Company</th>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Purpose</th>
                      <th>Mobile</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingAppointments.map((apt) => (
                      <tr key={apt._id}>
                        <td data-label="ID">{apt.appointmentId}</td>
                        <td data-label="Visitor">{apt.visitor}</td>
                        <td data-label="Photo">
                          {apt.photo ? (
                            <img
                              src={apt.photo}
                              alt={apt.visitor || "Visitor"}
                              className="admin-photo-thumb"
                            />
                          ) : (
                            <span className="no-photo">--</span>
                          )}
                        </td>
                        <td data-label="Company">{apt.company}</td>
                        <td data-label="Date">{apt.date}</td>
                        <td data-label="Time">{apt.time}</td>
                        <td data-label="Purpose">{apt.purpose}</td>
                        <td data-label="Mobile">{apt.mobile}</td>
                        <td data-label="Action" className="action-cell">
                          <div className="action-buttons">
                            <button
                              className="approve-btn"
                              onClick={() => approveAppointment(apt._id, apt.visitor)}
                              title="Approve - Generates QR & PassPage"
                            >
                              Approve
                            </button>
                            <button
                              className="reject-btn"
                              onClick={() => rejectAppointment(apt._id)}
                              title="Reject this appointment"
                            >
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* ===== Tables Row ===== */}
          <div className="table-row">

            {/* Visitors */}
            <div className="table-card">
              <h3>Recent Visitors (Approved)</h3>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Company</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments
                    .filter((a) => a.status === "Approved")
                    .slice(0, 5)
                    .map((apt, idx) => (
                      <tr key={idx}>
                        <td>{apt.visitor}</td>
                        <td>{apt.company}</td>
                        <td>
                          <span className="status-badge">Approved</span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <Charts />

            {/* Material */}
            <div className="table-card">
              <h3>Material Movement</h3>
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Department</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Laptop</td>
                    <td>IT</td>
                    <td>Pending</td>
                  </tr>
                  <tr>
                    <td>Tools</td>
                    <td>Production</td>
                    <td>Approved</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Courier */}
            <div className="table-card">
              <h3>Courier Activity</h3>
              <table>
                <thead>
                  <tr>
                    <th>Courier</th>
                    <th>Department</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>BlueDart</td>
                    <td>HR</td>
                    <td>Received</td>
                  </tr>
                  <tr>
                    <td>DTDC</td>
                    <td>Accounts</td>
                    <td>Pending</td>
                  </tr>
                </tbody>
              </table>
            </div>

          </div>

        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;

