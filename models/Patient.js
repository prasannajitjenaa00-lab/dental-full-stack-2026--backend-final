const mongoose = require("mongoose");

const noteSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const patientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true },
    age: { type: Number },
    gender: { type: String, enum: ["male", "female", "other", ""], default: "" },
    address: { type: String, trim: true },
    bloodGroup: { type: String, trim: true },
    medicalHistory: { type: String, trim: true },
    notes: [noteSchema],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

patientSchema.index({ name: "text", phone: "text", email: "text" });

// Virtual populate for convenience
patientSchema.virtual("appointments", {
  ref: "Appointment",
  localField: "_id",
  foreignField: "patient",
});

patientSchema.set("toJSON", { virtuals: true });
patientSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("Patient", patientSchema);
