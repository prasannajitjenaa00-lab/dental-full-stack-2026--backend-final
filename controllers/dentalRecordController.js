const fs = require("fs");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

const DentalRecord = require("../models/DentalRecord");
const Patient = require("../models/Patient");
const Report = require("../models/Report");
const Bill = require("../models/Bill");
const Appointment = require("../models/Appointment");

const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { getToothName, isValidTooth } = require("../utils/toothInfo");
const { getPatientCode, matchesPatientCode } = require("../utils/patientCode");
const { generateDentalRecordPDF } = require("../utils/pdfDentalRecord");

const TOOTH_CONDITIONS = DentalRecord.TOOTH_CONDITIONS;
const VISIT_STATUSES = DentalRecord.VISIT_STATUSES;

function serializePatient(p) {
  return {
    _id: p._id,
    name: p.name,
    phone: p.phone,
    email: p.email,
    age: p.age,
    gender: p.gender,
    address: p.address,
    bloodGroup: p.bloodGroup,
    medicalHistory: p.medicalHistory,
    patientCode: getPatientCode(p._id),
    registrationDate: p.createdAt,
  };
}

function isToday(dateLike) {
  if (!dateLike) return false;
  const d = new Date(dateLike);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

// Patient information always comes from the existing Patient Registration /
// Appointment modules - this module never creates or edits a Patient record,
// it only reads from those collections and attaches dental history on top.
async function findPatientsForQuery(raw) {
  if (/^[0-9a-fA-F]{24}$/.test(raw)) {
    const p = await Patient.findById(raw);
    return p ? [p] : [];
  }
  if (/^DEN-/i.test(raw)) {
    const candidates = await Patient.find({}).sort("-createdAt").limit(500);
    return candidates.filter((p) => matchesPatientCode(p._id, raw));
  }
  return Patient.find({
    $or: [{ phone: { $regex: raw, $options: "i" } }, { name: { $regex: raw, $options: "i" } }],
  })
    .sort("-createdAt")
    .limit(20);
}

// GET /api/admin/dental-records/search?q=  (matches mobile number, patient ID, or name)
const searchPatients = asyncHandler(async (req, res) => {
  const { q = "", mobile = "", patientId = "", name = "" } = req.query;
  const raw = q.trim() || mobile.trim() || patientId.trim() || name.trim();

  if (!raw) {
    throw new ApiError(400, "Provide a mobile number, patient ID, or name to search");
  }

  const patients = await findPatientsForQuery(raw);

  // Enrich each result with appointment date / last visit / status, pulled
  // read-only from the existing Appointment and DentalRecord collections.
  const data = await Promise.all(
    patients.map(async (p) => {
      const [nextAppt, lastRecord] = await Promise.all([
        Appointment.findOne({ patient: p._id, status: { $in: ["pending", "approved", "rescheduled"] } }).sort(
          "-createdAt"
        ),
        DentalRecord.findOne({ patient: p._id }).sort("-visitDate"),
      ]);

      let appointmentLabel = "—";
      if (nextAppt?.preferredDate) {
        appointmentLabel = isToday(nextAppt.preferredDate)
          ? "Today"
          : new Date(nextAppt.preferredDate).toLocaleDateString("en-IN");
      }

      return {
        ...serializePatient(p),
        appointmentLabel,
        lastVisit: lastRecord?.visitDate || null,
        status: lastRecord?.treatmentStatus || (nextAppt ? "scheduled" : "no visits yet"),
      };
    })
  );

  res.json({ success: true, count: data.length, data });
});

// GET /api/admin/dental-records/:patientId
const getPatientOverview = asyncHandler(async (req, res) => {
  const { patientId } = req.params;
  const patient = await Patient.findById(patientId);
  if (!patient) throw new ApiError(404, "Patient not found");

  const records = await DentalRecord.find({ patient: patientId }).populate("doctor", "name").sort("-visitDate");

  // Current tooth chart = most recent condition per tooth (records are newest-first,
  // so the first time we see a tooth number is its latest state).
  const toothChart = {};
  const counts = { root_canal: 0, filling: 0, crown: 0, extracted: 0, implant: 0 };

  for (const rec of records) {
    for (const t of rec.teeth) {
      if (counts[t.condition] !== undefined) counts[t.condition] += 1;
      if (!toothChart[t.toothNumber]) {
        toothChart[t.toothNumber] = {
          condition: t.condition,
          surfaces: t.surfaces || {},
          treatment: t.treatment,
          lastVisit: rec.visitDate,
          recessionBuccal: t.recessionBuccal || "",
          pocketDepthBuccal: t.pocketDepthBuccal || "",
          mobilityBuccal: t.mobilityBuccal || "",
          recessionPalatal: t.recessionPalatal || "",
          pocketDepthPalatal: t.pocketDepthPalatal || "",
        };
      }
    }
  }

  const [reports, bills, appointments] = await Promise.all([
    Report.find({ patient: patientId }).sort("-createdAt"),
    Bill.find({ patient: patientId }).sort("-createdAt"),
    Appointment.find({ patient: patientId }).populate("doctor", "name").sort("-createdAt"),
  ]);

  const upcomingAppt = appointments
    .filter((a) => ["pending", "approved", "rescheduled"].includes(a.status) && a.preferredDate)
    .sort((a, b) => new Date(a.preferredDate) - new Date(b.preferredDate))[0];

  const latestNextApptFromRecord = records.find((r) => r.nextAppointmentDate)?.nextAppointmentDate || null;
  const assignedDoctor = records.find((r) => r.doctor)?.doctor || null;

  res.json({
    success: true,
    data: {
      patient: serializePatient(patient),
      assignedDoctor,
      appointmentDetails: upcomingAppt
        ? {
          date: upcomingAppt.preferredDate,
          doctor: upcomingAppt.doctor?.name || null,
          treatment: upcomingAppt.treatment,
          status: upcomingAppt.status,
        }
        : null,
      summary: {
        lastVisit: records[0]?.visitDate || null,
        nextAppointment: upcomingAppt?.preferredDate || latestNextApptFromRecord,
        totalVisits: records.length,
        totalRootCanals: counts.root_canal,
        totalFillings: counts.filling,
        totalCrowns: counts.crown,
        totalExtractions: counts.extracted,
        totalImplants: counts.implant,
      },
      toothChart,
      visits: records.map((r) => ({
        _id: r._id,
        visitDate: r.visitDate,
        chiefComplaint: r.chiefComplaint,
        diagnosis: r.diagnosis,
        treatmentPlan: r.treatmentPlan,
        medicinePrescribed: r.medicinePrescribed,
        treatmentStatus: r.treatmentStatus,
        teeth: r.teeth.map((t) => ({
          toothNumber: t.toothNumber,
          toothName: getToothName(t.toothNumber),
          condition: t.condition,
          surfaces: t.surfaces || {},
          diagnosis: t.diagnosis,
          treatment: t.treatment,
          treatmentStatus: t.treatmentStatus,
          notes: t.notes,
          recessionBuccal: t.recessionBuccal || "",
          pocketDepthBuccal: t.pocketDepthBuccal || "",
          mobilityBuccal: t.mobilityBuccal || "",
          recessionPalatal: t.recessionPalatal || "",
          pocketDepthPalatal: t.pocketDepthPalatal || "",
        })),
        doctor: r.doctor,
        clinicalNotes: r.clinicalNotes,
        prescriptions: r.prescriptions,
        xrays: r.xrays,
        photos: r.photos,
        nextAppointmentDate: r.nextAppointmentDate,
        createdAt: r.createdAt,
      })),
      files: {
        xrays: records.flatMap((r) =>
          r.xrays.map((f) => ({ _id: f._id, recordId: r._id, fileName: f.fileName, visitDate: r.visitDate }))
        ),
        prescriptions: records.flatMap((r) =>
          r.prescriptions.map((f) => ({ _id: f._id, recordId: r._id, fileName: f.fileName, visitDate: r.visitDate }))
        ),
        photos: records.flatMap((r) =>
          r.photos.map((f) => ({ _id: f._id, recordId: r._id, fileName: f.fileName, visitDate: r.visitDate }))
        ),
        reports,
        bills,
      },
    },
  });
});

// GET /api/admin/dental-records/:patientId/tooth/:toothNumber
const getToothHistory = asyncHandler(async (req, res) => {
  const { patientId, toothNumber } = req.params;
  const num = Number(toothNumber);
  if (!isValidTooth(num)) throw new ApiError(400, "Invalid tooth number");

  const records = await DentalRecord.find({ patient: patientId, "teeth.toothNumber": num })
    .populate("doctor", "name")
    .sort("-visitDate");

  const history = records.map((r) => {
    const entry = r.teeth.find((t) => t.toothNumber === num);
    return {
      recordId: r._id,
      date: r.visitDate,
      diagnosis: entry?.diagnosis || r.diagnosis,
      treatment: entry?.treatment || "",
      condition: entry?.condition || "",
      treatmentStatus: entry?.treatmentStatus || "",
      notes: entry?.notes || "",
      doctor: r.doctor ? r.doctor.name : null,
      prescriptionAvailable: r.prescriptions.length > 0,
      xrayAvailable: r.xrays.length > 0,
      recessionBuccal: entry?.recessionBuccal || "",
      pocketDepthBuccal: entry?.pocketDepthBuccal || "",
      mobilityBuccal: entry?.mobilityBuccal || "",
      recessionPalatal: entry?.recessionPalatal || "",
      pocketDepthPalatal: entry?.pocketDepthPalatal || "",
    };
  });

  res.json({ success: true, data: { toothNumber: num, toothName: getToothName(num), history } });
});

function buildFileRefs(files, subfolder) {
  return (files || []).map((f) => ({
    filePath: `${subfolder}/${f.filename}`,
    fileName: f.originalname,
    mimeType: f.mimetype,
  }));
}

// POST /api/admin/dental-records/:patientId/visit  (multipart: fields + optional files)
// Always creates a NEW visit record - never edits or removes a previous one.
const addVisit = asyncHandler(async (req, res) => {
  const { patientId } = req.params;
  const patient = await Patient.findById(patientId);
  if (!patient) throw new ApiError(404, "Patient not found");

  let teeth = [];
  try {
    teeth = req.body.teeth ? JSON.parse(req.body.teeth) : [];
  } catch {
    throw new ApiError(400, "Invalid teeth payload");
  }
  if (!Array.isArray(teeth) || teeth.length === 0) {
    throw new ApiError(400, "At least one tooth entry is required");
  }
  for (const t of teeth) {
    if (!isValidTooth(t.toothNumber)) throw new ApiError(400, `Invalid tooth number: ${t.toothNumber}`);
    if (t.condition && !TOOTH_CONDITIONS.includes(t.condition)) {
      throw new ApiError(400, `Invalid tooth condition: ${t.condition}`);
    }
    if (t.treatmentStatus && !VISIT_STATUSES.includes(t.treatmentStatus)) {
      throw new ApiError(400, `Invalid tooth treatment status: ${t.treatmentStatus}`);
    }
  }

  const {
    visitDate,
    chiefComplaint,
    diagnosis,
    treatmentPlan,
    clinicalNotes,
    medicinePrescribed,
    nextAppointmentDate,
    treatmentStatus,
    doctor,
  } = req.body;

  if (treatmentStatus && !VISIT_STATUSES.includes(treatmentStatus)) {
    throw new ApiError(400, `Invalid treatment status: ${treatmentStatus}`);
  }

  const record = await DentalRecord.create({
    patient: patientId,
    visitDate: visitDate || Date.now(),
    chiefComplaint,
    diagnosis,
    treatmentPlan,
    clinicalNotes,
    medicinePrescribed,
    treatmentStatus: treatmentStatus || undefined,
    teeth,
    doctor: doctor || undefined,
    nextAppointmentDate: nextAppointmentDate || undefined,
    prescriptions: buildFileRefs(req.files?.prescription, "prescriptions"),
    xrays: buildFileRefs(req.files?.xray, "xrays"),
    photos: buildFileRefs(req.files?.clinicalImages, "clinical-photos"),
    createdBy: req.admin?._id,
  });

  await record.populate("doctor", "name");
  res.status(201).json({ success: true, data: record });
});

// POST /api/admin/dental-records/:recordId/xray  (multipart, field "file") - attach to an existing visit
const uploadXrayToRecord = asyncHandler(async (req, res) => {
  const record = await DentalRecord.findById(req.params.recordId);
  if (!record) throw new ApiError(404, "Dental record not found");
  if (!req.file) throw new ApiError(400, "No file uploaded");

  record.xrays.push({
    filePath: `xrays/${req.file.filename}`,
    fileName: req.file.originalname,
    mimeType: req.file.mimetype,
  });
  await record.save();
  res.status(201).json({ success: true, data: record });
});

// POST /api/admin/dental-records/:recordId/prescription  (multipart, field "file")
const uploadPrescriptionToRecord = asyncHandler(async (req, res) => {
  const record = await DentalRecord.findById(req.params.recordId);
  if (!record) throw new ApiError(404, "Dental record not found");
  if (!req.file) throw new ApiError(400, "No file uploaded");

  record.prescriptions.push({
    filePath: `prescriptions/${req.file.filename}`,
    fileName: req.file.originalname,
    mimeType: req.file.mimetype,
  });
  await record.save();
  res.status(201).json({ success: true, data: record });
});

// POST /api/admin/dental-records/:recordId/photo  (multipart, field "file") - clinical image
const uploadPhotoToRecord = asyncHandler(async (req, res) => {
  const record = await DentalRecord.findById(req.params.recordId);
  if (!record) throw new ApiError(404, "Dental record not found");
  if (!req.file) throw new ApiError(400, "No file uploaded");

  record.photos.push({
    filePath: `clinical-photos/${req.file.filename}`,
    fileName: req.file.originalname,
    mimeType: req.file.mimetype,
  });
  await record.save();
  res.status(201).json({ success: true, data: record });
});

// GET /api/admin/dental-records/file/:recordId/:kind/:fileId/download
const downloadRecordFile = asyncHandler(async (req, res) => {
  const { recordId, kind, fileId } = req.params;
  const listKey = { xray: "xrays", prescription: "prescriptions", photo: "photos" }[kind];
  if (!listKey) throw new ApiError(400, "Invalid file kind");

  const record = await DentalRecord.findById(recordId);
  if (!record) throw new ApiError(404, "Dental record not found");

  const file = record[listKey].id(fileId);
  if (!file) throw new ApiError(404, "File not found");

  const fullPath = path.join(__dirname, "..", "uploads", file.filePath);
  if (!fs.existsSync(fullPath)) throw new ApiError(404, "File missing on server");

  if (req.query.inline === "true") {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.sendFile(fullPath);
  } else {
    res.download(fullPath, file.fileName);
  }
});

// POST /api/admin/dental-records/:patientId/appointment
const bookQuickAppointment = asyncHandler(async (req, res) => {
  const { patientId } = req.params;
  const patient = await Patient.findById(patientId);
  if (!patient) throw new ApiError(404, "Patient not found");

  const { doctor, preferredDate, treatment, message } = req.body;
  if (!preferredDate) throw new ApiError(400, "preferredDate is required");

  const appointment = await Appointment.create({
    patient: patient._id,
    name: patient.name,
    phone: patient.phone,
    email: patient.email || "",
    treatment: treatment || "",
    doctor: doctor || undefined,
    preferredDate,
    message: message || "",
    status: "approved",
    source: "admin",
    shareToken: uuidv4(),
  });

  res.status(201).json({ success: true, data: appointment });
});

// GET /api/admin/dental-records/:patientId/pdf
const downloadDentalRecordPDF = asyncHandler(async (req, res) => {
  const { patientId } = req.params;
  const patient = await Patient.findById(patientId);
  if (!patient) throw new ApiError(404, "Patient not found");

  const records = await DentalRecord.find({ patient: patientId }).populate("doctor", "name").sort("-visitDate");
  if (records.length === 0) throw new ApiError(400, "No dental history to export yet");

  const counts = { root_canal: 0, filling: 0, crown: 0, extracted: 0, implant: 0 };
  for (const rec of records) {
    for (const t of rec.teeth) {
      if (counts[t.condition] !== undefined) counts[t.condition] += 1;
    }
  }

  const summary = {
    totalVisits: records.length,
    totalRootCanals: counts.root_canal,
    totalFillings: counts.filling,
    totalCrowns: counts.crown,
    totalExtractions: counts.extracted,
    totalImplants: counts.implant,
  };

  const relativePath = await generateDentalRecordPDF(patient, records, summary);
  const fullPath = path.join(__dirname, "..", "uploads", relativePath);

  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.download(fullPath, `Dental-Record-${patient.name.replace(/\s+/g, "_")}.pdf`);
});

// GET /api/admin/dental-records
const getAllDentalRecords = asyncHandler(async (req, res) => {
  const { page = 1, limit = 5, search = "", doctorId, status, startDate, endDate } = req.query;
  const pageNum = parseInt(page, 10) || 1;
  const limitNum = parseInt(limit, 10) || 5;
  const skipNum = (pageNum - 1) * limitNum;

  let query = {};

  if (search.trim()) {
    const rawSearch = search.trim();
    let matchedPatientIds = [];
    if (/^DEN-/i.test(rawSearch)) {
      const candidates = await Patient.find({}).sort("-createdAt");
      const matched = candidates.filter((p) => matchesPatientCode(p._id, rawSearch));
      matchedPatientIds = matched.map((p) => p._id);
    } else {
      const matched = await Patient.find({
        $or: [
          { name: { $regex: rawSearch, $options: "i" } },
          { phone: { $regex: rawSearch, $options: "i" } },
        ],
      });
      matchedPatientIds = matched.map((p) => p._id);
    }
    query.patient = { $in: matchedPatientIds };
  }

  if (doctorId) {
    query.doctor = doctorId;
  }

  if (status) {
    if (status === "ongoing" || status === "in_progress") {
      query.treatmentStatus = { $in: ["ongoing", "in_progress"] };
    } else {
      query.treatmentStatus = status;
    }
  }

  if (startDate || endDate) {
    query.visitDate = {};
    if (startDate) query.visitDate.$gte = new Date(startDate);
    if (endDate) {
      const ed = new Date(endDate);
      ed.setHours(23, 59, 59, 999);
      query.visitDate.$lte = ed;
    }
  }

  const total = await DentalRecord.countDocuments(query);
  const records = await DentalRecord.find(query)
    .populate("patient")
    .populate("doctor", "name")
    .sort("-visitDate")
    .skip(skipNum)
    .limit(limitNum);

  const data = records.map((r) => {
    return {
      _id: r._id,
      patientId: r.patient?._id,
      patientName: r.patient?.name || "Unknown Patient",
      patientCode: r.patient ? getPatientCode(r.patient._id) : "—",
      patientPhone: r.patient?.phone || "—",
      visitDate: r.visitDate,
      chiefComplaint: r.chiefComplaint,
      diagnosis: r.diagnosis,
      doctorName: r.doctor?.name || "—",
      treatmentStatus: r.treatmentStatus,
    };
  });

  res.json({
    success: true,
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum),
    data,
  });
});

