const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

const CLINIC = {
  name: process.env.CLINIC_NAME || "The ODontologist - Smile Makers",
  address: process.env.CLINIC_ADDRESS || "",
  phone: process.env.CLINIC_PHONE || "",
  email: process.env.CLINIC_EMAIL || "",
  gst: process.env.CLINIC_GST || "",
};

/**
 * Renders a bill to a PDF file on disk and returns the relative path
 * (relative to the /uploads root) to store on the Bill document.
 */
function generateInvoicePDF(bill, patient) {
  return new Promise((resolve, reject) => {
    const fileName = `invoice-${bill.invoiceNumber}.pdf`;
    const dir = path.join(__dirname, "..", "uploads", "bills");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const fullPath = path.join(dir, fileName);

    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const stream = fs.createWriteStream(fullPath);
    doc.pipe(stream);

    // Header
    doc.fontSize(20).fillColor("#1d4ed8").text(CLINIC.name, { align: "left" });
    doc.fontSize(9).fillColor("#555");
    if (CLINIC.address) doc.text(CLINIC.address);
    const contactLine = [CLINIC.phone, CLINIC.email].filter(Boolean).join("  |  ");
    if (contactLine) doc.text(contactLine);
    if (CLINIC.gst) doc.text(`GSTIN: ${CLINIC.gst}`);

    doc.moveDown(1);
    doc
      .strokeColor("#1d4ed8")
      .lineWidth(1.5)
      .moveTo(50, doc.y)
      .lineTo(545, doc.y)
      .stroke();
    doc.moveDown(1);

    // Invoice meta + patient block
    doc.fontSize(16).fillColor("#111").text("INVOICE", { align: "right" });
    doc.fontSize(10).fillColor("#333");
    const metaTop = doc.y;
    doc.text(`Invoice #: ${bill.invoiceNumber}`, 350, metaTop, { align: "right" });
    doc.text(`Date: ${new Date(bill.createdAt || Date.now()).toLocaleDateString("en-IN")}`, {
      align: "right",
    });
    doc.text(`Payment Status: ${bill.paymentStatus.toUpperCase()}`, { align: "right" });

    doc.fontSize(11).fillColor("#111").text("Billed To:", 50, metaTop);
    doc.fontSize(10).fillColor("#333");
    doc.text(patient?.name || "N/A", 50);
    if (patient?.phone) doc.text(patient.phone, 50);
    if (patient?.email) doc.text(patient.email, 50);
    if (patient?.address) doc.text(patient.address, 50);

    doc.moveDown(2);

    // Table header
    const tableTop = doc.y;
    const cols = { treatment: 50, qty: 320, price: 390, total: 470 };
    doc.fontSize(10).fillColor("#fff");
    doc.rect(50, tableTop, 495, 22).fill("#1d4ed8");
    doc.fillColor("#fff");
    doc.text("Treatment", cols.treatment + 5, tableTop + 6);
    doc.text("Qty", cols.qty, tableTop + 6);
    doc.text("Price", cols.price, tableTop + 6);
    doc.text("Amount", cols.total, tableTop + 6);

    let y = tableTop + 22;
    doc.fillColor("#222").fontSize(10);
    (bill.items || []).forEach((item, idx) => {
      const rowH = 20;
      if (idx % 2 === 1) {
        doc.rect(50, y, 495, rowH).fill("#f3f6fb");
        doc.fillColor("#222");
      }
      const amount = item.quantity * item.unitPrice;
      doc.text(item.treatment, cols.treatment + 5, y + 5, { width: 260 });
      doc.text(String(item.quantity), cols.qty, y + 5);
      doc.text(`Rs. ${item.unitPrice.toFixed(2)}`, cols.price, y + 5);
      doc.text(`Rs. ${amount.toFixed(2)}`, cols.total, y + 5);
      y += rowH;
    });

    doc.moveTo(50, y).lineTo(545, y).strokeColor("#ddd").stroke();
    y += 10;

    const summaryX = 380;
    const line = (label, value, bold = false) => {
      doc.fontSize(10).fillColor("#333");
      if (bold) doc.font("Helvetica-Bold");
      doc.text(label, summaryX, y, { width: 90 });
      doc.text(value, summaryX + 90, y, { width: 75, align: "right" });
      if (bold) doc.font("Helvetica");
      y += 16;
    };

    line("Subtotal", `Rs. ${bill.subtotal.toFixed(2)}`);
    if (bill.discountAmount) line(`Discount (${bill.discountPercent}%)`, `- Rs. ${bill.discountAmount.toFixed(2)}`);
    if (bill.taxAmount) line(`Tax (${bill.taxPercent}%)`, `+ Rs. ${bill.taxAmount.toFixed(2)}`);
    line("Total", `Rs. ${bill.total.toFixed(2)}`, true);
    line("Amount Paid", `Rs. ${bill.amountPaid.toFixed(2)}`);
    line("Balance Due", `Rs. ${(bill.total - bill.amountPaid).toFixed(2)}`, true);

    doc.moveDown(3);
    doc
      .fontSize(9)
      .fillColor("#888")
      .text("Thank you for choosing " + CLINIC.name + ". Get well soon!", 50, doc.y, {
        align: "center",
        width: 495,
      });

    doc.end();

    stream.on("finish", () => resolve(`bills/${fileName}`));
    stream.on("error", reject);
  });
}

module.exports = { generateInvoicePDF };
