const Gallery = require("../models/Gallery");
const crudFactory = require("../utils/crudFactory");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const fs = require("fs");
const path = require("path");

const base = crudFactory(Gallery, { searchFields: ["title", "category"] });

// Overrides createOne to attach the uploaded file path
const createOne = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, "Image file is required");
  const doc = await Gallery.create({
    ...req.body,
    image: `gallery/${req.file.filename}`,
  });
  res.status(201).json({ success: true, data: doc });
});

const deleteOne = asyncHandler(async (req, res) => {
  const doc = await Gallery.findByIdAndDelete(req.params.id);
  if (!doc) throw new ApiError(404, "Gallery item not found");
  if (doc.image) {
    const filePath = path.join(__dirname, "..", "uploads", doc.image);
    fs.unlink(filePath, () => {});
  }
  res.json({ success: true, data: {} });
});

module.exports = { ...base, createOne, deleteOne };
