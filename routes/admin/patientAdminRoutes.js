const express = require("express");
const router = express.Router();
const ctrl = require("../../controllers/patientController");

router.get("/", ctrl.getPatients);
router.post("/", ctrl.createPatient);
router.get("/:id", ctrl.getPatientProfile);
router.put("/:id", ctrl.updatePatient);
router.delete("/:id", ctrl.deletePatient);
router.post("/:id/notes", ctrl.addNote);
router.get("/:id/prescription-download", ctrl.downloadPatientPrescription);

module.exports = router;
