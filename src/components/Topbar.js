import React from "react";
import { FaSun, FaMoon } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

import "../style/style.css";

function Topbar({
  username,
  role,
  darkMode = false,
  setDarkMode,
}) {
  const navigate = useNavigate();

  const storedUsername = localStorage.getItem("username") || "User";
  const storedRole = localStorage.getItem("userRole") || "user";

  const displayUsername = username || storedUsername;
  const displayRole = (role || storedRole)
    .toString()
    .trim()
    .replace(/^./, (ch) => ch.toUpperCase());

  const handleLogout = () => {
    localStorage.removeItem("userRole");
    localStorage.removeItem("username");
    navigate("/");
  };

  const initials = displayUsername
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  return (
    <div className="topbar">
      <div className="topbar-left">
        <h2>eNX Portal – Entry, Exit & Material Movement</h2>
      </div>

      <div className="topbar-right">

  <div className="theme-toggle">
    <input
      type="checkbox"
      id="themeToggle"
      checked={Boolean(darkMode)}
      onChange={() => typeof setDarkMode === "function" && setDarkMode(!darkMode)}
    />
    <label htmlFor="themeToggle" className="toggle-label">
      {darkMode ? <FaSun className="icon" /> : <FaMoon className="icon" />}
    </label>
  </div>

        <span>
          Welcome, {displayUsername} ({displayRole})
        </span>

        <div className="user-circle">{initials}</div>

        <button className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </div>
  );
}

export default Topbar;
