import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";  // ✅ good for security headers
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
    // allow requests with no origin (Postman, curl, mobile apps)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    } else {
      console.warn(`❌ CORS blocked request from: ${origin}`);
      return callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
}));

// ✅ Security Headers
app.use(helmet());

// ✅ Body Parser
app.use(express.json());

// ✅ Routes
app.use("/api", userroutes);

// ✅ Health Check
app.get("/", (req, res) => {
  res.send("🚀 Backend is running...");
});

// ✅ Preflight Handling
app.options("*", cors());

// ✅ Global Error Handler
app.use((err, req, res, next) => {
  console.error("❌ Error:", err.message);
  res.status(500).json({ success: false, message: err.message });
});

// ✅ Start Server
app.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
});
