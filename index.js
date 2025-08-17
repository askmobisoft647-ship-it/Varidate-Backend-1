import express from 'express'
import dotenv from 'dotenv'
import cors from 'cors'
import { dbconnection } from './Connection/dbconnection.js'
import userroutes from './Routes/userroutes.js'

dotenv.config();
dbconnection();

const app = express();
const port = process.env.PORT || 3000;

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'https://varidate.veridate.live',
  'https://veridate.live',
  'https://app.veridate.live'
];

app.use((req, res, next) => {
  console.log("Request origin:", req.headers.origin);
  next();
});

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.error("Blocked by CORS:", origin);
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

// handle OPTIONS preflight for all routes
app.options('*', cors());

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

app.use('/api', userroutes);

app.listen(port, () => {
  console.log(`✅ Server listening on port ${port}`);
});
