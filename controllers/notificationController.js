const Notification = require("../models/Notification");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

// GET /api/admin/notifications
const getNotifications = asyncHandler(async (req, res) => {
  const { limit = 50 } = req.query;
  const limitNum = parseInt(limit, 10) || 50;

  const notifications = await Notification.find()
    .sort("-createdAt")
    .limit(limitNum);

  const unreadCount = await Notification.countDocuments({ isRead: false });

  res.json({
    success: true,
    data: {
      notifications,
      unreadCount,
    },
  });
});

// PATCH /api/admin/notifications/:id/read
const markRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findByIdAndUpdate(
    req.params.id,
    { isRead: true },
    { new: true }
  );
  if (!notification) throw new ApiError(404, "Notification not found");
  res.json({ success: true, data: notification });
});

// PATCH /api/admin/notifications/read-all
const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ isRead: false }, { isRead: true });
  res.json({ success: true, message: "All notifications marked as read" });
});

// DELETE /api/admin/notifications/:id
const deleteNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.findByIdAndDelete(req.params.id);
  if (!notification) throw new ApiError(404, "Notification not found");
  res.json({ success: true, message: "Notification deleted" });
});

module.exports = {
  getNotifications,
  markRead,
  markAllRead,
  deleteNotification,
};
