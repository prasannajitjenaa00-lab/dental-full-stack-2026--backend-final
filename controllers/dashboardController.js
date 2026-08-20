const Patient = require("../models/Patient");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const Service = require("../models/Service");
const Review = require("../models/Review");
const ContactMessage = require("../models/ContactMessage");
const Bill = require("../models/Bill");
const asyncHandler = require("../utils/asyncHandler");

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// GET /api/admin/dashboard
const getDashboardStats = asyncHandler(async (req, res) => {
  const todayStart = startOfToday();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [
    totalPatients,
    todaysAppointments,
    pendingAppointments,
    completedAppointments,
    totalDoctors,
    totalServices,
    totalReviews,
    unreadMessages,
    revenueAgg,
    recentAppointments,
    recentPatients,
    recentMessages,
    revenueByMonth,
  ] = await Promise.all([
    Patient.countDocuments(),
    Appointment.countDocuments({
      $or: [{ createdAt: { $gte: todayStart } }, { preferredDate: todayStr }],
    }),
    Appointment.countDocuments({ status: "pending" }),
    Appointment.countDocuments({ status: "completed" }),
    Doctor.countDocuments({ isActive: true }),
    Service.countDocuments({ isActive: true }),
    Review.countDocuments(),
    ContactMessage.countDocuments({ isRead: false }),
    Bill.aggregate([{ $group: { _id: null, total: { $sum: "$amountPaid" } } }]),
    Appointment.find().populate("patient", "name phone").sort("-createdAt").limit(6),
    Patient.find().sort("-createdAt").limit(6),
    ContactMessage.find().sort("-createdAt").limit(5),
    Bill.aggregate([
      {
        $group: {
          _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
          revenue: { $sum: "$amountPaid" },
        },
      },
      { $sort: { "_id.year": -1, "_id.month": -1 } },
      { $limit: 6 },
    ]),
  ]);

  const totalRevenue = revenueAgg[0]?.total || 0;

  res.json({
    success: true,
    data: {
      stats: {
        totalPatients,
        todaysAppointments,
        pendingAppointments,
        completedAppointments,
        totalDoctors,
        totalServices,
        totalReviews,
        unreadMessages,
        totalRevenue,
      },
      recentAppointments,
      recentPatients,
      recentMessages,
      revenueByMonth: revenueByMonth.reverse().map((r) => ({
        label: `${r._id.month}/${r._id.year}`,
        revenue: r.revenue,
      })),
    },
  });
});

module.exports = { getDashboardStats };
