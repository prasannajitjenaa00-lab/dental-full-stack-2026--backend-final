const fs = require("fs");
const path = require("path");
const { v4: uuidv4 } = require("uuid");
const Appointment = require("../models/Appointment");
const Patient = require("../models/Patient");
const Doctor = require("../models/Doctor");
const Notification = require("../models/Notification");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { buildWhatsappLink, buildShareUrl } = require("../utils/whatsapp");
const { generatePrescriptionPDF } = require("../utils/pdfPrescription");

// POST /api/appointments  (PUBLIC - called from the website booking form)
const bookAppointment = asyncHandler(async (req, res) => {
  const { name, phone, email, treatment, preferredDate, message, gender, age } = req.body;
  if (!name || !phone) throw new ApiError(400, "Name and phone are required");
  if (!gender) throw new ApiError(400, "Gender is required");
  if (!age) throw new ApiError(400, "Age is required");

  // Validate slot capacity (maximum 7 approved/completed bookings per slot)
  if (preferredDate && preferredDate.includes(" at ")) {
    const parts = preferredDate.split(" at ");
    const datePart = parts[0].trim();
    const slotPart = parts[1].trim();

    const count = await Appointment.countDocuments({
      $or: [
        {
          preferredDate,
          status: { $in: ["approved", "completed"] }
        },
        {
          rescheduledTo: { $regex: `^${datePart}` },
          preferredDate: { $regex: `${slotPart}$` },
          status: "rescheduled"
        }
      ]
    });

    if (count >= 7) {
      throw new ApiError(400, `The slot ${slotPart} on ${datePart} is fully booked. Please choose another time.`);
    }
  }

  // Find existing patient by phone, or create a new one automatically
  let patient = await Patient.findOne({ phone });
  if (!patient) {
    patient = await Patient.create({ name, phone, email, gender, age });
  } else {
    // Update existing patient age and gender if they were not set or updated
    patient.gender = gender;
    patient.age = age;
    if (email && !patient.email) patient.email = email;
    await patient.save();
  }

  const appointment = await Appointment.create({
    patient: patient._id,
    name,
    phone,
    email,
    gender,
    age,
    treatment,
    preferredDate,
    message,
    status: "pending",
    source: "website",
    shareToken: uuidv4(),
  });

  // Create an admin notification for the new booking
  await Notification.create({
    title: "New Appointment Booked",
    message: `${name} has requested an appointment for ${preferredDate || "preferred date"}.`,
    type: "appointment",
    link: "/admin/appointments",
  });

  res.status(201).json({
    success: true,
    message: "Appointment request received. Our team will confirm shortly.",
    data: appointment,
  });
});

// GET /api/admin/appointments
const getAppointments = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, status, search = "", date } = req.query;
  const query = {};
  if (status) query.status = status;
  if (date) query.preferredDate = date;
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
    Appointment.find(query)
      .populate("patient", "name phone email")
      .populate("doctor", "name")
      .sort("-createdAt")
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Appointment.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
});

const getAppointment = asyncHandler(async (req, res) => {
  const appt = await Appointment.findById(req.params.id)
    .populate("patient")
    .populate("doctor", "name");
  if (!appt) throw new ApiError(404, "Appointment not found");
  res.json({ success: true, data: appt });
});

// PATCH /api/admin/appointments/:id/status  { status, rescheduledTo?, adminNotes? }
const updateStatus = asyncHandler(async (req, res) => {
  const { status, rescheduledTo, adminNotes } = req.body;
  const allowed = ["pending", "approved", "rejected", "rescheduled", "completed", "cancelled"];
  if (!allowed.includes(status)) throw new ApiError(400, "Invalid status");

  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw new ApiError(404, "Appointment not found");

  appt.status = status;
  if (rescheduledTo) appt.rescheduledTo = rescheduledTo;
  if (adminNotes !== undefined) appt.adminNotes = adminNotes;
  await appt.save();

  res.json({ success: true, data: appt });
});

const updateAppointment = asyncHandler(async (req, res) => {
  const appt = await Appointment.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!appt) throw new ApiError(404, "Appointment not found");
  res.json({ success: true, data: appt });
});

const deleteAppointment = asyncHandler(async (req, res) => {
  const appt = await Appointment.findByIdAndDelete(req.params.id);
  if (!appt) throw new ApiError(404, "Appointment not found");
  res.json({ success: true, data: {} });
});

