const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const ctrl = require("../../controllers/doctorController");

// Doctor photo upload (stored under uploads/doctors)
const dir = path.join(__dirname, "..", "..", "uploads", "doctors");
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, dir),
  filename: (req, file, cb) => {
    const unique = crypto.randomBytes(8).toString("hex");
    cb(null, `${Date.now()}-${unique}${path.extname(file.originalname)}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

router.get("/", ctrl.getAll);
router.get("/:id", ctrl.getOne);
router.post("/", upload.single("photo"), (req, res, next) => {
  if (req.file) req.body.photo = `doctors/${req.file.filename}`;
  next();
}, ctrl.createOne);
router.put("/:id", upload.single("photo"), (req, res, next) => {
  if (req.file) req.body.photo = `doctors/${req.file.filename}`;
  next();
}, ctrl.updateOne);
router.delete("/:id", ctrl.deleteOne);

module.exports = router;
