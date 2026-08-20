const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/appointmentController");

router.get("/", ctrl.getAppointments);
router.post("/", ctrl.bookAppointment);
router.get("/:id", ctrl.getAppointment);
router.patch("/:id/status", ctrl.updateStatus);
router.put("/:id", ctrl.updateAppointment);
router.delete("/:id", ctrl.deleteAppointment);
router.get("/:id/whatsapp-link", ctrl.getWhatsappLink);
router.get("/:id/download", ctrl.downloadAppointmentPDF);

module.exports = router;
