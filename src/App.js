import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

/* Pages */
import Login from "./pages/login";
import AppointmentList from "./pages/AppointmentList";
import AppointmentCreate from "./pages/AppointmentCreate";
import PassPage from "./pages/PassPage";



/* Dashboards */
import AdminDashboard from "./pages/AdminDashboard";
import SecurityDashboard from "./pages/SecurityDashboard";
import EmployeeDashboard from "./pages/EmployeeDashboard";

/* Modules */
import VisitorEntry from "./pages/VisitorEntry";
import MaterialMovement from "./pages/MaterialMovement";
import MaterialCreate from "./pages/MaterialCreate";
import MaterialView from "./pages/MaterialView";
import MaterialSecurityOutward from "./pages/MaterialSecurityOutward";
import MaterialSecurityInward from "./pages/MaterialSecurityInward";
import Courier from "./pages/Courier";
import Reports from "./pages/Reports";

function App() {
  return (
    <Router>
      <Routes>

        {/* Login */}
        <Route path="/" element={<Login />} />
<Route path="/visitor-entry" element={<AppointmentList />} />
<Route path="/visitor-entry/create" element={<AppointmentCreate />} />
<Route path="/visitor-entry/edit/:appointmentMongoId" element={<AppointmentCreate />} />
<Route path="/courier/new" element={<AppointmentCreate />} />
<Route path="/pass/:passPageId" element={<PassPage />} />


        {/* Role-based dashboards */}
        <Route path="/admin-dashboard" element={<AdminDashboard />} />
        <Route path="/security-dashboard" element={<SecurityDashboard />} />
        <Route path="/employee-dashboard" element={<EmployeeDashboard />} />

        {/* Module Pages */}
        <Route path="/visitor" element={<VisitorEntry />} />
        <Route path="/material" element={<MaterialMovement />} />
        <Route path="/material/new" element={<MaterialCreate />} />
        <Route path="/material/view/:materialId" element={<MaterialView />} />
        <Route path="/material/security/outward" element={<MaterialSecurityOutward />} />
        <Route path="/material/security/inward" element={<MaterialSecurityInward />} />
        <Route path="/courier" element={<Courier />} />
        <Route path="/reports" element={<Reports />} />
      </Routes>
    </Router>
  );
}

export default App;