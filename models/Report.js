const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const reportSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    type: {
      type: String,
      enum: ["report", "prescription", "xray", "bill"],
      required: true,
      index: true,
    },
    title: { type: String, trim: true, default: "" },
    filePath: { type: String, required: true }, // relative path under /uploads
    fileName: { type: String, required: true }, // original filename
    mimeType: { type: String, default: "" },
    shareToken: { type: String, default: uuidv4, unique: true, index: true },
    notes: { type: String, trim: true, default: "" },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Report", reportSchema);
