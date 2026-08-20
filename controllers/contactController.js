const ContactMessage = require("../models/ContactMessage");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

// POST /api/contact  (PUBLIC)
const submitMessage = asyncHandler(async (req, res) => {
  const { name, email, phone, subject, message } = req.body;
  if (!name || !message) throw new ApiError(400, "Name and message are required");

  const doc = await ContactMessage.create({ name, email, phone, subject, message });
  res.status(201).json({ success: true, message: "Message sent successfully", data: doc });
});

// GET /api/admin/contact-messages
const getMessages = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, isRead } = req.query;
  const query = {};
  if (isRead !== undefined) query.isRead = isRead === "true";

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

  const [items, total] = await Promise.all([
    ContactMessage.find(query)
      .sort("-createdAt")
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    ContactMessage.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
});

const markRead = asyncHandler(async (req, res) => {
  const doc = await ContactMessage.findByIdAndUpdate(
    req.params.id,
    { isRead: true },
    { new: true }
  );
  if (!doc) throw new ApiError(404, "Message not found");
  res.json({ success: true, data: doc });
});

const markReplied = asyncHandler(async (req, res) => {
  const doc = await ContactMessage.findByIdAndUpdate(
    req.params.id,
    { isReplied: true },
    { new: true }
  );
  if (!doc) throw new ApiError(404, "Message not found");
  res.json({ success: true, data: doc });
});

const deleteMessage = asyncHandler(async (req, res) => {
  const doc = await ContactMessage.findByIdAndDelete(req.params.id);
  if (!doc) throw new ApiError(404, "Message not found");
  res.json({ success: true, data: {} });
});

module.exports = { submitMessage, getMessages, markRead, markReplied, deleteMessage };
