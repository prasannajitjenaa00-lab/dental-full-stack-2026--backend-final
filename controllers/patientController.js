const fs = require("fs");
const path = require("path");
const Patient = require("../models/Patient");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const Report = require("../models/Report");
const Bill = require("../models/Bill");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { generatePrescriptionPDF } = require("../utils/pdfPrescription");

const getPatients = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search = "" } = req.query;
  const query = {};
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: "i" } },
      { phone: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
    ];
  }

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

  const [items, total] = await Promise.all([
    Patient.find(query)
      .sort("-createdAt")
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Patient.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
});

// GET /api/admin/patients/:id -> full profile with history
const getPatientProfile = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  if (!patient) throw new ApiError(404, "Patient not found");

  const [appointments, reports, bills] = await Promise.all([
    Appointment.find({ patient: patient._id }).sort("-createdAt"),
    Report.find({ patient: patient._id }).sort("-createdAt"),
    Bill.find({ patient: patient._id }).sort("-createdAt"),
  ]);

  res.json({ success: true, data: { patient, appointments, reports, bills } });
});

const createPatient = asyncHandler(async (req, res) => {
  const patient = await Patient.create(req.body);
  res.status(201).json({ success: true, data: patient });
});

const updatePatient = asyncHandler(async (req, res) => {
  const patient = await Patient.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!patient) throw new ApiError(404, "Patient not found");
  res.json({ success: true, data: patient });
});

const deletePatient = asyncHandler(async (req, res) => {
  const patient = await Patient.findByIdAndDelete(req.params.id);
  if (!patient) throw new ApiError(404, "Patient not found");
  res.json({ success: true, data: {} });
});

// POST /api/admin/patients/:id/notes  { text }
const addNote = asyncHandler(async (req, res) => {
  const { text } = req.body;
  if (!text) throw new ApiError(400, "Note text is required");
  const patient = await Patient.findById(req.params.id);
  if (!patient) throw new ApiError(404, "Patient not found");
  patient.notes.push({ text });
  await patient.save();
  res.status(201).json({ success: true, data: patient });
});

// GET /api/admin/patients/:id/prescription-download
const downloadPatientPrescription = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  if (!patient) throw new ApiError(404, "Patient not found");

  const { doctorId, treatment, date } = req.query;

  let doctorDoc = null;
  if (doctorId) {
    doctorDoc = await Doctor.findById(doctorId);
  }

  // Format date nicely if it's in YYYY-MM-DD format
  let formattedDate = date;
  if (date && date.includes("-")) {
    const parts = date.split("-");
    if (parts.length === 3) {
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      if (!isNaN(d.getTime())) {
        formattedDate = d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      }
    }
  }

  const mockAppointment = {
    _id: `walkin-${patient._id}-${Date.now()}`,
    name: patient.name,
    patient: {
      address: patient.address || "",
      email: patient.email || "",
      age: patient.age || "",
      gender: patient.gender || "",
    },
    preferredDate: formattedDate || new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
    treatment: treatment || "Dental Checkup",
  };

  const relativePdfPath = await generatePrescriptionPDF(mockAppointment, doctorDoc);
  const fullPath = path.join(__dirname, "..", "uploads", relativePdfPath);

  if (req.query.inline === "true") {
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="Prescription-${patient.name.replace(/\s+/g, "_")}.pdf"`);
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.sendFile(fullPath);
  } else {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.download(fullPath, `Prescription-${patient.name.replace(/\s+/g, "_")}.pdf`);
  }
});

module.exports = {
  getPatients,
  getPatientProfile,
  createPatient,
  updatePatient,
  deletePatient,
  addNote,
  downloadPatientPrescription,
};
