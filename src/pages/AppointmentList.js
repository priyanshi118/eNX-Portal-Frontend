import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Topbar from "../components/Topbar";
import "../style/AppointmentList.css";

function AppointmentList() {
  const navigate = useNavigate();
  const userRole = (localStorage.getItem("userRole") || "").toLowerCase();
  const [appointments, setAppointments] = useState([]);
  const [darkMode, setDarkMode] = useState(false);

  const fetchAppointments = () => {
    fetch("http://localhost:5000/api/appointments")
      .then((res) => res.json())
      .then((data) => setAppointments(data))
      .catch((err) => console.log(err));
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const handleDelete = async (id) => {
    if (!id) {
      alert("Unable to delete: missing appointment id");
      return;
    }

    const shouldDelete = window.confirm("Delete this appointment?");
    if (!shouldDelete) return;

    try {
      const response = await fetch(`http://localhost:5000/api/appointments/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to delete appointment");
      }

      setAppointments((prev) =>
        prev.filter((item) => (item._id || item.appointmentId) !== id)
      );
    } catch (error) {
      alert(error.message);
    }
  };

  return (
    <div className={`page-container ${darkMode ? "dark-mode" : ""}`}>

      <Topbar
        darkMode={darkMode}
        setDarkMode={setDarkMode}
      />

      <div className="page-header">
        <h2>Visitor Appointments</h2>

        <button
          className="primary-btn"
          onClick={() => navigate("/visitor-entry/create", { state: { role: userRole } })}
        >
          + New Appointment
        </button>
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Date</th>
              <th>Time</th>
              <th>Company</th>
              <th>Visitor</th>
              <th>Photo</th>
              <th>Mobile</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {appointments.length === 0 ? (
              <tr>
                <td colSpan="9" style={{ textAlign: "center", padding: "20px" }}>
                  No Appointments Found
                </td>
              </tr>
            ) : (
              appointments.map((a) => (
                <tr key={a._id || a.appointmentId}>
                  <td>{a.appointmentId}</td>
                  <td>{a.date}</td>
                  <td>{a.time}</td>
                  <td>{a.company}</td>
                  <td>{a.visitor}</td>
                  <td>
                    {a.photo ? (
                      <img src={a.photo} alt={a.visitor || "Visitor"} className="visitor-thumb" />
                    ) : (
                      <span className="no-photo">--</span>
                    )}
                  </td>
                  <td>{a.mobile}</td>
                  <td>
                    <span className={`status-badge ${a.status}`}>
                      {a.status || "Pending"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="edit-btn"
                        onClick={() => navigate(`/visitor-entry/edit/${a._id || a.appointmentId}`, { state: { role: userRole } })}
                      >
                        Edit
                      </button>
                      {a.status !== "Approved" && (
                        <button
                          className="delete-btn"
                          onClick={() => handleDelete(a._id || a.appointmentId)}
                        >
                          Delete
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
  );
}

export default AppointmentList;