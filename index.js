import express from 'express'
import dotenv from 'dotenv'
import cors from 'cors'
import { dbconnection } from './Connection/dbconnection.js';
import userroutes from './Routes/userroutes.js';

const app = express()
const port = process.env.PORT || 3000;
dotenv.config();
dbconnection();

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'https://varidate.veridate.live',
  'https://veridate.live',
  'https://app.veridate.live',
  'https://www.app.veridate.live'   // add this just in case
];

// Custom CORS + preflight handler
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.header("Access-Control-Allow-Origin", origin);
  }
  res.header("Access-Control-Allow-Credentials", "true");
  res.header("Access-Control-Allow-Methods", "GET,PUT,POST,DELETE,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.sendStatus(200); // End preflight early
  }
  next();
});

// Debug log
app.use((req, res, next) => {
  console.log("Request origin:", req.headers.origin);
  next();
});

// Regular CORS middleware
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));
app.use('/api', userroutes);

app.listen(port, () => {
  console.log(`Backend running on port ${port}`)
});
