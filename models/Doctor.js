const mongoose = require("mongoose");

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    designation: { type: String, trim: true, default: "" },
    specialization: { type: String, trim: true, default: "" },
    qualification: { type: String, trim: true, default: "" },
    experienceYears: { type: Number, default: 0 },
    bio: { type: String, trim: true, default: "" },
    photo: { type: String, default: "" },
    phone: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Doctor", doctorSchema);
