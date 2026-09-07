require("dotenv").config();
const express = require("express");
const path = require("path");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const mongoSanitize = require("express-mongo-sanitize");
const rateLimit = require("express-rate-limit");

const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const publicRoutes = require("./routes/publicRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const contactRoutes = require("./routes/contactRoutes");
const shareRoutes = require("./routes/shareRoutes");
const adminRoutes = require("./routes/admin/index");

const app = express();

connectDB();

// --- Core middleware ---
app.use(helmet({ crossOriginResourcePolicy: false })); // allow serving /uploads cross-origin

const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(",").map((url) => url.trim().replace(/\/$/, ""))
  : [];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps or curl)
      if (!origin) return callback(null, true);
      const normalizedOrigin = origin.replace(/\/$/, "");
      const isAllowed =
        allowedOrigins.includes(normalizedOrigin) ||
        process.env.NODE_ENV !== "production" ||
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalizedOrigin);

      if (isAllowed) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(mongoSanitize());
if (process.env.NODE_ENV !== "production") app.use(morgan("dev"));

// Basic rate limiting on public write endpoints to deter abuse
const publicWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(["/api/appointments", "/api/contact"], publicWriteLimiter);

// Stricter limiter on the admin login endpoint
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/admin/auth/login", loginLimiter);

// --- Static file serving for uploaded assets (VPS-local /uploads folder) ---
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// --- Routes ---
app.get("/api/health", (req, res) => res.json({ success: true, message: "API is running" }));
app.use("/api", publicRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/share", shareRoutes);
app.use("/api/admin", adminRoutes);

// NOTE on WhatsApp: this app only ever builds free wa.me deep links (see utils/whatsapp.js).
// To upgrade to the paid WhatsApp Business API later, add a new
// utils/whatsappBusinessApi.js and swap the implementation behind the same
// buildWhatsappLink/sendWhatsappMessage interface - no controller changes needed.

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`[Server] SmileCare backend running on port ${PORT} (${process.env.NODE_ENV || "development"})`);
});

// Trigger nodemon restart 2

