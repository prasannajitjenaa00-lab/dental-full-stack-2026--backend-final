const express = require("express");
const router = express.Router();
const { getSharedReport } = require("../controllers/reportController");
const { getSharedBill } = require("../controllers/billController");
const { getSharedAppointmentPrescription } = require("../controllers/appointmentController");

// These are the URLs embedded in the "Send WhatsApp" deep links.
// No auth required - the UUID token itself is the access control.
router.get("/report/:token", getSharedReport);
router.get("/bill/:token", getSharedBill);
router.get("/appointment/:token", getSharedAppointmentPrescription);

module.exports = router;
