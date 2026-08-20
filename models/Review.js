const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    patientName: { type: String, required: true, trim: true },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    text: { type: String, required: true, trim: true },
    photo: { type: String, default: "" },
    isApproved: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    source: { type: String, enum: ["website", "admin"], default: "admin" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Review", reviewSchema);
