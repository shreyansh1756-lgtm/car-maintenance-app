import { useState, useEffect } from "react";
import { Line } from "react-chartjs-2";
import { getDueStatus, calculateHealth } from "./health";
import {
  Chart as ChartJS,
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
} from "chart.js";

ChartJS.register(LineElement, CategoryScale, LinearScale, PointElement);

const API_URL = process.env.REACT_APP_API_URL || "https://car-maintenance-app-ptbt.onrender.com";

// Calls the API and turns error responses into readable messages.
async function api(path, body) {
  const res = await fetch(`${API_URL}${path}`, body && {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.details ? Object.values(data.details).join(". ") : data.error || "Request failed");
  return data;
}

function App() {
  const [error, setError] = useState("");

  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [mileage, setMileage] = useState("");
  const [vehicles, setVehicles] = useState([]);

  const [serviceType, setServiceType] = useState("");
  const [serviceDate, setServiceDate] = useState("");
  const [cost, setCost] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [maintenance, setMaintenance] = useState([]);

  const [darkMode, setDarkMode] = useState(true);

  // Run an action and show any problem on the page
  const attempt = async (action) => {
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    api("/vehicles").then(setVehicles).catch((e) => setError(e.message));
  }, []);

  // Load maintenance when the vehicle changes; ignore a slow reply for a vehicle no longer selected
  useEffect(() => {
    if (!selectedVehicle) return undefined;
    let current = true;
    setMaintenance([]);
    api(`/maintenance/${selectedVehicle._id}`)
      .then((data) => current && setMaintenance(data))
      .catch((e) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [selectedVehicle]);

  const addVehicle = () =>
    attempt(async () => {
      await api("/addVehicle", { brand, model, year, mileage });
      setVehicles(await api("/vehicles"));
      setBrand("");
      setModel("");
      setYear("");
      setMileage("");
    });

  const addMaintenance = () =>
    attempt(async () => {
      if (!selectedVehicle) throw new Error("Select a vehicle first");
      await api("/addMaintenance", {
        vehicle_id: selectedVehicle._id,
        service_type: serviceType,
        service_date: serviceDate,
        cost,
      });
      setMaintenance(await api(`/maintenance/${selectedVehicle._id}`));
      setServiceType("");
      setServiceDate("");
      setCost("");
    });

  // Chart data
  const chartData = {
    labels: maintenance.map((m) => m.service_date),
    datasets: [
      {
        label: "Maintenance Cost",
        data: maintenance.map((m) => m.cost),
        borderColor: "#22c55e",
        tension: 0.3,
      },
    ],
  };

  // Styles
  const card = {
    background: darkMode ? "#1e293b" : "#fff",
    padding: "20px",
    marginBottom: "20px",
    borderRadius: "12px",
    boxShadow: darkMode
      ? "0 4px 20px rgba(0,0,0,0.4)"
      : "0 4px 10px rgba(0,0,0,0.1)",
  };

  const input = {
    width: "100%",
    padding: "10px",
    margin: "6px 0",
    borderRadius: "8px",
    border: darkMode ? "1px solid #334155" : "1px solid #ccc",
    background: darkMode ? "#0f172a" : "#fff",
    color: darkMode ? "#fff" : "#000",
  };

  const button = {
    padding: "10px 16px",
    borderRadius: "8px",
    border: "none",
    cursor: "pointer",
    marginTop: "8px",
    fontWeight: "bold",
    background: "#22c55e",
    color: "#fff",
  };

  return (
    <div
      style={{
        padding: "20px",
        background: darkMode ? "#0f172a" : "#f4f6f8",
        color: darkMode ? "#fff" : "#000",
        minHeight: "100vh",
      }}
    >
      <h1 style={{ textAlign: "center" }}>🚗 Car Maintenance</h1>

      <button onClick={() => setDarkMode(!darkMode)} style={button}>
        Toggle {darkMode ? "Light" : "Dark"} Mode
      </button>

      {error && (
        <p role="alert" style={{ background: "#b91c1c", color: "#fff", padding: "10px", borderRadius: "8px" }}>
          {error}
        </p>
      )}

      {/* Dashboard */}
      {selectedVehicle && (
        <div style={card}>
          <h2>Dashboard</h2>
          <p>🚘 {selectedVehicle.brand} {selectedVehicle.model}</p>
          <p>📊 Mileage: {selectedVehicle.mileage} km</p>
          <p><b>❤️ Health: {calculateHealth(maintenance)}%</b></p>
        </div>
      )}

      {/* Add Vehicle */}
      <div style={card}>
        <h2>Add Vehicle</h2>
        <input style={input} placeholder="Brand" value={brand} onChange={(e) => setBrand(e.target.value)} />
        <input style={input} placeholder="Model" value={model} onChange={(e) => setModel(e.target.value)} />
        <input style={input} type="number" placeholder="Year" value={year} onChange={(e) => setYear(e.target.value)} />
        <input style={input} type="number" placeholder="Mileage" value={mileage} onChange={(e) => setMileage(e.target.value)} />
        <button style={button} onClick={addVehicle}>Add Vehicle</button>
      </div>

      {/* Select Vehicle */}
      <div style={card}>
        <h2>Select Vehicle</h2>
        {vehicles.map((v) => (
          <div
            key={v._id}
            onClick={() => setSelectedVehicle(v)}
            style={{
              cursor: "pointer",
              padding: "10px",
              borderRadius: "8px",
              marginBottom: "5px",
              background:
                selectedVehicle?._id === v._id
                  ? "#22c55e"
                  : darkMode ? "#1e293b" : "#e2e8f0",
              color: darkMode || selectedVehicle?._id === v._id ? "#fff" : "#000",
            }}
          >
            🚘 {v.brand} {v.model}
          </div>
        ))}
      </div>

      {/* Add Maintenance */}
      <div style={card}>
        <h2>Add Maintenance</h2>
        <input style={input} placeholder="Service Type" value={serviceType} onChange={(e) => setServiceType(e.target.value)} />
        <input style={input} type="date" value={serviceDate} onChange={(e) => setServiceDate(e.target.value)} />
        <input style={input} type="number" placeholder="Cost" value={cost} onChange={(e) => setCost(e.target.value)} />
        <button style={button} onClick={addMaintenance}>Add Service</button>
      </div>

      {/* Chart */}
      <div style={card}>
        <h2>Maintenance Chart 📊</h2>
        <Line data={chartData} />
      </div>

      {/* History */}
      <div style={card}>
        <h2>Maintenance History</h2>
        {maintenance.map((m) => (
          <div key={m._id}>
            <b>{m.service_type}</b> — ₹{m.cost}
            <br />
            {m.service_date} — {getDueStatus(m.service_date, m.service_type)}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
