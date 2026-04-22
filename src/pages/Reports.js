import React, { useEffect, useMemo, useState } from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "../style/Reports.css";

const REPORT_OPTIONS = [
  { value: "visitor", label: "Visitors" },
  { value: "material-io", label: "Material I/O Log" },
  { value: "inward-packet", label: "Inward Packet Report" },
  { value: "outward-packet", label: "Outward Packet Report" },
];

function formatDateTime(value) {
  if (!value) return "--";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateOnly(value) {
  if (!value) return "--";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatTimeOnly(value) {
  if (!value) return "--";

  const hhmm = String(value).trim().match(/^(\d{1,2}):(\d{2})$/);
  if (hhmm) {
    const h = Number(hhmm[1]);
    const m = Number(hhmm[2]);
    if (!Number.isNaN(h) && !Number.isNaN(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    }
  }

  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "--";
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

function toTimeMinutes(value) {
  if (!value) return NaN;

  const hhmm = String(value).trim().match(/^(\d{1,2}):(\d{2})$/);
  if (hhmm) {
    const h = Number(hhmm[1]);
    const m = Number(hhmm[2]);
    if (!Number.isNaN(h) && !Number.isNaN(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return h * 60 + m;
    }
  }

  const ts = new Date(value).getTime();
  if (Number.isNaN(ts)) return NaN;
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
}

function calcDuration(inAt, outAt) {
  const inMins = toTimeMinutes(inAt);
  const outMins = toTimeMinutes(outAt);
  if (Number.isNaN(inMins) || Number.isNaN(outMins) || outMins < inMins) return "--";

  const diffMins = outMins - inMins;
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  if (hrs <= 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

function toTimestamp(value) {
  if (!value) return null;
  const direct = new Date(value).getTime();
  if (!Number.isNaN(direct)) return direct;

  const text = String(value).trim();
  const match = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) {
    const dd = Number(match[1]);
    const mm = Number(match[2]);
    const yyyy = Number(match[3]);
    const ts = new Date(yyyy, mm - 1, dd).getTime();
    return Number.isNaN(ts) ? null : ts;
  }

  return null;
}

function safeText(value, fallback = "--") {
  if (value === null || value === undefined) return fallback;
  const out = String(value).trim();
  return out || fallback;
}

function toCsvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function exportCsv(rows, headers, filenamePrefix) {
  if (!Array.isArray(rows) || rows.length === 0) return;
  const header = headers.map((h) => toCsvCell(h.label)).join(",");
  const body = rows.map((row) => headers.map((h) => toCsvCell(h.getValue(row))).join(","));

  const csv = [header, ...body].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function matchesFilter(source, filterValue) {
  if (!filterValue || filterValue === "All") return true;
  return String(source || "").toLowerCase().includes(String(filterValue || "").toLowerCase());
}

function Reports() {
  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const username = (localStorage.getItem("username") || "").trim().toLowerCase();
  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");
  const [reportType, setReportType] = useState("visitor");
  const [appointments, setAppointments] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(false);
  const [bootLoading, setBootLoading] = useState(true);
  const [error, setError] = useState("");
  const [visitorRan, setVisitorRan] = useState(false);
  const [materialRan, setMaterialRan] = useState(false);
  const [visitorRows, setVisitorRows] = useState([]);
  const [materialRows, setMaterialRows] = useState([]);
  const [courierRows, setCourierRows] = useState([]);
  const [courierRan, setCourierRan] = useState(false);
  const [outwardRows, setOutwardRows] = useState([]);
  const [outwardRan, setOutwardRan] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [visitorFilter, setVisitorFilter] = useState({
    host: "Select",
    company: "All",
    visitType: "All",
    visitor: "All",
    from: "",
    to: "",
    status: "All",
  });
  const [materialFilter, setMaterialFilter] = useState({
    requestor: "Select One",
    department: "Select One",
    movementType: "All",
    materialType: "All",
    from: "",
    to: "",
    status: "All",
    units: "All",
  });
  const [courierFilter, setCourierFilter] = useState({
    from: "",
    to: "",
    status: "All",
  });
  const [outwardFilter, setOutwardFilter] = useState({
    from: "",
    to: "",
    status: "All",
  });

  useEffect(() => {
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    const loadData = async (silent = false) => {
      try {
        if (!silent) setBootLoading(true);
        setError("");

        const [aptRes, matRes] = await Promise.all([
          fetch("http://localhost:5000/api/appointments"),
          fetch("http://localhost:5000/api/materials"),
        ]);

        const aptData = await aptRes.json().catch(() => []);
        const matData = await matRes.json().catch(() => []);

        if (!aptRes.ok) throw new Error("Unable to load appointment records");
        if (!matRes.ok) throw new Error("Unable to load material records");

        setAppointments(Array.isArray(aptData) ? aptData : []);
        setMaterials(Array.isArray(matData) ? matData : []);
      } catch (err) {
        setError(err.message || "Failed to load reports data");
      } finally {
        if (!silent) setBootLoading(false);
      }
    };

    loadData();
    const interval = setInterval(() => loadData(true), 15000);

    return () => clearInterval(interval);
  }, []);

  const scopedAppointments = useMemo(() => {
    if (role === "admin") return appointments;
    if (role === "employee") {
      return appointments.filter((r) => String(r.createdBy || "").trim().toLowerCase() === username);
    }
    if (role === "security") {
      return appointments.filter((r) => String(r.status || "").toLowerCase() === "approved");
    }
    return appointments;
  }, [appointments, role, username]);

  const scopedMaterials = useMemo(() => {
    if (role === "admin") return materials;
    if (role === "employee") {
      return materials.filter((r) => String(r.createdBy || "").trim().toLowerCase() === username);
    }
    if (role === "security") return materials;
    return materials;
  }, [materials, role, username]);

  const visitorHosts = useMemo(() => {
    const set = new Set(scopedAppointments.map((r) => safeText(r.createdBy, "--")).filter((v) => v !== "--"));
    return Array.from(set).sort();
  }, [scopedAppointments]);

  const visitorCompanies = useMemo(() => {
    const set = new Set(scopedAppointments.map((r) => safeText(r.company, "--")).filter((v) => v !== "--"));
    return Array.from(set).sort();
  }, [scopedAppointments]);

  const visitorNames = useMemo(() => {
    const set = new Set(scopedAppointments.map((r) => safeText(r.visitor, "--")).filter((v) => v !== "--"));
    return Array.from(set).sort();
  }, [scopedAppointments]);

  const materialRequestors = useMemo(() => {
    const set = new Set(scopedMaterials.map((r) => safeText(r.requestBy, "--")).filter((v) => v !== "--"));
    return Array.from(set).sort();
  }, [scopedMaterials]);

  const materialDepartments = useMemo(() => {
    const set = new Set(scopedMaterials.map((r) => safeText(r.department, "--")).filter((v) => v !== "--"));
    return Array.from(set).sort();
  }, [scopedMaterials]);

  const buildVisitorRows = (sourceRows, currentFilter) => {
    const fromTs = currentFilter.from ? new Date(currentFilter.from).getTime() : null;
    const toTs = currentFilter.to ? new Date(currentFilter.to).setHours(23, 59, 59, 999) : null;

    return sourceRows
      .filter((r) => String(r.movementType || "visitor").toLowerCase() === "visitor")
      .filter((r) => {
        const ts = toTimestamp(r.date) || toTimestamp(r.createdAt);
        if (fromTs && ts && ts < fromTs) return false;
        if (toTs && ts && ts > toTs) return false;
        if (!matchesFilter(r.createdBy, currentFilter.host)) return false;
        if (!matchesFilter(r.company, currentFilter.company)) return false;
        if (!matchesFilter(r.visitor, currentFilter.visitor)) return false;
        if (!matchesFilter(r.visitType, currentFilter.visitType)) return false;
        if (!matchesFilter(r.securityStatus, currentFilter.status) && !matchesFilter(r.status, currentFilter.status)) {
          return false;
        }
        return true;
      })
      .map((r) => {
        const securityInAt = r.securityInAt || r.securityInTimeText || r.inTime || (r.securityStatus === "In" ? r.securityCheckedAt : null);
        const securityOutAt = r.securityOutAt || r.securityOutTimeText || r.outTime || (r.securityStatus === "Out" ? r.securityCheckedAt : null);

        return {
          ...r,
          gpid: safeText(r.appointmentId, safeText(r._id)),
          requestor: safeText(r.createdBy, "System"),
          department: safeText(r.purpose),
          company: safeText(r.company),
          visitor: safeText(r.visitor),
          duration: calcDuration(securityInAt, securityOutAt),
          inTime: formatTimeOnly(securityInAt),
          outTime: formatTimeOnly(securityOutAt),
          dateLabel: formatDateOnly(r.date || r.createdAt),
          visitType: safeText(r.visitType),
          cardType: safeText(r.passPageId ? "Pass" : "--"),
          finalStatus: safeText(r.securityStatus, safeText(r.status)),
          unit: "--",
        };
      });
  };

  const onVisitorGo = () => {
    setLoading(true);
    setError("");

    try {
      const rows = buildVisitorRows(scopedAppointments, visitorFilter);

      setVisitorRows(rows);
      setVisitorRan(true);
    } catch (e) {
      setError(e.message || "Unable to prepare visitor report");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!visitorRan) return;
    const rows = buildVisitorRows(scopedAppointments, visitorFilter);
    setVisitorRows(rows);
  }, [scopedAppointments, visitorFilter, visitorRan]);

  const onMaterialGo = () => {
    setLoading(true);
    setError("");

    try {
      const fromTs = materialFilter.from ? new Date(materialFilter.from).getTime() : null;
      const toTs = materialFilter.to ? new Date(materialFilter.to).setHours(23, 59, 59, 999) : null;

      const rows = scopedMaterials
        .filter((r) => {
          const ts = toTimestamp(r.requestDate) || toTimestamp(r.createdAt);
          if (fromTs && ts && ts < fromTs) return false;
          if (toTs && ts && ts > toTs) return false;
          if (!matchesFilter(r.requestBy, materialFilter.requestor)) return false;
          if (!matchesFilter(r.department, materialFilter.department)) return false;
          if (!matchesFilter("INTER", materialFilter.movementType)) return false;
          if (!matchesFilter(r.materialType, materialFilter.materialType)) return false;
          if (!matchesFilter(r.status, materialFilter.status)) return false;
          if (!matchesFilter(r.outFrom, materialFilter.units)) return false;
          return true;
        })
        .map((r) => {
          const items = Array.isArray(r.items) ? r.items : [];
          const firstItem = items[0] || {};
          return {
            ...r,
            challanNumber: safeText(r.challanNumber, safeText(r._id)),
            requestor: safeText(r.requestBy),
            department: safeText(r.department),
            description: safeText(r.description),
            movementType: "INTER",
            materialType: safeText(r.materialType),
            raiseDate: formatDateOnly(r.requestDate || r.createdAt),
            materialLocation: safeText(r.department),
            outFrom: safeText(r.outFrom),
            hodTime: formatDateTime(r.adminApprovedAt),
            securityTime: formatDateTime(r.outwardClearedAt || r.inwardProcessedAt),
            supplier: safeText(r.supplierName),
            itemCode: safeText(firstItem.itemCode),
            itemCodeDescription: safeText(firstItem.description),
          };
        });

      setMaterialRows(rows);
      setMaterialRan(true);
    } catch (e) {
      setError(e.message || "Unable to prepare material report");
    } finally {
      setLoading(false);
    }
  };

  const onCourierGo = () => {
    setLoading(true);
    setError("");

    try {
      const fromTs = courierFilter.from ? new Date(courierFilter.from).getTime() : null;
      const toTs = courierFilter.to ? new Date(courierFilter.to).setHours(23, 59, 59, 999) : null;

      const mapCourierState = (row) => {
        if (String(row.courierStatus || "").toLowerCase() === "received") return "Closed";
        if (String(row.securityStatus || "").toLowerCase() === "in") return "Intrasit";
        return "Open";
      };

      const rows = scopedAppointments
        .filter((r) => String(r.movementType || "").toLowerCase() === "courier")
        .filter((r) => {
          const ts = toTimestamp(r.date) || toTimestamp(r.createdAt);
          if (fromTs && ts && ts < fromTs) return false;
          if (toTs && ts && ts > toTs) return false;

          const mappedStatus = mapCourierState(r);
          if (courierFilter.status !== "All" && mappedStatus !== courierFilter.status) return false;
          return true;
        })
        .map((r) => {
          const mappedStatus = mapCourierState(r);
          return {
            ...r,
            packetId: safeText(r.appointmentId, safeText(r._id)),
            docketNo: safeText(r.docketNo || r.mobile),
            deliveryProvider: safeText(r.deliveryProvider || r.company),
            documents: safeText(r.documents || r.purpose),
            securityCheckIn: formatDateTime(r.securityCheckedAt || r.createdAt),
            securityRemarks: safeText(r.securityRemarks),
            packetType: safeText(r.packetType || r.visitType || "Courier"),
            department: safeText(r.department || r.visitType),
            recipientName: safeText(r.recipientName || r.visitor),
            supportDeskCheckIn: formatDateTime(r.supportDeskCheckIn || r.securityCheckedAt),
            deskRemarks: safeText(r.deskRemarks),
            statusLabel: mappedStatus,
            senderName: safeText(r.senderName || r.createdBy),
            region: safeText(r.region || "PNI"),
            unit: safeText(r.unit || "Unit-1"),
          };
        });

      setCourierRows(rows);
      setCourierRan(true);
    } catch (e) {
      setError(e.message || "Unable to prepare inward packet report");
    } finally {
      setLoading(false);
    }
  };

  const onOutwardGo = () => {
    setLoading(true);
    setError("");

    try {
      const fromTs = outwardFilter.from ? new Date(outwardFilter.from).getTime() : null;
      const toTs = outwardFilter.to ? new Date(outwardFilter.to).setHours(23, 59, 59, 999) : null;

      const mapOutwardStatus = (row) => {
        if (String(row.status || "").toLowerCase() === "rejected") return "Cancel";
        if (String(row.courierStatus || "").toLowerCase() === "received") return "Closed";
        if (String(row.securityStatus || "").toLowerCase() === "out") return "Intrasit";
        return "Open";
      };

      const rows = scopedAppointments
        .filter((r) => String(r.movementType || "").toLowerCase() === "courier")
        .filter((r) => {
          const ts = toTimestamp(r.date) || toTimestamp(r.createdAt);
          if (fromTs && ts && ts < fromTs) return false;
          if (toTs && ts && ts > toTs) return false;

          const mappedStatus = mapOutwardStatus(r);
          if (outwardFilter.status !== "All" && mappedStatus !== outwardFilter.status) return false;
          return true;
        })
        .map((r) => ({
          ...r,
          packetId: safeText(r.appointmentId, safeText(r._id)),
          downloadPod: safeText(r.downloadPod),
          packetType: safeText(r.packetType || r.visitType || "Courier"),
          documents: safeText(r.documents || r.purpose),
          department: safeText(r.department || r.visitType),
          senderName: safeText(r.senderName || r.createdBy),
          senderContactNumber: safeText(r.senderContactNumber || r.mobile),
          senderCheckout: formatDateTime(r.senderCheckout || r.createdAt),
          senderRemark: safeText(r.senderRemark),
          supportDeskCheckout: formatDateTime(r.supportDeskCheckout || r.approvedAt),
          deskRemark: safeText(r.deskRemarks || r.senderRemark),
          securityCheckout: formatDateTime(r.securityCheckout || r.securityCheckedAt),
          securityRemark: safeText(r.securityRemarks),
          docketNo: safeText(r.docketNo || r.mobile),
          docketDate: formatDateOnly(r.docketDate || r.date || r.createdAt),
          deliveryProvider: safeText(r.deliveryProvider || r.company),
          expectedDeliveryDate: formatDateOnly(r.expectedDeliveryDate || r.date),
          statusLabel: mapOutwardStatus(r),
          region: safeText(r.region || "PNI"),
          unit: safeText(r.unit || "Unit-1"),
        }));

      setOutwardRows(rows);
      setOutwardRan(true);
    } catch (e) {
      setError(e.message || "Unable to prepare outward packet report");
    } finally {
      setLoading(false);
    }
  };

  const visitorCsvHeaders = [
    { label: "GPID", getValue: (r) => r.gpid },
    { label: "REQUESTOR", getValue: (r) => r.requestor },
    { label: "DEPARTMENT", getValue: (r) => r.department },
    { label: "COMPANY", getValue: (r) => r.company },
    { label: "VISITOR", getValue: (r) => r.visitor },
    { label: "IN TIME", getValue: (r) => r.inTime },
    { label: "OUT TIME", getValue: (r) => r.outTime },
    { label: "DURATION", getValue: (r) => r.duration },
    { label: "DATE", getValue: (r) => r.dateLabel },
    { label: "VISIT TYPE", getValue: (r) => r.visitType },
    { label: "CARD TYPE", getValue: (r) => r.cardType },
    { label: "STATUS", getValue: (r) => r.finalStatus },
    { label: "UNIT", getValue: (r) => r.unit },
  ];

  const materialCsvHeaders = [
    { label: "CHALLAN NUM", getValue: (r) => r.challanNumber },
    { label: "REQUESTOR", getValue: (r) => r.requestor },
    { label: "DEPARTMENT", getValue: (r) => r.department },
    { label: "DESCRIPTION", getValue: (r) => r.description },
    { label: "MOVEMENT TYPE", getValue: (r) => r.movementType },
    { label: "MATERIAL TYPE", getValue: (r) => r.materialType },
    { label: "RAISE DATE", getValue: (r) => r.raiseDate },
    { label: "MATERIAL LOCATION", getValue: (r) => r.materialLocation },
    { label: "OUT FROM", getValue: (r) => r.outFrom },
    { label: "HOD TIME", getValue: (r) => r.hodTime },
    { label: "SECURITY TIME", getValue: (r) => r.securityTime },
    { label: "SUPPLIER", getValue: (r) => r.supplier },
    { label: "ITEMCODE", getValue: (r) => r.itemCode },
    { label: "ITEMCODE DESCRIPTION", getValue: (r) => r.itemCodeDescription },
  ];

  const courierCsvHeaders = [
    { label: "PACKET ID", getValue: (r) => r.packetId },
    { label: "DOCKET NO.", getValue: (r) => r.docketNo },
    { label: "DELIVERY PROVIDER", getValue: (r) => r.deliveryProvider },
    { label: "DOCUMENTS", getValue: (r) => r.documents },
    { label: "SECURITY CHECK-IN", getValue: (r) => r.securityCheckIn },
    { label: "SECURITY REMARKS", getValue: (r) => r.securityRemarks },
    { label: "PACKET TYPE", getValue: (r) => r.packetType },
    { label: "DEPARTMENT", getValue: (r) => r.department },
    { label: "RECIPIENT NAME", getValue: (r) => r.recipientName },
    { label: "SUPPORT DESK CHECK-IN", getValue: (r) => r.supportDeskCheckIn },
    { label: "DESK REMARKS", getValue: (r) => r.deskRemarks },
    { label: "STATUS", getValue: (r) => r.statusLabel },
    { label: "SENDER NAME", getValue: (r) => r.senderName },
    { label: "REGION", getValue: (r) => r.region },
    { label: "UNIT", getValue: (r) => r.unit },
  ];

  const outwardCsvHeaders = [
    { label: "PACKET ID", getValue: (r) => r.packetId },
    { label: "DOWNLOAD POD", getValue: (r) => r.downloadPod },
    { label: "PACKET TYPE", getValue: (r) => r.packetType },
    { label: "DOCUMENTS", getValue: (r) => r.documents },
    { label: "DEPARTMENT", getValue: (r) => r.department },
    { label: "SENDER NAME", getValue: (r) => r.senderName },
    { label: "SENDER CONTACT NUMBER", getValue: (r) => r.senderContactNumber },
    { label: "SENDER CHECK-OUT", getValue: (r) => r.senderCheckout },
    { label: "SENDER REMARK", getValue: (r) => r.senderRemark },
    { label: "SUPPORT DESK CHECK-OUT", getValue: (r) => r.supportDeskCheckout },
    { label: "DESK REMARK", getValue: (r) => r.deskRemark },
    { label: "SECURITY CHECK-OUT", getValue: (r) => r.securityCheckout },
    { label: "SECURITY REMARK", getValue: (r) => r.securityRemark },
    { label: "DOCKET NO.", getValue: (r) => r.docketNo },
    { label: "DOCKET DATE", getValue: (r) => r.docketDate },
    { label: "DELIVERY PROVIDER", getValue: (r) => r.deliveryProvider },
    { label: "EXPECTED DATE OF DELIVERY", getValue: (r) => r.expectedDeliveryDate },
    { label: "STATUS", getValue: (r) => r.statusLabel },
    { label: "REGION", getValue: (r) => r.region },
    { label: "UNIT", getValue: (r) => r.unit },
  ];

  const auditSteps = useMemo(() => {
    const entries = selectedMaterial?.auditTrail || [];
    return [...entries].sort((a, b) => new Date(a.at || 0).getTime() - new Date(b.at || 0).getTime());
  }, [selectedMaterial]);

  return (
    <div className={`dashboard-layout reports-page ${darkMode ? "dark-mode" : ""}`}>
      <Sidebar role={role || "admin"} />
      <div className="main-area">
        <Topbar darkMode={darkMode} setDarkMode={setDarkMode} />

        <div className="rp-container">
          <div className="rp-report-switch">
            <label htmlFor="reportType">Reports</label>
            <select
              id="reportType"
              value={reportType}
              onChange={(e) => {
                setReportType(e.target.value);
                setError("");
              }}
            >
              {REPORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value} disabled={Boolean(option.disabled)}>
                  {option.label}{option.disabled ? " (coming soon)" : ""}
                </option>
              ))}
            </select>
          </div>

          {bootLoading ? <p className="rp-loading">Loading report sources...</p> : null}
          {error ? <p className="rp-error">{error}</p> : null}

          {reportType === "visitor" && (
            <>
              <div className="rp-panel rp-filter-panel">
                <h3>Visitor Report</h3>
                <div className="rp-filter-grid visitor-grid">
                  <label>
                    <span>Host</span>
                    <select
                      value={visitorFilter.host}
                      onChange={(e) => setVisitorFilter((prev) => ({ ...prev, host: e.target.value }))}
                    >
                      <option value="Select">Select</option>
                      <option value="Admin">Admin</option>
                      <option value="Employee">Employee</option>
                      <option value="Security">Security</option>
                      {visitorHosts.map((host) => <option key={host} value={host}>{host}</option>)}
                    </select>
                  </label>

                  <label>
                    <span>Company</span>
                    <select
                      value={visitorFilter.company}
                      onChange={(e) => setVisitorFilter((prev) => ({ ...prev, company: e.target.value }))}
                    >
                      <option value="All">All</option>
                      {visitorCompanies.map((company) => <option key={company} value={company}>{company}</option>)}
                    </select>
                  </label>

                  <label>
                    <span>From</span>
                    <input
                      type="date"
                      value={visitorFilter.from}
                      onChange={(e) => setVisitorFilter((prev) => ({ ...prev, from: e.target.value }))}
                    />
                  </label>

                  <label>
                    <span>Status</span>
                    <select
                      value={visitorFilter.status}
                      onChange={(e) => setVisitorFilter((prev) => ({ ...prev, status: e.target.value }))}
                    >
                      <option value="All">All</option>
                      <option value="Pending">Pending</option>
                      <option value="Approved">Approved</option>
                      <option value="Rejected">Rejected</option>
                      <option value="In">In</option>
                      <option value="Out">Out</option>
                    </select>
                  </label>

                  <label>
                    <span>Visit Type</span>
                    <select
                      value={visitorFilter.visitType}
                      onChange={(e) => setVisitorFilter((prev) => ({ ...prev, visitType: e.target.value }))}
                    >
                      <option value="All">All</option>
                      <option value="Official">Official</option>
                      <option value="Campus">Campus</option>
                      <option value="Production">Production</option>
                      <option value="Maintenance">Maintenance</option>
                    </select>
                  </label>

                  <label>
                    <span>Visitor</span>
                    <select
                      value={visitorFilter.visitor}
                      onChange={(e) => setVisitorFilter((prev) => ({ ...prev, visitor: e.target.value }))}
                    >
                      <option value="All">All</option>
                      {visitorNames.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </label>

                  <label>
                    <span>To</span>
                    <input
                      type="date"
                      value={visitorFilter.to}
                      onChange={(e) => setVisitorFilter((prev) => ({ ...prev, to: e.target.value }))}
                    />
                  </label>

                  <div className="rp-actions-cell">
                    <button type="button" className="rp-btn go" onClick={onVisitorGo} disabled={loading || bootLoading}>
                      GO
                    </button>
                    <button
                      type="button"
                      className="rp-export-icon"
                      onClick={() => exportCsv(visitorRows, visitorCsvHeaders, "visitor-report")}
                      disabled={!visitorRows.length}
                      title="Export Visitor CSV"
                    >
                      XLS
                    </button>
                    <button
                      type="button"
                      className="rp-export-icon pdf"
                      onClick={() => exportCsv(visitorRows, visitorCsvHeaders, "visitor-report")}
                      disabled={!visitorRows.length}
                      title="Export Visitor CSV"
                    >
                      PDF
                    </button>
                  </div>
                </div>
              </div>

              {visitorRan ? (
                <div className="rp-panel rp-table-panel">
                  <div className="rp-table-wrap">
                    <table className="rp-table legacy-table">
                      <thead>
                        <tr>
                          <th>GPID</th>
                          <th>REQUESTOR</th>
                          <th>DEPARTMENT</th>
                          <th>COMPANY</th>
                          <th>VISITOR</th>
                          <th>IN TIME</th>
                          <th>OUT TIME</th>
                          <th>DURATION</th>
                          <th>DATE</th>
                          <th>VISIT TYPE</th>
                          <th>CARD TYPE</th>
                          <th>STATUS</th>
                          <th>UNIT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loading ? (
                          <tr><td colSpan="13">Loading visitor report...</td></tr>
                        ) : visitorRows.length === 0 ? (
                          <tr><td colSpan="13">No records found for selected visitor filters.</td></tr>
                        ) : (
                          visitorRows.map((row) => (
                            <tr key={row._id || row.appointmentId}>
                              <td>{row.gpid}</td>
                              <td>{row.requestor}</td>
                              <td>{row.department}</td>
                              <td>{row.company}</td>
                              <td>{row.visitor}</td>
                              <td>{row.inTime}</td>
                              <td>{row.outTime}</td>
                              <td>{row.duration}</td>
                              <td>{row.dateLabel}</td>
                              <td>{row.visitType}</td>
                              <td>{row.cardType}</td>
                              <td>{row.finalStatus}</td>
                              <td>{row.unit}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          )}

          {reportType === "material-io" && (
            <>
              <div className="rp-panel rp-filter-panel">
                <h3>New Material I/O Report</h3>
                <div className="rp-filter-grid material-grid">
                  <label>
                    <span>Requestor</span>
                    <select
                      value={materialFilter.requestor}
                      onChange={(e) => setMaterialFilter((prev) => ({ ...prev, requestor: e.target.value }))}
                    >
                      <option value="Select One">Select One</option>
                      {materialRequestors.map((requestor) => <option key={requestor} value={requestor}>{requestor}</option>)}
                    </select>
                  </label>

                  <label>
                    <span>Movement Type</span>
                    <select
                      value={materialFilter.movementType}
                      onChange={(e) => setMaterialFilter((prev) => ({ ...prev, movementType: e.target.value }))}
                    >
                      <option value="All">All</option>
                      <option value="INTER">INTER</option>
                    </select>
                  </label>

                  <label>
                    <span>From</span>
                    <input
                      type="date"
                      value={materialFilter.from}
                      onChange={(e) => setMaterialFilter((prev) => ({ ...prev, from: e.target.value }))}
                    />
                  </label>

                  <label>
                    <span>Status</span>
                    <select
                      value={materialFilter.status}
                      onChange={(e) => setMaterialFilter((prev) => ({ ...prev, status: e.target.value }))}
                    >
                      <option value="All">All</option>
                      <option value="Pending at Security">Pending at Security</option>
                      <option value="Outward Cleared">Outward Cleared</option>
                      <option value="Closed">Closed</option>
                      <option value="Exception">Exception</option>
                    </select>
                  </label>

                  <label>
                    <span>Department</span>
                    <select
                      value={materialFilter.department}
                      onChange={(e) => setMaterialFilter((prev) => ({ ...prev, department: e.target.value }))}
                    >
                      <option value="Select One">Select One</option>
                      {materialDepartments.map((department) => <option key={department} value={department}>{department}</option>)}
                    </select>
                  </label>

                  <label>
                    <span>Material Type</span>
                    <select
                      value={materialFilter.materialType}
                      onChange={(e) => setMaterialFilter((prev) => ({ ...prev, materialType: e.target.value }))}
                    >
                      <option value="All">All</option>
                      <option value="RGP">RGP</option>
                      <option value="NRGP">NRGP</option>
                    </select>
                  </label>

                  <label>
                    <span>To</span>
                    <input
                      type="date"
                      value={materialFilter.to}
                      onChange={(e) => setMaterialFilter((prev) => ({ ...prev, to: e.target.value }))}
                    />
                  </label>

                  <label>
                    <span>Units</span>
                    <select
                      value={materialFilter.units}
                      onChange={(e) => setMaterialFilter((prev) => ({ ...prev, units: e.target.value }))}
                    >
                      <option value="All">All</option>
                      <option value="UNIT 1">UNIT 1</option>
                      <option value="UNIT 2">UNIT 2</option>
                      <option value="UNIT 3">UNIT 3</option>
                    </select>
                  </label>

                  <div className="rp-actions-cell">
                    <button type="button" className="rp-btn go" onClick={onMaterialGo} disabled={loading || bootLoading}>
                      GO
                    </button>
                    <button
                      type="button"
                      className="rp-export-icon"
                      onClick={() => exportCsv(materialRows, materialCsvHeaders, "material-io-report")}
                      disabled={!materialRows.length}
                      title="Export Material CSV"
                    >
                      XLS
                    </button>
                    <button
                      type="button"
                      className="rp-export-icon pdf"
                      onClick={() => exportCsv(materialRows, materialCsvHeaders, "material-io-report")}
                      disabled={!materialRows.length}
                      title="Export Material CSV"
                    >
                      PDF
                    </button>
                  </div>
                </div>
              </div>

              {materialRan ? (
                <div className="rp-panel rp-table-panel">
                  <div className="rp-table-wrap">
                    <table className="rp-table legacy-table">
                      <thead>
                        <tr>
                          <th>HISTORY</th>
                          <th>CHALLAN NUM</th>
                          <th>REQUESTOR</th>
                          <th>DEPARTMENT</th>
                          <th>DESCRIPTION</th>
                          <th>MOVEMENT TYPE</th>
                          <th>MATERIAL TYPE</th>
                          <th>RAISE DATE</th>
                          <th>MATERIAL LOCATION</th>
                          <th>OUT FROM</th>
                          <th>HOD TIME</th>
                          <th>SECURITY TIME</th>
                          <th>SUPPLIER</th>
                          <th>ITEMCODE</th>
                          <th>ITEMCODE DESCRIPTION</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loading ? (
                          <tr><td colSpan="15">Loading material report...</td></tr>
                        ) : materialRows.length === 0 ? (
                          <tr><td colSpan="15">No material records found for selected filters.</td></tr>
                        ) : (
                          materialRows.map((row) => (
                            <tr key={row._id || row.challanNumber}>
                              <td>
                                <button
                                  type="button"
                                  className="rp-history-link"
                                  onClick={() => setSelectedMaterial(row)}
                                >
                                  History
                                </button>
                              </td>
                              <td>{row.challanNumber}</td>
                              <td>{row.requestor}</td>
                              <td>{row.department}</td>
                              <td>{row.description}</td>
                              <td>{row.movementType}</td>
                              <td>{row.materialType}</td>
                              <td>{row.raiseDate}</td>
                              <td>{row.materialLocation}</td>
                              <td>{row.outFrom}</td>
                              <td>{row.hodTime}</td>
                              <td>{row.securityTime}</td>
                              <td>{row.supplier}</td>
                              <td>{row.itemCode}</td>
                              <td>{row.itemCodeDescription}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          )}

          {reportType === "inward-packet" && (
            <>
              <div className="rp-panel rp-filter-panel">
                <h3>Inward Packet Report</h3>
                <div className="rp-filter-grid courier-grid">
                  <label>
                    <span>From</span>
                    <input
                      type="date"
                      value={courierFilter.from}
                      onChange={(e) => setCourierFilter((prev) => ({ ...prev, from: e.target.value }))}
                    />
                  </label>

                  <label>
                    <span>To</span>
                    <input
                      type="date"
                      value={courierFilter.to}
                      onChange={(e) => setCourierFilter((prev) => ({ ...prev, to: e.target.value }))}
                    />
                  </label>

                  <label>
                    <span>Status</span>
                    <select
                      value={courierFilter.status}
                      onChange={(e) => setCourierFilter((prev) => ({ ...prev, status: e.target.value }))}
                    >
                      <option value="All">--All--</option>
                      <option value="Open">Open</option>
                      <option value="Intrasit">Intrasit</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </label>

                  <div className="rp-actions-cell">
                    <button type="button" className="rp-btn go" onClick={onCourierGo} disabled={loading || bootLoading}>
                      GO
                    </button>
                    <button
                      type="button"
                      className="rp-export-icon"
                      onClick={() => exportCsv(courierRows, courierCsvHeaders, "inward-packet-report")}
                      disabled={!courierRows.length}
                      title="Export Courier CSV"
                    >
                      XLS
                    </button>
                  </div>
                </div>
              </div>

              {courierRan ? (
                <div className="rp-panel rp-table-panel">
                  <div className="rp-table-wrap">
                    <table className="rp-table legacy-table">
                      <thead>
                        <tr>
                          <th>PACKET ID</th>
                          <th>DOCKET NO.</th>
                          <th>DELIVERY PROVIDER</th>
                          <th>DOCUMENTS</th>
                          <th>SECURITY CHECK-IN (DATE &amp; TIME)</th>
                          <th>SECURITY REMARKS</th>
                          <th>PACKET TYPE</th>
                          <th>DEPARTMENT</th>
                          <th>RECIPIENT NAME</th>
                          <th>SUPPORT DESK CHECK-IN(DATE &amp; TIME)</th>
                          <th>DESK REMARKS</th>
                          <th>STATUS</th>
                          <th>SENDER NAME</th>
                          <th>REGION</th>
                          <th>UNIT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loading ? (
                          <tr><td colSpan="15">Loading inward packet report...</td></tr>
                        ) : courierRows.length === 0 ? (
                          <tr><td colSpan="15">No inward packet records found for selected filters.</td></tr>
                        ) : (
                          courierRows.map((row) => (
                            <tr key={row._id || row.packetId}>
                              <td>{row.packetId}</td>
                              <td>{row.docketNo}</td>
                              <td>{row.deliveryProvider}</td>
                              <td>{row.documents}</td>
                              <td>{row.securityCheckIn}</td>
                              <td>{row.securityRemarks}</td>
                              <td>{row.packetType}</td>
                              <td>{row.department}</td>
                              <td>{row.recipientName}</td>
                              <td>{row.supportDeskCheckIn}</td>
                              <td>{row.deskRemarks}</td>
                              <td>{row.statusLabel}</td>
                              <td>{row.senderName}</td>
                              <td>{row.region}</td>
                              <td>{row.unit}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          )}

          {reportType === "outward-packet" && (
            <>
              <div className="rp-panel rp-filter-panel">
                <h3>Outward Packet Report</h3>
                <div className="rp-filter-grid courier-grid">
                  <label>
                    <span>From</span>
                    <input
                      type="date"
                      value={outwardFilter.from}
                      onChange={(e) => setOutwardFilter((prev) => ({ ...prev, from: e.target.value }))}
                    />
                  </label>

                  <label>
                    <span>To</span>
                    <input
                      type="date"
                      value={outwardFilter.to}
                      onChange={(e) => setOutwardFilter((prev) => ({ ...prev, to: e.target.value }))}
                    />
                  </label>

                  <label>
                    <span>Status</span>
                    <select
                      value={outwardFilter.status}
                      onChange={(e) => setOutwardFilter((prev) => ({ ...prev, status: e.target.value }))}
                    >
                      <option value="All">--All--</option>
                      <option value="Open">Open</option>
                      <option value="Intrasit">Intrasit</option>
                      <option value="Closed">Closed</option>
                      <option value="Cancel">Cancel</option>
                    </select>
                  </label>

                  <div className="rp-actions-cell">
                    <button type="button" className="rp-btn go" onClick={onOutwardGo} disabled={loading || bootLoading}>
                      GO
                    </button>
                    <button
                      type="button"
                      className="rp-export-icon"
                      onClick={() => exportCsv(outwardRows, outwardCsvHeaders, "outward-packet-report")}
                      disabled={!outwardRows.length}
                      title="Export Outward CSV"
                    >
                      XLS
                    </button>
                  </div>
                </div>
              </div>

              {outwardRan ? (
                <div className="rp-panel rp-table-panel">
                  <div className="rp-table-wrap">
                    <table className="rp-table legacy-table">
                      <thead>
                        <tr>
                          <th>PACKET ID</th>
                          <th>DOWNLOAD POD</th>
                          <th>PACKET TYPE</th>
                          <th>DOCUMENTS</th>
                          <th>DEPARTMENT</th>
                          <th>SENDER NAME</th>
                          <th>SENDER CONTACT NUMBER</th>
                          <th>SENDER CHECK-OUT (DATE &amp; TIME)</th>
                          <th>SENDER REMARK</th>
                          <th>SUPPORT DESK CHECK-OUT (DATE &amp; TIME)</th>
                          <th>DESK REMARK</th>
                          <th>SECURITY CHECK-OUT (DATE &amp; TIME)</th>
                          <th>SECURITY REMARK</th>
                          <th>DOCKET NO.</th>
                          <th>DOCKET DATE</th>
                          <th>DELIVERY PROVIDER</th>
                          <th>EXPECTED DATE OF DELIVERY</th>
                          <th>STATUS</th>
                          <th>REGION</th>
                          <th>UNIT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loading ? (
                          <tr><td colSpan="20">Loading outward packet report...</td></tr>
                        ) : outwardRows.length === 0 ? (
                          <tr><td colSpan="20">No outward packet records found for selected filters.</td></tr>
                        ) : (
                          outwardRows.map((row) => (
                            <tr key={row._id || row.packetId}>
                              <td>{row.packetId}</td>
                              <td>{row.downloadPod}</td>
                              <td>{row.packetType}</td>
                              <td>{row.documents}</td>
                              <td>{row.department}</td>
                              <td>{row.senderName}</td>
                              <td>{row.senderContactNumber}</td>
                              <td>{row.senderCheckout}</td>
                              <td>{row.senderRemark}</td>
                              <td>{row.supportDeskCheckout}</td>
                              <td>{row.deskRemark}</td>
                              <td>{row.securityCheckout}</td>
                              <td>{row.securityRemark}</td>
                              <td>{row.docketNo}</td>
                              <td>{row.docketDate}</td>
                              <td>{row.deliveryProvider}</td>
                              <td>{row.expectedDeliveryDate}</td>
                              <td>{row.statusLabel}</td>
                              <td>{row.region}</td>
                              <td>{row.unit}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          )}

          {selectedMaterial ? (
            <div className="rp-history-modal-overlay" role="dialog" aria-modal="true">
              <div className="rp-history-modal">
                <div className="rp-history-head">
                  <h3>Material History View</h3>
                  <button type="button" onClick={() => setSelectedMaterial(null)}>x</button>
                </div>

                <table className="rp-history-summary">
                  <tbody>
                    <tr>
                      <td>Challan Number</td>
                      <td>{safeText(selectedMaterial.challanNumber)}</td>
                      <td>Raise Date</td>
                      <td>{safeText(selectedMaterial.raiseDate)}</td>
                    </tr>
                    <tr>
                      <td>Movement Type</td>
                      <td>{safeText(selectedMaterial.movementType)}</td>
                      <td>Current Status</td>
                      <td>{safeText(selectedMaterial.status)}</td>
                    </tr>
                  </tbody>
                </table>

                <h4>Action History</h4>
                <table className="rp-history-table">
                  <thead>
                    <tr>
                      <th>ACTION BY</th>
                      <th>ACTION</th>
                      <th>ACTION IN</th>
                      <th>ACTION DATE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditSteps.length === 0 ? (
                      <tr><td colSpan="4">No action history found.</td></tr>
                    ) : (
                      auditSteps.map((step, idx) => (
                        <tr key={`${step.at || "step"}-${idx}`}>
                          <td>{safeText(step.actorName)} ({safeText(step.actorRole)})</td>
                          <td>{safeText(step.action)}</td>
                          <td>{safeText(step.toStatus)}</td>
                          <td>{formatDateTime(step.at)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                <div className="rp-status-timeline">
                  {auditSteps.length === 0 ? (
                    <div className="rp-step">
                      <div className="rp-step-dot">i</div>
                      <p>No status steps available</p>
                    </div>
                  ) : (
                    auditSteps.map((step, idx) => (
                      <div className="rp-step" key={`timeline-${step.at || "na"}-${idx}`}>
                        <div className="rp-step-dot">✓</div>
                        <strong>{safeText(step.action)}</strong>
                        <span>{formatDateTime(step.at)}</span>
                        <small>{safeText(step.actorName)}</small>
                      </div>
                    ))
                  )}
                </div>

                <div className="rp-history-actions">
                  <button type="button" onClick={() => setSelectedMaterial(null)}>Close</button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default Reports;
