const express = require("express");
const router = express.Router();
const { protectAdmin } = require("../../middleware/auth");

const authRoutes = require("../authRoutes");
const appointmentAdminRoutes = require("./appointmentAdminRoutes");
const patientAdminRoutes = require("./patientAdminRoutes");
const dentalRecordAdminRoutes = require("./dentalRecordAdminRoutes");
const doctorAdminRoutes = require("./doctorAdminRoutes");
const serviceAdminRoutes = require("./serviceAdminRoutes");
const reviewAdminRoutes = require("./reviewAdminRoutes");
const galleryAdminRoutes = require("./galleryAdminRoutes");
const reportAdminRoutes = require("./reportAdminRoutes");
const billAdminRoutes = require("./billAdminRoutes");
const contactAdminRoutes = require("./contactAdminRoutes");
const settingAdminRoutes = require("./settingAdminRoutes");
const dashboardAdminRoutes = require("./dashboardAdminRoutes");
const notificationAdminRoutes = require("./notificationAdminRoutes");

// /api/admin/auth/* handles its own protection internally (login is public)
router.use("/auth", authRoutes);

// Everything else under /api/admin/* requires a valid admin JWT
router.use("/appointments", protectAdmin, appointmentAdminRoutes);
router.use("/patients", protectAdmin, patientAdminRoutes);
router.use("/dental-records", protectAdmin, dentalRecordAdminRoutes);
router.use("/doctors", protectAdmin, doctorAdminRoutes);
router.use("/services", protectAdmin, serviceAdminRoutes);
router.use("/reviews", protectAdmin, reviewAdminRoutes);
router.use("/gallery", protectAdmin, galleryAdminRoutes);
router.use("/reports", protectAdmin, reportAdminRoutes);
router.use("/bills", protectAdmin, billAdminRoutes);
router.use("/contact-messages", protectAdmin, contactAdminRoutes);
router.use("/settings", protectAdmin, settingAdminRoutes);
router.use("/dashboard", protectAdmin, dashboardAdminRoutes);
router.use("/notifications", protectAdmin, notificationAdminRoutes);

module.exports = router;
