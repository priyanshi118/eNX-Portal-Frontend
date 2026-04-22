import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "./logo.png";
import { FaUser, FaLock, FaEye, FaEyeSlash } from "react-icons/fa";

function Login() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleLogin = () => {
    const users = [
      { username: "admin", password: "1234", role: "admin" },
      { username: "security", password: "sec123", role: "security" },
      { username: "employee", password: "emp123", role: "employee" },
    ];

    const validUser = users.find(
      (u) => u.username === username && u.password === password
    );

    if (validUser) {
      setError("");

      localStorage.setItem("userRole", validUser.role);
      localStorage.setItem("username", validUser.username);

      // Role-based navigation
      if (validUser.role === "admin") {
        navigate("/admin-dashboard");
      } else if (validUser.role === "security") {
        navigate("/security-dashboard");
      } else if (validUser.role === "employee") {
        navigate("/employee-dashboard");
      }
    } else {
      setError("Invalid Username or Password");
    }
  };

  return (
    <>
      <style>{`
        * { box-sizing: border-box; }

        .login-container {
          height: 100vh;
          display: flex;
          justify-content: center;
          align-items: center;
          background: linear-gradient(135deg,#020617,#0f172a,#1e293b);
          position: relative;
          overflow: hidden;
        }

        .marquee {
          position: absolute;
          top: 20px;
          white-space: nowrap;
          color: #ffffff;
          font-size: 18px;
          opacity: 0.6;
          animation: scrollText 18s linear infinite;
        }

        @keyframes scrollText {
          from { transform: translateX(100%); }
          to { transform: translateX(-100%); }
        }

        .login-card {
          background: white;
          padding: 35px;
          border-radius: 12px;
          width: 340px;
          text-align: center;
          box-shadow: 0px 15px 40px rgba(0,0,0,0.5);
          z-index: 2;
        }

        .logo {
          width: 60px;
          margin-bottom: 10px;
        }

        .input-group {
          position: relative;
          margin: 18px 0;
          width: 100%;
        }

        .input-group input {
          width: 100%;
          padding: 12px 40px;
          border-radius: 6px;
          border: 1px solid #ccc;
          outline: none;
          transition: 0.3s;
        }

        .input-group input:focus {
          border: 2px solid #ef4444;
        }

        .input-group label {
          position: absolute;
          left: 40px;
          top: 12px;
          color: #777;
          background: white;
          padding: 0 5px;
          transition: 0.3s;
          pointer-events: none;
        }

        .input-group input:focus + label,
        .input-group input:not(:placeholder-shown) + label {
          top: -9px;
          font-size: 12px;
          color: #ef4444;
        }

        .icon {
          position: absolute;
          top: 13px;
          left: 12px;
          color: #555;
        }

        .eye {
          position: absolute;
          right: 12px;
          top: 13px;
          cursor: pointer;
          color: #555;
        }

        .login-btn {
          width: 100%;
          padding: 12px;
          margin-top: 12px;
          background: linear-gradient(45deg,#ff416c,#ff4b2b);
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-weight: bold;
        }

        .login-btn:hover {
          transform: scale(1.03);
        }

        .forgot {
          margin-top: 10px;
          font-size: 13px;
          color: red;
          cursor: pointer;
        }

        .error {
          color: red;
          font-size: 14px;
          margin-top: 8px;
        }
      `}</style>

      <div className="login-container">

        <div className="marquee">
          eNX Portal – Entry, Exit & Material Movement Portal
        </div>

        <div className="login-card">
          <img src={logo} alt="Logo" className="logo" />
          <h2>eNX Portal Login</h2>

          <div className="input-group">
            <FaUser className="icon" />
            <input
              type="text"
              placeholder=" "
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <label>User ID</label>
          </div>

          <div className="input-group">
            <FaLock className="icon" />

            <input
              type={showPassword ? "text" : "password"}
              placeholder=" "
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <label>Password</label>

            <span
              className="eye"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </span>
          </div>

          <button className="login-btn" onClick={handleLogin}>
            Login
          </button>

          {error && <p className="error">{error}</p>}

          <p className="forgot">Forgot Password?</p>
        </div>
      </div>
    </>
  );
}

export default Login;