// GET /api/admin/appointments/:id/whatsapp-link
// Builds a free wa.me link with a prefilled confirmation message + secure share link
const getWhatsappLink = asyncHandler(async (req, res) => {
  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw new ApiError(404, "Appointment not found");

  const shareUrl = buildShareUrl(
    process.env.SERVER_PUBLIC_URL || "http://localhost:5000",
    appt.shareToken,
    "appointment"
  );
  const message = `Hello ${appt.name}, your appointment at ${
    process.env.CLINIC_NAME || "our clinic"
  } is ${appt.status.toUpperCase()}${
    appt.preferredDate ? ` for ${appt.preferredDate}` : ""
  }. View details: ${shareUrl}`;

  const link = buildWhatsappLink(appt.phone, message);
  res.json({ success: true, data: { link, message } });
});

// GET /api/admin/appointments/:id/download
const downloadAppointmentPDF = asyncHandler(async (req, res) => {
  const appt = await Appointment.findById(req.params.id)
    .populate("patient")
    .populate("doctor");
  if (!appt) throw new ApiError(404, "Appointment not found");

  // Attempt to resolve doctor Details
  let doctorDoc = appt.doctor;
  if (!doctorDoc && appt.message) {
    // Try to parse the doctor's name from message (e.g. "Doctor: Dr. Priya. Note: ...")
    const match = appt.message.match(/Doctor:\s*([^.]+)/i);
    if (match && match[1]) {
      const docName = match[1].trim();
      doctorDoc = await Doctor.findOne({ name: { $regex: docName, $options: "i" } });
    }
  }

  const relativePdfPath = await generatePrescriptionPDF(appt, doctorDoc);
  const fullPath = path.join(__dirname, "..", "uploads", relativePdfPath);

  if (req.query.inline === "true") {
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="Prescription-${appt.name.replace(/\s+/g, "_")}.pdf"`);
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.sendFile(fullPath);
  } else {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.download(fullPath, `Prescription-${appt.name.replace(/\s+/g, "_")}.pdf`);
  }
});

// GET /api/share/appointment/:token
const getSharedAppointmentPrescription = asyncHandler(async (req, res) => {
  const appt = await Appointment.findOne({ shareToken: req.params.token })
    .populate("patient")
    .populate("doctor");
  if (!appt) throw new ApiError(404, "Link is invalid or has expired");

  let doctorDoc = appt.doctor;
  if (!doctorDoc && appt.message) {
    const match = appt.message.match(/Doctor:\s*([^.]+)/i);
    if (match && match[1]) {
      const docName = match[1].trim();
      doctorDoc = await Doctor.findOne({ name: { $regex: docName, $options: "i" } });
    }
  }

  const relativePdfPath = await generatePrescriptionPDF(appt, doctorDoc);
  const fullPath = path.join(__dirname, "..", "uploads", relativePdfPath);

  if (!fs.existsSync(fullPath)) {
    throw new ApiError(404, "File missing on server");
  }

  if (req.query.inline === "true") {
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="Prescription-${appt.name.replace(/\s+/g, "_")}.pdf"`);
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.sendFile(fullPath);
  } else {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.download(fullPath, `Prescription-${appt.name.replace(/\s+/g, "_")}.pdf`);
  }
});

// GET /api/appointments/slots-status?date=YYYY-MM-DD
const getSlotsStatus = asyncHandler(async (req, res) => {
  const { date } = req.query;
  if (!date) {
    throw new ApiError(400, "Date parameter is required");
  }

  const appointments = await Appointment.find({
    $or: [
      {
        preferredDate: { $regex: `^${date}` },
        status: { $in: ["approved", "completed"] },
      },
      {
        rescheduledTo: { $regex: `^${date}` },
        status: "rescheduled",
      },
    ],
  });

  const timeSlots = [
    "09:30 AM", "10:30 AM", "11:30 AM", 
    "02:30 PM", "03:30 PM", "04:30 PM", 
    "06:30 PM", "07:30 PM", "08:30 PM"
  ];

  const slotCounts = {};
  timeSlots.forEach((slot) => {
    slotCounts[slot] = 0;
  });

  appointments.forEach((appt) => {
    const dateStr = appt.status === "rescheduled" ? appt.rescheduledTo : appt.preferredDate;
    if (dateStr) {
      const parts = dateStr.split(" at ");
      if (parts.length === 2) {
        const slot = parts[1].trim();
        if (slotCounts[slot] !== undefined) {
          slotCounts[slot]++;
        }
      } else {
        const prefParts = appt.preferredDate ? appt.preferredDate.split(" at ") : [];
        if (prefParts.length === 2) {
          const slot = prefParts[1].trim();
          if (slotCounts[slot] !== undefined) {
            slotCounts[slot]++;
          }
        }
      }
    }
  });

  res.json({
    success: true,
    data: slotCounts,
  });
});

module.exports = {
  bookAppointment,
  getAppointments,
  getAppointment,
  updateStatus,
  updateAppointment,
  deleteAppointment,
  getWhatsappLink,
  downloadAppointmentPDF,
  getSharedAppointmentPrescription,
  getSlotsStatus,
};
