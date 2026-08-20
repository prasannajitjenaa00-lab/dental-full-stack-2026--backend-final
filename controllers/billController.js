const fs = require("fs");
const path = require("path");
const Bill = require("../models/Bill");
const Patient = require("../models/Patient");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { generateInvoicePDF } = require("../utils/pdfInvoice");
const { buildWhatsappLink, buildShareUrl } = require("../utils/whatsapp");

async function nextInvoiceNumber() {
  const year = new Date().getFullYear();
  const count = await Bill.countDocuments({
    invoiceNumber: { $regex: `^INV-${year}-` },
  });
  return `INV-${year}-${String(count + 1).padStart(4, "0")}`;
}

function computeTotals({ items, discountPercent = 0, taxPercent = 0 }) {
  const subtotal = items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
  const discountAmount = (subtotal * discountPercent) / 100;
  const taxable = subtotal - discountAmount;
  const taxAmount = (taxable * taxPercent) / 100;
  const total = taxable + taxAmount;
  return { subtotal, discountAmount, taxAmount, total };
}

// POST /api/admin/bills
const createBill = asyncHandler(async (req, res) => {
  const { patient, appointment, items, discountPercent = 0, taxPercent = 0, amountPaid = 0, paymentMethod, notes } =
    req.body;

  if (!patient || !items?.length) throw new ApiError(400, "Patient and at least one line item are required");

  const patientDoc = await Patient.findById(patient);
  if (!patientDoc) throw new ApiError(404, "Patient not found");

  const totals = computeTotals({ items, discountPercent, taxPercent });
  const invoiceNumber = await nextInvoiceNumber();

  let paymentStatus = "unpaid";
  if (amountPaid >= totals.total && totals.total > 0) paymentStatus = "paid";
  else if (amountPaid > 0) paymentStatus = "partial";

  const bill = await Bill.create({
    invoiceNumber,
    patient,
    appointment,
    items,
    discountPercent,
    taxPercent,
    amountPaid,
    paymentMethod,
    notes,
    paymentStatus,
    ...totals,
    createdBy: req.admin?._id,
  });

  const pdfPath = await generateInvoicePDF(bill, patientDoc);
  bill.pdfPath = pdfPath;
  await bill.save();

  res.status(201).json({ success: true, data: bill });
});

const getBills = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, patient, paymentStatus, search = "" } = req.query;
  const query = {};
  if (patient) query.patient = patient;
  if (paymentStatus) query.paymentStatus = paymentStatus;
  if (search) query.invoiceNumber = { $regex: search, $options: "i" };

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

  const [items, total] = await Promise.all([
    Bill.find(query)
      .populate("patient", "name phone")
      .sort("-createdAt")
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Bill.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
});

const getBill = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.id).populate("patient");
  if (!bill) throw new ApiError(404, "Bill not found");
  res.json({ success: true, data: bill });
});

// PATCH /api/admin/bills/:id/payment  { amountPaid, paymentMethod }
const updatePayment = asyncHandler(async (req, res) => {
  const { amountPaid, paymentMethod } = req.body;
  const bill = await Bill.findById(req.params.id);
  if (!bill) throw new ApiError(404, "Bill not found");

  if (amountPaid !== undefined) bill.amountPaid = amountPaid;
  if (paymentMethod) bill.paymentMethod = paymentMethod;

  if (bill.amountPaid >= bill.total && bill.total > 0) bill.paymentStatus = "paid";
  else if (bill.amountPaid > 0) bill.paymentStatus = "partial";
  else bill.paymentStatus = "unpaid";

  await bill.save();
  res.json({ success: true, data: bill });
});

const deleteBill = asyncHandler(async (req, res) => {
  const bill = await Bill.findByIdAndDelete(req.params.id);
  if (!bill) throw new ApiError(404, "Bill not found");
  if (bill.pdfPath) {
    const fullPath = path.join(__dirname, "..", "uploads", bill.pdfPath);
    fs.unlink(fullPath, () => {});
  }
  res.json({ success: true, data: {} });
});

// GET /api/admin/bills/:id/download
const downloadBill = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.id);
  if (!bill || !bill.pdfPath) throw new ApiError(404, "Invoice PDF not found");
  const fullPath = path.join(__dirname, "..", "uploads", bill.pdfPath);
  if (!fs.existsSync(fullPath)) throw new ApiError(404, "File missing on server");
  res.download(fullPath, `${bill.invoiceNumber}.pdf`);
});

// GET /api/admin/bills/:id/whatsapp-link
const getWhatsappLink = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.id).populate("patient", "name phone");
  if (!bill) throw new ApiError(404, "Bill not found");

  const shareUrl = buildShareUrl(
    process.env.SERVER_PUBLIC_URL || "http://localhost:5000",
    bill.shareToken,
    "bill"
  );
  const message = `Hello ${bill.patient?.name || ""}, your invoice ${bill.invoiceNumber} (Rs. ${bill.total.toFixed(
    2
  )}) from ${process.env.CLINIC_NAME || "our clinic"} is ready. View/download: ${shareUrl}`;

  const link = buildWhatsappLink(bill.patient?.phone, message);
  res.json({ success: true, data: { link, message, shareUrl } });
});

// GET /api/share/bill/:token  (PUBLIC)
const getSharedBill = asyncHandler(async (req, res) => {
  const bill = await Bill.findOne({ shareToken: req.params.token });
  if (!bill || !bill.pdfPath) throw new ApiError(404, "Link is invalid or has expired");
  const fullPath = path.join(__dirname, "..", "uploads", bill.pdfPath);
  if (!fs.existsSync(fullPath)) throw new ApiError(404, "File missing on server");
  res.download(fullPath, `${bill.invoiceNumber}.pdf`);
});

module.exports = {
  createBill,
  getBills,
  getBill,
  updatePayment,
  deleteBill,
  downloadBill,
  getWhatsappLink,
  getSharedBill,
};
