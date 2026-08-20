const express = require("express");
const router = express.Router();
const {
  uploadXray,
  uploadPrescription,
  uploadClinicalPhoto,
  uploadDentalVisitFiles,
} = require("../../middleware/upload");
const ctrl = require("../../controllers/dentalRecordController");

// Search must be registered before "/:patientId" so it isn't swallowed as a param
router.get("/search", ctrl.searchPatients);
router.get("/", ctrl.getAllDentalRecords);

router.get("/file/:recordId/:kind/:fileId/download", ctrl.downloadRecordFile);

router.get("/:patientId/pdf", ctrl.downloadDentalRecordPDF);
router.get("/:patientId/tooth/:toothNumber", ctrl.getToothHistory);
router.post("/:patientId/visit", uploadDentalVisitFiles, ctrl.addVisit);
router.post("/:patientId/appointment", ctrl.bookQuickAppointment);
router.get("/:patientId", ctrl.getPatientOverview);

router.post("/:recordId/xray", uploadXray.single("file"), ctrl.uploadXrayToRecord);
router.post("/:recordId/prescription", uploadPrescription.single("file"), ctrl.uploadPrescriptionToRecord);
router.post("/:recordId/photo", uploadClinicalPhoto.single("file"), ctrl.uploadPhotoToRecord);
router.delete("/:recordId", ctrl.deleteDentalRecord);

module.exports = router;
