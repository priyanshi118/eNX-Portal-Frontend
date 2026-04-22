import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import "../style/style.css";

// Use environment variable (best practice)
const BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

function PassPage() {
  const { passPageId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!passPageId) {
      setError("Invalid pass link");
      setLoading(false);
      return;
    }

    const fetchPass = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/appointments/pass/${passPageId}`);

        if (!res.ok) {
          throw new Error("Pass not found");
        }

        const result = await res.json();
        setData(result);
      } catch (err) {
        console.error("Error fetching pass:", err);
        setError("Pass not found");
      } finally {
        setLoading(false);
      }
    };

    fetchPass();
  }, [passPageId]);

  if (loading)
    return (
      <div className="pass-container">
        <h3>Loading...</h3>
      </div>
    );

  if (error)
    return (
      <div className="pass-container">
        <h3>❌ {error}</h3>
      </div>
    );

  return (
    <div className="pass-container">
      <div className="pass-card">
        <div className="pass-header">
          <h2>eNX Portal</h2>
          <h3>🎫 e-Pass</h3>
        </div>

        <div className="pass-qr">
          {data?.qrCode ? (
            <img
              src={data.qrCode}
              alt="QR Code"
              style={{ maxWidth: "250px" }}
            />
          ) : (
            <div>No QR Code Available</div>
          )}
        </div>
        <div className="pass-details">
          <table>
            <tbody>
              <tr>
                <td>Pass ID:</td>
                <td>{data.passPageId}</td>
              </tr>
              <tr>
                <td>Visitor:</td>
                <td>{data.visitorName}</td>
              </tr>
              <tr>
                <td>Company:</td>
                <td>{data.company}</td>
              </tr>
              <tr>
                <td>Date:</td>
                <td>{data.date}</td>
              </tr>
              <tr>
                <td>Time:</td>
                <td>{data.time}</td>
              </tr>
              <tr>
                <td>Status:</td>
                <td>{data.status}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="pass-footer">
          <p>📱 Show this QR at the gate</p>
        </div>
      </div>
    </div>
  );
}

export default PassPage;