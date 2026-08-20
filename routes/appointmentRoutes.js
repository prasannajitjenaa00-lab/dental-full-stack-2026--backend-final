const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/appointmentController");

// PUBLIC - website booking form. Mounted at /api/appointments
router.post("/", ctrl.bookAppointment);
router.get("/slots-status", ctrl.getSlotsStatus);

module.exports = router;
