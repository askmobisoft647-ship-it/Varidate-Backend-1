import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import { dbconnection } from "./Connection/dbconnection.js";
import userroutes from "./Routes/userroutes.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

// ✅ Connect DB
dbconnection();

// ✅ Allowed Origins
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "https://app.veridate.live"  // your deployed frontend
];

// ✅ CORS Middleware
app.use(cors({
  origin: function (origin, callback) {
    // allow requests with no origin (like mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    } else {
      return callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,  // allow cookies, authorization headers
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"]
}));

// ✅ Parse JSON
app.use(express.json());

// ✅ Routes
app.use("/api", userroutes);

// ✅ Health Check
app.get("/", (req, res) => {
  res.send("Backend is running...");
});

// ✅ Handle Preflight
app.options("*", cors());

// ✅ Start Server
app.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
});
