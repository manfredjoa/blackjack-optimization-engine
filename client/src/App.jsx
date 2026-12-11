import { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [serverStatus, setServerStatus] = useState("Checking...");
  const [databaseStatus, setDatabaseStatus] = useState("Checking...");

  useEffect(() => {
    fetch("http://localhost:3001/api/health")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Server unavailable");
        }
        return response.json();
      })
      .then((data) => {
        setServerStatus(data.status);
        setDatabaseStatus(data.database ? "Connected" : "Disconnected");
      })
      .catch(() => {
        setServerStatus("Disconnected");
        setDatabaseStatus("Unavailable");
      });
  }, []);

  return (
    <main className="app">
      <h1>Blackjack Optimization Engine</h1>
      <p>
        An interactive blackjack platform for exploring game strategies,
        simulating millions of hands, analyzing house edges, and calculating
        mathematically optimal player decisions.
      </p>

      <section className="status">
        <h2>System Status</h2>
        <p>Backend: {serverStatus}</p>
        <p>Database: {databaseStatus}</p>
      </section>
    </main>
  );
}

export default App;
