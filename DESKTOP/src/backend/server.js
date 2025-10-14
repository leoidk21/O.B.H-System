// =======================
// server.js (FIXED VERSION)
// =======================
const express = require("express");
const cors = require("cors");
const path = require("path");
const dotenv = require("dotenv");
const pool = require("./db");

// Load .env
dotenv.config({ path: path.join(__dirname, ".env") });
console.log("🚀 ================================");
console.log("🚀 Server starting...");
console.log("🚀 ================================");
console.log("JWT_SECRET:", process.env.JWT_SECRET ? "LOADED" : "MISSING");
console.log("GOOGLE_CLIENT_ID:", process.env.GOOGLE_CLIENT_ID ? "LOADED" : "MISSING");

// Create app
const app = express();

// CORS - SIMPLIFIED
app.use(cors());

// Body parsing
app.use(express.json());

// Request logger
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  if (req.headers.authorization) {
    console.log("  🔐 Has Authorization header");
  }
  next();
});

// ------------------------------
// API ROUTES
// ------------------------------
console.log("📦 Loading routes...");

// FIXED: Remove duplicate auth route
app.use("/api/auth", require("./routes/auth"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/superadmin", require("./routes/superAdmin"));
app.use("/api", require("./routes/mobile-users"));
app.use("/api/event-plans", require("./routes/event-plan"));
app.use("/api/admin/event-plans", require("./routes/event-auth"));

// ------------------------------
// TEST ENDPOINTS (Add these first)
// ------------------------------
app.get("/api/test", (req, res) => {
  console.log("TEST: Basic API test");
  res.json({ message: "Basic test works!", timestamp: new Date().toISOString() });
});

// ------------------------------
// Health check endpoint
// ------------------------------
app.get("/api", (req, res) => {
  console.log("🏓 Health check hit");
  res.json({ 
    message: "API is running",
    timestamp: new Date().toISOString()
  });
});

// ------------------------------
// Serve static files (frontend)
// ------------------------------
app.use(express.static(path.join(__dirname, "../")));

// ------------------------------
// 404 handler - FIXED (remove the problematic one)
// ------------------------------
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    console.log(`❌ 404 API: ${req.method} ${req.originalUrl}`);
    res.status(404).json({
      error: "API endpoint not found",
      path: req.originalUrl
    });
  } else {
    // For non-API routes, serve the frontend
    res.sendFile(path.join(__dirname, "../LandingPage.html"));
  }
});

// ------------------------------
// Global error handler - FIXED
// ------------------------------
app.use((err, req, res, next) => {
  console.error("💥 Global Error Handler:", err);
  res.status(500).json({
    error: "Internal server error",
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// ------------------------------
// Start Server
// ------------------------------
const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 ================================`);
  console.log(`🚀 Server started successfully!`);
  console.log(`🚀 ================================`);
  console.log(`🚀 Local:   http://localhost:${PORT}`);
  console.log(`🚀 Network: http://192.168.1.7:${PORT}`);
  console.log(`🚀 ================================`);
});

// ------------------------------
// Test database connection
// ------------------------------
pool.query("SELECT NOW()", (err, res) => {
  if (err) {
    console.error("❌ Database connection error:", err);
  } else {
    console.log("✅ Database connected:", res.rows[0]);
  }
});