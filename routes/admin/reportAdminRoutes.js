const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const ctrl = require("../../controllers/reportController");

// Single flexible uploader; the actual sub-folder is decided by the
// "type" field in the request body (report / prescription / xray)
const ROOT = path.join(__dirname, "..", "..", "uploads");
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const type = req.body.type || "reports";
    const folderMap = { report: "reports", prescription: "prescriptions", xray: "xrays" };
    const folder = folderMap[type] || "reports";
    const dir = path.join(ROOT, folder);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const unique = crypto.randomBytes(8).toString("hex");
    cb(null, `${Date.now()}-${unique}${path.extname(file.originalname)}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
    cb(null, allowed.includes(file.mimetype));
  },
});

router.get("/", ctrl.getReports);
router.post("/", upload.single("file"), ctrl.uploadReport);
router.get("/:id/download", ctrl.downloadReport);
router.get("/:id/whatsapp-link", ctrl.getWhatsappLink);
router.delete("/:id", ctrl.deleteReport);

module.exports = router;
