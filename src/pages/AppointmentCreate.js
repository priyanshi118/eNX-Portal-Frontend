import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import "../style/style.css";                                              
import "../style/AppointmentCreate.css";

function AppointmentCreate() {
  const navigate = useNavigate();
  const location = useLocation();
  const { appointmentMongoId } = useParams();
  const isEditMode = Boolean(appointmentMongoId);

  const roleFromStorage = (localStorage.getItem("userRole") || "").toLowerCase();
  const usernameFromStorage = (localStorage.getItem("username") || "").trim();
  const roleFromState = (location.state?.role || "").toLowerCase();
  const isCourierRoute = location.pathname === "/courier/new";
  const isCourierEntryFlow = isCourierRoute || location.state?.entryType === "courier";
  const activeRole = roleFromStorage || roleFromState;
  const isAdmin = activeRole === "admin";
  const isEmployee = activeRole === "employee";
  const isSecurity = activeRole === "security";
  const backPath = isCourierEntryFlow ? "/courier" : "/visitor-entry";
  const defaultMovementType = isCourierEntryFlow ? "courier" : "visitor";

  const [appointmentId, setAppointmentId] = useState("");

  useEffect(() => {
    if (isEditMode) return;
    const random = Math.floor(100000 + Math.random() * 900000);
    setAppointmentId("AP" + random);
  }, [isEditMode]);

  const [form, setForm] = useState({
    company: "",
    visitor: "",
    mobile: "",
    purpose: "",
    visitType: "",
    movementType: defaultMovementType,
    courierStatus: "Pending",
    date: "",
    time: "",
    photo: "",
  }); 

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  useEffect(() => {
    if (!isEditMode) return;

    const fetchAppointment = async () => {
      try {
        const res = await fetch(`http://localhost:5000/api/appointments/${appointmentMongoId}`);
        if (!res.ok) throw new Error("Unable to fetch appointment");

        const data = await res.json();
        setAppointmentId(data.appointmentId || "");
        setForm({
          company: data.company || "",
          visitor: data.visitor || "",
          mobile: data.mobile || "",
          purpose: data.purpose || "",
          visitType: data.visitType || "",
          movementType: data.movementType || "visitor",
          courierStatus: data.courierStatus || "Pending",
          date: data.date || "",
          time: data.time || "",
          photo: data.photo || "",
        });
      } catch (error) {
        alert("Failed to load appointment for edit");
      }
    };

    fetchAppointment();
  }, [isEditMode, appointmentMongoId]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const toDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const compressDataUrl = (dataUrl, maxWidth = 900, maxHeight = 900, quality = 0.72) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Invalid image"));
      img.src = dataUrl;
    });

  const handleGalleryUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await toDataUrl(file);
      const compressed = await compressDataUrl(dataUrl);
      setForm((prev) => ({ ...prev, photo: compressed }));
    } catch (err) {
      alert("Failed to read image file");
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      setCameraOpen(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      }, 0);
    } catch (err) {
      alert("Camera access denied or unavailable");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const captureFromCamera = () => {
    if (!videoRef.current) return;

    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480
    const ctx = canvas.getContext("2d");
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);

    const rawDataUrl = canvas.toDataURL("image/jpeg", 0.82);
    compressDataUrl(rawDataUrl)
      .then((compressed) => {
        setForm((prev) => ({ ...prev, photo: compressed }));
      })
      .catch(() => {
        setForm((prev) => ({ ...prev, photo: rawDataUrl }));
      })
      .finally(() => {
        stopCamera();
      });
  };

  const handleSubmit = async () => {
    if (!form.company || !form.visitor) {
      alert("Please fill required fields");
      return;
    }

    try {
      const requestUrl = isEditMode
        ? `http://localhost:5000/api/appointments/${appointmentMongoId}`
        : "http://localhost:5000/api/appointments/create";

      const requestMethod = isEditMode ? "PUT" : "POST";

      const response = await fetch(requestUrl, {
        method: requestMethod,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          appointmentId,
          ...form,
          status: "Pending",
          createdBy: usernameFromStorage || null,
          createdByRole: activeRole || null,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const message = errorData.error || `Server error: ${response.status}`;
        throw new Error(message);
      }
 
      await response.json();

      if (isEditMode) {
        alert("Appointment updated successfully");
      } else {
        const createdLabel = isCourierEntryFlow ? "Courier entry" : "Appointment";
        alert(` ${createdLabel} created!\n\nID: ${appointmentId}\n\n📱 Confirmation message sent to your WhatsApp number.\n\nWaiting for admin approval...`);
      }

      // Redirect to appointment list
      navigate(backPath);

    } catch (error) {
      console.log(error);
      alert(" Error saving appointment: " + error.message);
    }
  };

  return (
    <div className="page-container appointment-create-page py-3 py-md-4">
      <div className="container-xl">
        <div className="create-header d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h2 className="create-title mb-1">
              {isEditMode ? "Edit Appointment" : isCourierEntryFlow ? "Create Courier Entry" : "Create Appointment"}
            </h2>
            <p className="create-subtitle mb-0">
              {isCourierEntryFlow
                ? "Capture courier packet details quickly with status-ready fields"
                : "Fast visitor onboarding with clean details capture"}
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-outline-secondary" onClick={() => navigate(backPath)}>
              {isCourierEntryFlow ? "Back to Courier Desk" : "Back to List"}
            </button>
            {isAdmin && (
              <button className="btn btn-primary" onClick={() => navigate("/admin-dashboard")}>
                Go to Admin Dashboard
              </button>
            )}
            {isEmployee && (
              <button className="btn btn-primary" onClick={() => navigate("/employee-dashboard")}>
                Go to Employee Dashboard
              </button>
            )}
            {isSecurity && (
              <button className="btn btn-primary" onClick={() => navigate("/security-dashboard")}>
                Go to Security Dashboard
              </button>
            )}
          </div>
        </div>

        <div className="card border-0 shadow-sm mb-3 ac-card">
          <div className="card-body">
            <label className="form-label fw-semibold mb-2">Appointment ID</label>
            <input className="form-control form-control-lg" value={appointmentId} disabled />
          </div>
        </div>

        <div className="row g-3">
          <div className="col-lg-6">
            <div className="card border-0 shadow-sm h-100 ac-card">
              <div className="card-body">
                <h4 className="ac-section-title">Invitee Details</h4>
                <div className="row g-2">
                  <div className="col-md-6"><input className="form-control" placeholder="Site Location" /></div>
                  <div className="col-md-6"><input className="form-control" placeholder="Department" /></div>
                  <div className="col-md-6"><input className="form-control" placeholder="Host Name" /></div>
                  <div className="col-md-6"><input className="form-control" placeholder="Mobile" /></div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="card border-0 shadow-sm h-100 ac-card">
              <div className="card-body">
                <h4 className="ac-section-title">Visit Details</h4>
                <div className="row g-2">
                  <div className="col-12">
                    <select className="form-select" name="visitType" value={form.visitType} onChange={handleChange}>
                      <option value="">Visit Type</option>
                      <option>Campus</option>
                      <option>Maintenance</option>
                      <option>Customer</option>
                    </select>
                  </div>
                  <div className="col-md-6">
                    <select className="form-select" name="movementType" value={form.movementType} onChange={handleChange}>
                      <option value="visitor">Visitor Request</option>
                      <option value="material">Material Movement</option>
                      <option value="courier">Courier Entry</option>
                    </select>
                  </div>
                  {form.movementType === "courier" && (
                    <div className="col-md-6">
                      <select className="form-select" name="courierStatus" value={form.courierStatus} onChange={handleChange}>
                        <option value="Pending">Pending</option>
                        <option value="Received">Received</option>
                      </select>
                    </div>
                  )}
                  <div className="col-md-6"><input className="form-control" type="date" name="date" value={form.date} onChange={handleChange} /></div>
                  <div className="col-md-6"><input className="form-control" type="time" name="time" value={form.time} onChange={handleChange} /></div>
                </div>

                <div className="mt-3">
                  <h5 className="ac-mini-title">Material Details</h5>
                  <div className="d-flex flex-wrap gap-3">
                    <label className="form-check-label"><input className="form-check-input me-2" type="checkbox" />Laptop</label>
                    <label className="form-check-label"><input className="form-check-input me-2" type="checkbox" />Tool Box</label>
                    <label className="form-check-label"><input className="form-check-input me-2" type="checkbox" />Device</label>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-12">
            <div className="card border-0 shadow-sm ac-card">
              <div className="card-body">
                <h4 className="ac-section-title">Visitor Details</h4>
                <div className="row g-2">
                  <div className="col-md-6">
                    <input className="form-control" name="company" placeholder="Visitor Company" value={form.company} onChange={handleChange} />
                  </div>
                  <div className="col-md-6">
                    <input className="form-control" name="visitor" placeholder="Visitor Name" value={form.visitor} onChange={handleChange} />
                  </div>
                  <div className="col-md-6">
                    <input className="form-control" name="mobile" placeholder="Mobile Number" value={form.mobile} onChange={handleChange} />
                  </div>
                  <div className="col-12">
                    <textarea className="form-control" rows="3" name="purpose" placeholder="Purpose of Visit" value={form.purpose} onChange={handleChange} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-12">
            <div className="card border-0 shadow-sm ac-card">
              <div className="card-body">
                <h4 className="ac-section-title">Visitor Photo</h4>

                <div className="d-flex flex-wrap gap-2 mb-3">
                  <label className="btn btn-outline-primary mb-0">
                    Upload from Gallery
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleGalleryUpload}
                      hidden
                    />
                  </label>

                  {!cameraOpen ? (
                    <button type="button" className="btn btn-outline-success" onClick={startCamera}>
                      Use Camera
                    </button>
                  ) : (
                    <>
                      <button type="button" className="btn btn-success" onClick={captureFromCamera}>
                        Capture Photo
                      </button>
                      <button type="button" className="btn btn-outline-secondary" onClick={stopCamera}>
                        Cancel Camera
                      </button>
                    </>
                  )}
                </div>

                {cameraOpen && (
                  <div className="camera-wrap mb-3">
                    <video ref={videoRef} className="camera-preview" autoPlay playsInline muted />
                  </div>
                )}

                {form.photo && (
                  <div className="photo-preview-wrap">
                    <img src={form.photo} alt="Visitor" className="photo-preview" />
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="col-12">
            <div className="card border-0 shadow-sm ac-card">
              <div className="card-body">
                <h4 className="ac-section-title">Co-Visitor</h4>
                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0 ac-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>ID Type</th>
                        <th>ID Number</th>
                        <th>Mobile</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><input className="form-control" /></td>
                        <td>
                          <select className="form-select">
                            <option>Aadhar</option>
                            <option>Passport</option>
                          </select>
                        </td>
                        <td><input className="form-control" /></td>
                        <td><input className="form-control" /></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 d-flex justify-content-end">
          <button className="btn btn-danger btn-lg px-4" onClick={handleSubmit}>
            {isEditMode ? "Update Appointment" : "Submit Appointment"}
          </button>
        </div>
      </div>
    </div>
  );
}
export default AppointmentCreate;
