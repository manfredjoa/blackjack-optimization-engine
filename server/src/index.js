import express from "express";
import cors from "cors";
import "dotenv/config";
import db from "./db/database.js";

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  }),
);

app.use(express.json());

app.get("/api/health", (req, res) => {
  const result = db.prepare("SELECT 1 AS ok").get();

  res.json({
    status: "ok",
    database: result.ok === 1,
  });
});

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
