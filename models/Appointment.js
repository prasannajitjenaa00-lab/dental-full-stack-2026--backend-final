const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    // Snapshot of contact details at time of booking (in case patient record changes later)
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, default: "" },
    gender: { type: String, enum: ["male", "female", "other", ""], default: "" },
    age: { type: Number },
    treatment: { type: String, trim: true, default: "" },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor" },
    preferredDate: { type: String, default: "" },
    message: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "rescheduled", "completed", "cancelled"],
      default: "pending",
      index: true,
    },
    rescheduledTo: { type: String, default: "" },
    source: { type: String, enum: ["website", "admin", "phone"], default: "website" },
    shareToken: { type: String, index: true }, // UUID used for the WhatsApp confirmation link
    adminNotes: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Appointment", appointmentSchema);
