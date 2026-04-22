import React from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from "recharts";

const visitorData = [
  { day: "Mon", visitors: 20 },
  { day: "Tue", visitors: 35 },
  { day: "Wed", visitors: 28 },
  { day: "Thu", visitors: 40 },
  { day: "Fri", visitors: 32 },
  { day: "Sat", visitors: 18 }
];

const materialData = [
  { day: "Mon", movement: 5 },
  { day: "Tue", movement: 8 },
  { day: "Wed", movement: 6 },
  { day: "Thu", movement: 10 },
  { day: "Fri", movement: 7 },
  { day: "Sat", movement: 4 }
];

function Charts() {
  return (
    <div style={{ display: "flex", gap: "20px", marginTop: "20px" }}>
      
      {/* Visitor Chart */}
      <div className="card" style={{ flex: 1 }}>
        <h3>Weekly Visitor Entry</h3>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={visitorData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="day" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="visitors" fill="#ef4444" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Material Chart */}
      <div className="card" style={{ flex: 1 }}>
        <h3>Material Movement</h3>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={materialData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="day" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="movement" stroke="#2563eb" />
          </LineChart>
        </ResponsiveContainer>
      </div>

    </div>
  );
}

export default Charts;
