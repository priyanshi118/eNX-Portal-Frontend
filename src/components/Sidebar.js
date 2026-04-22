import React, { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  FiActivity,
  FiChevronDown,
  FiClipboard,
  FiHome,
  FiPackage,
  FiTruck,
} from "react-icons/fi";
import "../style/style.css";

function Sidebar({ role }) {
  const [openMenu, setOpenMenu] = useState(null);
  const [pendingReceiptCount, setPendingReceiptCount] = useState(0);

  const activeRole = (role || localStorage.getItem("userRole") || "admin").toLowerCase();
  const dashboardPathByRole = {
    admin: "/admin-dashboard",
    security: "/security-dashboard",
    employee: "/employee-dashboard",
  };
  const dashboardPath = dashboardPathByRole[activeRole] || "/admin-dashboard";

  const toggleMenu = (menu) => {
    setOpenMenu(openMenu === menu ? null : menu);
  };

  useEffect(() => {
    if (activeRole !== "employee") return;

    let mounted = true;

    const loadPendingReceiptCount = async () => {
      try {
        const res = await fetch("http://localhost:5000/api/materials");
        const data = await res.json().catch(() => []);
        if (!res.ok || !Array.isArray(data) || !mounted) return;
        const count = data.filter((row) => row.status === "Returned Inward").length;
        setPendingReceiptCount(count);
      } catch (error) {
        if (mounted) {
          setPendingReceiptCount(0);
        }
      }
    };
    loadPendingReceiptCount();
    const focusHandler = () => loadPendingReceiptCount();
    window.addEventListener("focus", focusHandler);

    return () => {
      mounted = false;
      window.removeEventListener("focus", focusHandler);
    };
  }, [activeRole]);

  return (
    <aside className="sidebar advanced-sidebar d-flex flex-column">
      <div className="sidebar-brand d-flex align-items-center justify-content-between">
        <div>
          <h2 className="logo mb-0">eNX</h2>
          <span className="brand-tag">Portal Console</span>
        </div>
        <span className="pulse-dot" />
      </div>

      <nav className="sidebar-nav flex-grow-1">
        <NavLink
          to={dashboardPath}
          className={({ isActive }) =>
            `sidebar-link d-flex align-items-center gap-2 ${isActive ? "active" : ""}`
          }
        >
          <FiHome size={16} />
          Dashboard
        </NavLink> 

        <div className="sidebar-group">
          <button
            className={`sidebar-toggle-btn d-flex align-items-center justify-content-between w-100 ${
              openMenu === "visitors" ? "expanded" : ""
            }`}
            onClick={() => toggleMenu("visitors")}
            type="button"
          >
            <span className="d-flex align-items-center gap-2">
              <FiClipboard size={16} />
              Visitors
            </span>
            <FiChevronDown className="chevron" size={16} />
          </button>
          <div className={`submenu-wrap ${openMenu === "visitors" ? "show" : ""}`}>
            <Link to="/visitor-entry" className="sidebar-sublink d-block">
              Appointments
            </Link>
          </div>
        </div>

        {activeRole !== "admin" && (
          <div className="sidebar-group">
            <button
              className={`sidebar-toggle-btn d-flex align-items-center justify-content-between w-100 ${
                openMenu === "material" ? "expanded" : ""
              }`}
              onClick={() => toggleMenu("material")}
              type="button"
            >
              <span className="d-flex align-items-center gap-2">
                <FiPackage size={16} />
                Material
              </span>
              <FiChevronDown className="chevron" size={16} />
            </button>
            <div className={`submenu-wrap ${openMenu === "material" ? "show" : ""}`}>
              {activeRole === "security" ? (
                <>
                  <Link to="/material/security/outward" className="sidebar-sublink d-block">
                    Outward Desk
                  </Link>
                  <Link to="/material/security/inward" className="sidebar-sublink d-block">
                    Inward Desk
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/material" className="sidebar-sublink d-block">
                    Outward Register
                  </Link>
                  <Link to="/material?pendingReceipt=1" className="sidebar-sublink d-flex align-items-center justify-content-between">
                    <span>Pending Receipt</span>
                    {pendingReceiptCount > 0 && <span className="sidebar-pill">{pendingReceiptCount}</span>}
                  </Link>
                </>
              )}
            </div>
          </div>
        )}

        <div className="sidebar-group">
          <button
            className={`sidebar-toggle-btn d-flex align-items-center justify-content-between w-100 ${
              openMenu === "courier" ? "expanded" : ""
            }`}
            onClick={() => toggleMenu("courier")}
            type="button"
          >
            <span className="d-flex align-items-center gap-2">
              <FiTruck size={16} />
              Courier
            </span>
            <FiChevronDown className="chevron" size={16} />
          </button>
          <div className={`submenu-wrap ${openMenu === "courier" ? "show" : ""}`}>
            <Link to="/courier" className="sidebar-sublink d-block">
              Packet Movement
            </Link>
          </div>
        </div>

        <div className="sidebar-group">
          <button
            className={`sidebar-toggle-btn d-flex align-items-center justify-content-between w-100 ${
              openMenu === "reports" ? "expanded" : ""
            }`}
            onClick={() => toggleMenu("reports")}
            type="button"
          >
            <span className="d-flex align-items-center gap-2">
              <FiActivity size={16} />
              Reports
            </span>
            <FiChevronDown className="chevron" size={16} />
          </button>
          <div className={`submenu-wrap ${openMenu === "reports" ? "show" : ""}`}>
            <Link to="/reports" className="sidebar-sublink d-block">
              View Reports
            </Link>
          </div>
        </div>

      </nav>

      <div className="sidebar-footer">
        <small>Secure Access Suite</small>
      </div>
    </aside>
  );
}

export default Sidebar;