// DELETE /api/admin/dental-records/:recordId
const deleteDentalRecord = asyncHandler(async (req, res) => {
  const { recordId } = req.params;
  const record = await DentalRecord.findById(recordId);
  if (!record) throw new ApiError(404, "Dental record not found");

  // Helper to safely delete file from filesystem
  const deleteFile = (filePath) => {
    if (!filePath) return;
    const fullPath = path.join(__dirname, "..", "uploads", filePath);
    try {
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    } catch (err) {
      console.error(`Failed to delete file: ${fullPath}`, err);
    }
  };

  // Delete all attachments
  (record.xrays || []).forEach((f) => deleteFile(f.filePath));
  (record.prescriptions || []).forEach((f) => deleteFile(f.filePath));
  (record.photos || []).forEach((f) => deleteFile(f.filePath));

  // Delete the record document
  await DentalRecord.findByIdAndDelete(recordId);

  res.json({ success: true, message: "Dental record deleted successfully" });
});

module.exports = {
  searchPatients,
  getAllDentalRecords,
  getPatientOverview,
  getToothHistory,
  addVisit,
  uploadXrayToRecord,
  uploadPrescriptionToRecord,
  uploadPhotoToRecord,
  downloadRecordFile,
  bookQuickAppointment,
  downloadDentalRecordPDF,
  deleteDentalRecord,
};
