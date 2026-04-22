import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../style/MaterialCreate.css";

const newItemRow = () => ({ itemCode: "", description: "", uom: "Number", qty: "", approxValue: "" });

function MaterialCreate() {
  const navigate = useNavigate();
  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const username = localStorage.getItem("username") || "employee";

  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");
  const [form, setForm] = useState({
    materialType: "RGP",
    requestDate: new Date().toISOString().split("T")[0],
    requestBy: username,
    department: "",
    mobileExtension: "",
    outFrom: "",
    description: "",
    supplierName: "",
    supplierAddress: "",
    gstNo: "",
    contactPerson: "",
    contactNo: "",
    modeOfTransport: "VISITOR",
    visitorCompany: "",
    visitorName: "",
  });

  const [items, setItems] = useState([newItemRow()]);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  const totalQty = useMemo(() => items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0), [items]);
  const totalValue = useMemo(() => items.reduce((sum, it) => sum + (Number(it.approxValue) || 0), 0), [items]);

  if (role !== "employee") {
    return (
      <div className="material-create-page">
        <div className="material-access-denied">
          <h2>Employee Access Only</h2>
          <p>This module allows only employee role to create material outward requests.</p>
          <button onClick={() => navigate("/")}>Back to Login</button>
        </div>
      </div>
    );
  }

  const onFormChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const onItemChange = (index, key, value) => {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [key]: value };
      return next;
    });
  };

  const addRow = () => setItems((prev) => [...prev, newItemRow()]);
  const removeRow = (index) => setItems((prev) => prev.filter((_, i) => i !== index));

  const handleSubmit = async () => {
    const validItems = items.filter((it) => it.itemCode && it.description && Number(it.qty) > 0);
    if (!form.department || !form.supplierName || validItems.length === 0) {
      setMessage("Please fill department, supplier name and at least one valid item row.");
      return;
    }

    try {
      setSubmitting(true);
      setMessage("");
      const res = await fetch("http://localhost:5000/api/materials/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          requestBy: username,
          createdBy: username,
          createdByRole: role,
          items: validItems,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to create material request");
      }

      navigate(`/material/view/${data.id}`);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`dashboard-layout material-create-page ${darkMode ? "dark-mode" : ""}`}>
      <Sidebar role="employee" />
      <div className="main-area">
        <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />

        <div className="mc-container">
          <div className="mc-head">
            <h2>Material Outward Request</h2>
            <p>Create a secure, trackable outward challan with supplier and transport details.</p>
          </div>

          <div className="mc-grid">
            <div className="mc-card">
              <h3>Pass Detail</h3>
              <div className="mc-fields">
                <label>Material Type<select name="materialType" value={form.materialType} onChange={onFormChange}><option>RGP</option><option>NRGP</option></select></label>
                <label>Date<input type="date" name="requestDate" value={form.requestDate} onChange={onFormChange} /></label>
                <label>Request By<input name="requestBy" value={username} readOnly /></label>
                <label>Department<input name="department" value={form.department} onChange={onFormChange} /></label>
                <label>Mobile/Extension<input name="mobileExtension" value={form.mobileExtension} onChange={onFormChange} /></label>
                <label>Out From<input name="outFrom" value={form.outFrom} onChange={onFormChange} /></label>
                <label>Description<input name="description" value={form.description} onChange={onFormChange} /></label>
              </div>
            </div>

            <div className="mc-card">
              <h3>Supplier Detail</h3>
              <div className="mc-fields">
                <label>Name<input name="supplierName" value={form.supplierName} onChange={onFormChange} /></label>
                <label>Address<textarea name="supplierAddress" value={form.supplierAddress} onChange={onFormChange} rows={3} /></label>
                <label>GST No.<input name="gstNo" value={form.gstNo} onChange={onFormChange} /></label>
                <label>Contact Person<input name="contactPerson" value={form.contactPerson} onChange={onFormChange} /></label>
                <label>Contact No.<input name="contactNo" value={form.contactNo} onChange={onFormChange} /></label>
              </div>
            </div>

            <div className="mc-card">
              <h3>Transport Detail</h3>
              <div className="mc-fields">
                <label>Mode<select name="modeOfTransport" value={form.modeOfTransport} onChange={onFormChange}><option>VISITOR</option><option>VEHICLE</option><option>COURIER</option></select></label>
                <label>Visitor Company<input name="visitorCompany" value={form.visitorCompany} onChange={onFormChange} /></label>
                <label>Visitor Name<input name="visitorName" value={form.visitorName} onChange={onFormChange} /></label>
              </div>
            </div>
          </div>

          <div className="mc-card">
            <div className="mc-item-head">
              <h3>Material Items</h3>
              <button className="mc-btn ghost" onClick={addRow}>+ Add Row</button>
            </div>
            <div className="mc-item-table-wrap">
              <table className="mc-item-table">
                <thead>
                  <tr><th>Item Code</th><th>Description</th><th>UOM</th><th>Qty</th><th>Approx Value</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={idx}>
                      <td><input value={it.itemCode} onChange={(e) => onItemChange(idx, "itemCode", e.target.value)} /></td>
                      <td><input value={it.description} onChange={(e) => onItemChange(idx, "description", e.target.value)} /></td>
                      <td>
                        <select value={it.uom} onChange={(e) => onItemChange(idx, "uom", e.target.value)}>
                          <option>Number</option><option>Kg</option><option>Ltr</option><option>Box</option>
                        </select>
                      </td>
                      <td><input type="number" min="1" value={it.qty} onChange={(e) => onItemChange(idx, "qty", e.target.value)} /></td>
                      <td><input type="number" min="0" value={it.approxValue} onChange={(e) => onItemChange(idx, "approxValue", e.target.value)} /></td>
                      <td><button className="mc-btn danger" onClick={() => removeRow(idx)} disabled={items.length === 1}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mc-summary">
              <span>Total Qty: <strong>{totalQty}</strong></span>
              <span>Total Approx Value: <strong>{totalValue}</strong></span>
            </div>

            {message && <p className="mc-message">{message}</p>}

            <div className="mc-actions">
              <button className="mc-btn" onClick={() => navigate("/material")}>Cancel</button>
              <button className="mc-btn primary" onClick={handleSubmit} disabled={submitting}>{submitting ? "Submitting..." : "Submit Request"}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MaterialCreate;
