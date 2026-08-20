const Setting = require("../models/Setting");
const asyncHandler = require("../utils/asyncHandler");

// GET /api/settings (PUBLIC - used by the public site) and /api/admin/settings
const getSettings = asyncHandler(async (req, res) => {
  let settings = await Setting.findOne({ key: "site_settings" });
  if (!settings) {
    settings = await Setting.create({ key: "site_settings" });
  }
  res.json({ success: true, data: settings });
});

// PUT /api/admin/settings
const updateSettings = asyncHandler(async (req, res) => {
  const settings = await Setting.findOneAndUpdate({ key: "site_settings" }, req.body, {
    new: true,
    upsert: true,
    runValidators: true,
  });
  res.json({ success: true, data: settings });
});

module.exports = { getSettings, updateSettings };
