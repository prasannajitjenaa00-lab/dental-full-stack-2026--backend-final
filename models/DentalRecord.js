const mongoose = require("mongoose");

// Every visit creates a NEW DentalRecord document. Nothing here is ever
// edited or overwritten by later visits - the tooth chart's "current" state
// is always derived by reading the most recent record for a given tooth.
const TOOTH_CONDITIONS = [
  "healthy",
  "filling",
  "root_canal",
  "crown",
  "implant",
  "treatment_required",
  "extracted",
];

const VISIT_STATUSES = ["pending", "ongoing", "completed", "follow_up"];

const toothEntrySchema = new mongoose.Schema(
  {
    toothNumber: { type: Number, required: true },
    condition: { type: String, enum: TOOTH_CONDITIONS, default: "treatment_required" }, // drives chart color
    diagnosis: { type: String, trim: true, default: "" },
    treatment: { type: String, trim: true, default: "" }, // treatment performed
    treatmentStatus: { type: String, enum: VISIT_STATUSES, default: "completed" },
    notes: { type: String, trim: true, default: "" },
    surfaces: { type: mongoose.Schema.Types.Mixed, default: {} },
    recessionBuccal: { type: String, trim: true, default: "" },
    pocketDepthBuccal: { type: String, trim: true, default: "" },
    mobilityBuccal: { type: String, trim: true, default: "" },
    recessionPalatal: { type: String, trim: true, default: "" },
    pocketDepthPalatal: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const fileRefSchema = new mongoose.Schema(
  {
    filePath: { type: String, required: true }, // relative path under /uploads
    fileName: { type: String, required: true },
    mimeType: { type: String, default: "" },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const dentalRecordSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, index: true },
    visitDate: { type: Date, default: Date.now, index: true },
    chiefComplaint: { type: String, trim: true, default: "" },
    diagnosis: { type: String, trim: true, default: "" },
    treatmentPlan: { type: String, trim: true, default: "" },
    medicinePrescribed: { type: String, trim: true, default: "" },
    treatmentStatus: { type: String, enum: VISIT_STATUSES, default: "completed" },
    teeth: { type: [toothEntrySchema], default: [] },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor" },
    clinicalNotes: { type: String, trim: true, default: "" },
    prescriptions: { type: [fileRefSchema], default: [] },
    xrays: { type: [fileRefSchema], default: [] },
    photos: { type: [fileRefSchema], default: [] }, // clinical images
    nextAppointmentDate: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin" },
  },
  { timestamps: true }
);

dentalRecordSchema.index({ patient: 1, visitDate: -1 });
dentalRecordSchema.index({ patient: 1, "teeth.toothNumber": 1 });

const DentalRecord = mongoose.model("DentalRecord", dentalRecordSchema);
DentalRecord.TOOTH_CONDITIONS = TOOTH_CONDITIONS;
DentalRecord.VISIT_STATUSES = VISIT_STATUSES;

module.exports = DentalRecord;
