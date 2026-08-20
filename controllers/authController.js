const Admin = require("../models/Admin");
const generateToken = require("../utils/generateToken");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

// POST /api/admin/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new ApiError(400, "Email and password are required");

  const admin = await Admin.findOne({ email: email.toLowerCase() }).select("+password");
  if (!admin) throw new ApiError(401, "Invalid email or password");

  const match = await admin.comparePassword(password);
  if (!match) throw new ApiError(401, "Invalid email or password");

  admin.lastLoginAt = new Date();
  await admin.save();

  const token = generateToken(admin._id);
  res.json({
    success: true,
    data: {
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        avatar: admin.avatar,
      },
    },
  });
});

// GET /api/admin/auth/me
const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.admin });
});

// POST /api/admin/auth/change-password
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    throw new ApiError(400, "Current and new password are required");
  }
  const admin = await Admin.findById(req.admin._id).select("+password");
  const match = await admin.comparePassword(currentPassword);
  if (!match) throw new ApiError(401, "Current password is incorrect");
  admin.password = newPassword;
  await admin.save();
  res.json({ success: true, message: "Password updated successfully" });
});

module.exports = { login, me, changePassword };
