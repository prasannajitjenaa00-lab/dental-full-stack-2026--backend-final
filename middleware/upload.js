const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const UPLOAD_ROOT = path.join(__dirname, "..", "uploads");

const ALLOWED_MIME = {
  reports: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  prescriptions: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  xrays: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  bills: ["application/pdf"],
  gallery: ["image/jpeg", "image/png", "image/webp"],
  "clinical-photos": ["image/jpeg", "image/png", "image/webp"],
};

function makeStorage(subfolder) {
  const dir = path.join(UPLOAD_ROOT, subfolder);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, dir),
    filename: (req, file, cb) => {
      const unique = crypto.randomBytes(8).toString("hex");
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${unique}${ext}`);
    },
  });
}

function makeUploader(subfolder, maxSizeMB = 10) {
  return multer({
    storage: makeStorage(subfolder),
    limits: { fileSize: maxSizeMB * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const allowed = ALLOWED_MIME[subfolder] || [];
      if (allowed.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error(`Invalid file type for ${subfolder}. Allowed: ${allowed.join(", ")}`));
      }
    },
  });
}

// Combined uploader for the "Add New Visit" form: prescription (1), x-rays (up to 3),
// and clinical images (up to 5) can all be attached in a single multipart request.
const DENTAL_VISIT_FIELD_TO_SUBFOLDER = {
  prescription: "prescriptions",
  xray: "xrays",
  clinicalImages: "clinical-photos",
};
const DENTAL_VISIT_ALLOWED_MIME = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

const dentalVisitStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const subfolder = DENTAL_VISIT_FIELD_TO_SUBFOLDER[file.fieldname] || "misc";
    const dir = path.join(UPLOAD_ROOT, subfolder);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const unique = crypto.randomBytes(8).toString("hex");
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${unique}${ext}`);
  },
});

const uploadDentalVisitFiles = multer({
  storage: dentalVisitStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (DENTAL_VISIT_ALLOWED_MIME.includes(file.mimetype)) cb(null, true);
    else cb(new Error(`Invalid file type for ${file.fieldname}`));
  },
}).fields([
  { name: "prescription", maxCount: 1 },
  { name: "xray", maxCount: 3 },
  { name: "clinicalImages", maxCount: 5 },
]);

module.exports = {
  UPLOAD_ROOT,
  uploadReport: makeUploader("reports"),
  uploadPrescription: makeUploader("prescriptions"),
  uploadXray: makeUploader("xrays"),
  uploadBillFile: makeUploader("bills"),
  uploadGalleryImage: makeUploader("gallery", 5),
  uploadClinicalPhoto: makeUploader("clinical-photos", 10),
  uploadDentalVisitFiles,
};
