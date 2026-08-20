const fs = require("fs");
const path = require("path");
const Report = require("../models/Report");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { buildWhatsappLink, buildShareUrl } = require("../utils/whatsapp");

const TYPE_FOLDER = { report: "reports", prescription: "prescriptions", xray: "xrays" };

// POST /api/admin/reports  (multipart/form-data, field name: file)
const uploadReport = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, "File is required");
  const { patient, type, title, notes } = req.body;
  if (!patient || !type) throw new ApiError(400, "patient and type are required");

  const folder = TYPE_FOLDER[type];
  if (!folder) throw new ApiError(400, "Invalid report type");

  const doc = await Report.create({
    patient,
    type,
    title,
    notes,
    filePath: `${folder}/${req.file.filename}`,
    fileName: req.file.originalname,
    mimeType: req.file.mimetype,
    uploadedBy: req.admin?._id,
  });

  res.status(201).json({ success: true, data: doc });
});

const getReports = asyncHandler(async (req, res) => {
  const { patient, type, page = 1, limit = 20 } = req.query;
  const query = {};
  if (patient) query.patient = patient;
  if (type) query.type = type;

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

  const [items, total] = await Promise.all([
    Report.find(query)
      .populate("patient", "name phone")
      .sort("-createdAt")
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Report.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
});

// GET /api/admin/reports/:id/download  -> streams the file
const downloadReport = asyncHandler(async (req, res) => {
  const report = await Report.findById(req.params.id);
  if (!report) throw new ApiError(404, "Report not found");
  const fullPath = path.join(__dirname, "..", "uploads", report.filePath);
  if (!fs.existsSync(fullPath)) throw new ApiError(404, "File missing on server");
  res.download(fullPath, report.fileName);
});

const deleteReport = asyncHandler(async (req, res) => {
  const report = await Report.findByIdAndDelete(req.params.id);
  if (!report) throw new ApiError(404, "Report not found");
  const fullPath = path.join(__dirname, "..", "uploads", report.filePath);
  fs.unlink(fullPath, () => {});
  res.json({ success: true, data: {} });
});

// GET /api/admin/reports/:id/whatsapp-link  -> patient-facing secure link + wa.me link
const getWhatsappLink = asyncHandler(async (req, res) => {
  const report = await Report.findById(req.params.id).populate("patient", "name phone");
  if (!report) throw new ApiError(404, "Report not found");

  const shareUrl = buildShareUrl(
    process.env.SERVER_PUBLIC_URL || "http://localhost:5000",
    report.shareToken,
    "report"
  );
  const message = `Hello ${report.patient?.name || ""}, your ${report.type} from ${
    process.env.CLINIC_NAME || "our clinic"
  } is ready. Download it here: ${shareUrl}`;

  const link = buildWhatsappLink(report.patient?.phone, message);
  res.json({ success: true, data: { link, message, shareUrl } });
});

// GET /api/share/report/:token  (PUBLIC - what the shared link resolves to)
const getSharedReport = asyncHandler(async (req, res) => {
  const report = await Report.findOne({ shareToken: req.params.token });
  if (!report) throw new ApiError(404, "Link is invalid or has expired");
  const fullPath = path.join(__dirname, "..", "uploads", report.filePath);
  if (!fs.existsSync(fullPath)) throw new ApiError(404, "File missing on server");
  res.download(fullPath, report.fileName);
});

module.exports = {
  uploadReport,
  getReports,
  downloadReport,
  deleteReport,
  getWhatsappLink,
  getSharedReport,
};
