import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { config } from "./config/index.js";
import scraperRoutes from "./routes/scraper.js";
import analyticsRoutes from "./routes/analytics.js";

// Initialize express app
const app = express();

// Middleware
app.use(helmet()); // Security headers
app.use(cors()); // Enable CORS
app.use(express.json()); // Parse JSON bodies

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Routes
app.use("/api", scraperRoutes);
app.use("/api", analyticsRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("API Error:", err.stack);
  res.status(500).json({
    status: "error",
    message: err.message || "Something broke!",
    path: req.path,
  });
});

// Start server
app.listen(config.server.port, () => {
  console.log(`Server is running on port ${config.server.port}`);
});

// Import workers to start processing jobs
import "./workers/scraper.js";
import "./workers/analytics.js";
import "./workers/raw-analytics.js";
