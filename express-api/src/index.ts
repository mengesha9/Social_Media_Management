import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import actionsRouter from "./routes/actions-routes";
import usersRouter from "./users/users-routes";
import charactersRouter from "./routes/character-routes";
import analyticsRouter from "./analytics/analytics-routes";
import os from "os";

dotenv.config();

// Log environment variables for debugging
console.log("[ENV] Environment variables loaded:");
console.log(
  "[ENV] TOGETHER_API_KEY:",
  process.env.TOGETHER_API_KEY
    ? `${process.env.TOGETHER_API_KEY.substring(0, 10)}...`
    : "NOT SET"
);
console.log(
  "[ENV] EXPRESS_SECRET:",
  process.env.EXPRESS_SECRET ? "SET" : "NOT SET"
);
console.log("[ENV] PORT:", process.env.PORT || "8081 (default)");

const app = express();
const port = parseInt(process.env.PORT || "8081", 10);

// Apply CORS first
app.use(
  cors({
    origin: "*", // Allow all origins for development
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-USER-ID",
      "X-Express-Secret",
    ],
  })
);

app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: true, limit: "100mb" }));

// Add debugging middleware to log requests
// app.use((req, res, next) => {
//   console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
//   console.log("Headers:", req.headers);
//   console.log("Body:", req.body);
//   next();
// });

// Health check route (BEFORE auth middleware)
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    hostname: os.hostname(),
    networkInterfaces: os.networkInterfaces(),
  });
});

// middleware to check express secret
app.use((req, res, next) => {
  const apiKey = req.get("X-Express-Secret");

  if (!apiKey || apiKey !== process.env.EXPRESS_SECRET) {
    // Log detailed information about unauthorized access attempts
    console.warn({
      message: "UNAUTHORIZED ACCESS ATTEMPT",
      timestamp: new Date().toISOString(),
      ip: req.ip,
      method: req.method,
      path: req.path,
      userAgent: req.get("User-Agent"),
      origin: req.get("Origin"),
      referer: req.get("Referer"),
      host: req.get("Host"),
      requestId: req.get("X-Request-ID") || "unknown",
      headers: Object.keys(req.headers).join(", ")
    });
    return res.status(403).json({ message: "Forbidden" });
  }

  next();
});

// Routes
app.use("/character", charactersRouter);
app.use("/actions", actionsRouter);
app.use("/analytics", analyticsRouter);
app.use("/users", usersRouter);

// Error handling middleware
app.use(
  (
    err: any,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    console.error("Error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
);

// Start the server
app.listen(port, "0.0.0.0", () => {
  console.log(`Server is running on port ${port}`);
});
