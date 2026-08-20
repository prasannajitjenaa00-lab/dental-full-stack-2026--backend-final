const express = require("express");
const router = express.Router();
const Doctor = require("../models/Doctor");
const Service = require("../models/Service");
const Review = require("../models/Review");
const Gallery = require("../models/Gallery");
const asyncHandler = require("../utils/asyncHandler");
const { getSettings } = require("../controllers/settingController");

// GET /api/doctors -> active doctors only, for the public Doctors/Team section
router.get(
  "/doctors",
  asyncHandler(async (req, res) => {
    const doctors = await Doctor.find({ isActive: true }).sort("displayOrder name");
    res.json({ success: true, data: doctors });
  })
);

// GET /api/services -> active services only, for the public Treatments section
router.get(
  "/services",
  asyncHandler(async (req, res) => {
    const services = await Service.find({ isActive: true }).sort("displayOrder title");
    res.json({ success: true, data: services });
  })
);

// GET /api/reviews -> approved testimonials only
router.get(
  "/reviews",
  asyncHandler(async (req, res) => {
    const reviews = await Review.find({ isApproved: true }).sort("-createdAt");
    res.json({ success: true, data: reviews });
  })
);

// GET /api/gallery -> active gallery images only
router.get(
  "/gallery",
  asyncHandler(async (req, res) => {
    const items = await Gallery.find({ isActive: true }).sort("displayOrder -createdAt");
    res.json({ success: true, data: items });
  })
);

// GET /api/settings -> public clinic info (address, phone, socials, etc.)
router.get("/settings", getSettings);

module.exports = router;
