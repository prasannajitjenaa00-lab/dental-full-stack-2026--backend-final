const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

function generatePrescriptionPDF(appointment, doctor) {
  return new Promise((resolve, reject) => {
    const fileName = `prescription-${appointment._id}.pdf`;
    const dir = path.join(__dirname, "..", "uploads", "appointments");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const fullPath = path.join(dir, fileName);

    const doc = new PDFDocument({ size: "A4", margin: 0 });
    const stream = fs.createWriteStream(fullPath);
    doc.pipe(stream);

    // Page size: A4 = 595.28 x 841.89

    const brandColor = "#791a44"; // Deep purple/plum
    const textDark = "#1e293b";
    const textMuted = "#475569";

    // Load Odia font if available
    const fontPath = path.join(__dirname, "..", "assets", "NotoSansOriya[wdth,wght].ttf");
    const hasOdiaFont = fs.existsSync(fontPath);
    if (hasOdiaFont) {
      doc.registerFont("Odia", fontPath);
    }

    // --- WATERMARK (CENTER TOOTH) ---
    doc.save();
    doc.translate(197, 300);
    doc.scale(2.0);
    const watermarkColor = "#f8fafc"; // Very light grey-blue
    doc.fillColor(watermarkColor);
    doc.moveTo(50, 20)
       .bezierCurveTo(30, 0, 5, 10, 5, 45)
       .bezierCurveTo(5, 75, 20, 90, 25, 110)
       .bezierCurveTo(27, 120, 20, 135, 15, 145)
       .bezierCurveTo(10, 155, 15, 160, 25, 160)
       .bezierCurveTo(40, 160, 45, 130, 50, 110)
       .bezierCurveTo(55, 130, 60, 160, 75, 160)
       .bezierCurveTo(85, 160, 90, 155, 85, 145)
       .bezierCurveTo(80, 135, 73, 120, 75, 110)
       .bezierCurveTo(80, 90, 95, 75, 95, 45)
       .bezierCurveTo(95, 10, 70, 0, 50, 20)
       .closePath()
       .fill();
    doc.restore();

    // --- TOP HEADER BANNER ---
    // Plum solid banner starting at (25, 25) with width 545.28, height 95
    doc.rect(25, 25, 545.28, 95).fill(brandColor);

    // --- TOOTH LOGO INSIDE BANNER ---
    // Draw crossed dental tools behind tooth
    doc.save();
    doc.lineWidth(1.5).strokeColor("#ffffff");
    // Mirror
    doc.moveTo(45, 48).lineTo(75, 78).stroke();
    doc.circle(45, 48, 5).stroke();
    // Explorer
    doc.moveTo(95, 48).lineTo(65, 78).stroke();
    doc.moveTo(95, 48).bezierCurveTo(98, 44, 101, 48, 97, 52).stroke();
    doc.restore();

    // Draw white tooth
    doc.save();
    doc.translate(55, 40);
    doc.scale(0.3);
    doc.fillColor("#ffffff");
    doc.moveTo(50, 20)
       .bezierCurveTo(30, 0, 5, 10, 5, 45)
       .bezierCurveTo(5, 75, 20, 90, 25, 110)
       .bezierCurveTo(27, 120, 20, 135, 15, 145)
       .bezierCurveTo(10, 155, 15, 160, 25, 160)
       .bezierCurveTo(40, 160, 45, 130, 50, 110)
       .bezierCurveTo(55, 130, 60, 160, 75, 160)
       .bezierCurveTo(85, 160, 90, 155, 85, 145)
       .bezierCurveTo(80, 135, 73, 120, 75, 110)
       .bezierCurveTo(80, 90, 95, 75, 95, 45)
       .bezierCurveTo(95, 10, 70, 0, 50, 20)
       .closePath()
       .fill();
    doc.restore();

    // --- HEADER TEXT (English left, Odia right) ---
    doc.fillColor("#ffffff")
       .font("Times-Bold")
       .fontSize(28)
       .text("The ODontologist", 110, 42);

    doc.font("Times-Italic")
       .fontSize(18)
       .text("S m i l e - M a k e r s", 110, 75, { characterSpacing: 2 });

    if (hasOdiaFont) {
      doc.font("Odia")
         .fontSize(18)
         .text("ଦ ଓଡୋଣ୍ଟୋଲୋଜିଷ୍ଟ୍‌", 340, 45, { align: "right", width: 210 });
      doc.fontSize(11)
         .text("ସ୍ମାଇଲ୍‌ ମେକର୍ସ", 340, 75, { align: "right", width: 210 });
    }

    // --- DOCTOR CREDENTIALS (Bilingual for Dr. Chinmaya Subudhi, or customized for others) ---
    const isDrChinmaya = !doctor || doctor.name.toLowerCase().includes("chinmay");
    if (isDrChinmaya) {
      // Dr. Chinmaya Subudhi English (Left)
      doc.fillColor(brandColor).font("Times-Bold").fontSize(13.5).text("Dr. Chinmaya Subudhi", 30, 135);
      doc.fillColor(textMuted)
         .font("Helvetica")
         .fontSize(8)
         .text("Dental Surgeon, Forensic Odontologist", 30, 152)
         .text("BDS (SUM Hospital), FRCD (Hongkong)", 30, 163)
         .text("MFOdent (Scotland, United Kingdom)", 30, 174)
         .text("Regd. No. : 2025 (A)", 30, 185)
         .text("Mob. : 8018517617", 30, 196);

      // Dr. Chinmaya Subudhi Odia (Right)
      if (hasOdiaFont) {
        doc.fillColor(brandColor).font("Odia").fontSize(13.5).text("ଡା. ଚିନ୍ମୟ ସୁବୁଦ୍ଧି", 300, 135, { align: "right", width: 265 });
        doc.fillColor(textMuted)
           .font("Odia")
           .fontSize(8)
           .text("ଡେଣ୍ଟାଲ ସର୍ଜନ, ଫରେନସିକ୍ ଓଡୋଣ୍ଟୋଲୋଜିଷ୍ଟ", 300, 152, { align: "right", width: 265 })
           .text("ବିଡିଏସ୍ (ସୋମ ହସ୍ପିଟାଲ), ଏଫ୍.ଆର୍.ସି.ଡି (ହଂକଂ)", 300, 163, { align: "right", width: 265 })
           .text("ଏମ୍.ଏଫ୍.ଓଡଣ୍ଟ (ସ୍କଟଲ୍ୟାଣ୍ଡ, ୟୁନାଇଟେଡ୍ କିଙ୍ଗଡମ୍)", 300, 174, { align: "right", width: 265 })
           .text("ରେଜି. ନଂ-୨୦୨୫ (ଏ)", 300, 185, { align: "right", width: 265 })
           .text("ମୋ-୮୦୧୮୫୧୭୬୧୭", 300, 196, { align: "right", width: 265 });
      }
    } else {
      // Custom Doctor Credentials (English only)
      doc.fillColor(brandColor).font("Helvetica-Bold").fontSize(13.5).text(doctor.name, 30, 135);
      doc.fillColor(textMuted)
         .font("Helvetica")
         .fontSize(8)
         .text(doctor.designation || doctor.specialization || "Dental Surgeon", 30, 152);
      let currentY = 163;
      if (doctor.qualification) {
        doc.text(doctor.qualification, 30, currentY);
        currentY += 11;
      }
      if (doctor.phone) {
        doc.text(`Mob. : ${doctor.phone}`, 30, currentY);
      }
    }

    // --- HORIZONTAL SEPARATOR 1 ---
    doc.lineWidth(1).strokeColor(brandColor).moveTo(25, 212).lineTo(570, 212).stroke();

    // --- PATIENT METADATA ROW ---
    const drawPatientField = (label, val, x, y, width) => {
      doc.fillColor(brandColor).font("Times-Bold").fontSize(9.5).text(label, x, y);
      const labelWidth = doc.widthOfString(label);
      const valueX = x + labelWidth + 4;
      const lineEndX = x + width;

      if (val) {
        doc.fillColor(textDark).font("Helvetica-Bold").fontSize(9.5).text(String(val), valueX, y - 0.5);
      }

      doc.save();
      doc.lineWidth(0.5).strokeColor("#cbd5e1").dash(2, { space: 2 });
      doc.moveTo(valueX, y + 10).lineTo(lineEndX, y + 10).stroke();
      doc.restore();
    };

    const patAge = appointment.patient?.age || appointment.age || "";
    const patGender = appointment.patient?.gender || appointment.gender || "";
    const todayStr = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    
    let patDate = appointment.preferredDate || todayStr;
    if (patDate.includes(" at ")) {
      patDate = patDate.split(" at ")[0];
    }
    if (patDate && patDate.includes("-")) {
      const parts = patDate.split("-");
      if (parts.length === 3) {
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        if (!isNaN(d.getTime())) {
          patDate = d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
        }
      }
    }

    const patPhone = appointment.phone || (appointment.patient?.phone || "");

    drawPatientField("Name", appointment.name, 30, 218, 205);
    drawPatientField("Mob", patPhone, 245, 218, 95);
    drawPatientField("Age", patAge, 350, 218, 50);
    drawPatientField("Gender", patGender, 410, 218, 65);
    drawPatientField("Date", patDate, 485, 218, 85);

    // --- HORIZONTAL SEPARATOR 2 ---
    doc.lineWidth(1).strokeColor(brandColor).moveTo(25, 234).lineTo(570, 234).stroke();

    // --- VERTICAL SPLIT COLUMNS ---
    doc.lineWidth(1).strokeColor(brandColor).moveTo(130, 234).lineTo(130, 750).stroke();

    // --- LEFT COLUMN (ADV.) ---
    doc.fillColor(brandColor).font("Times-Bold").fontSize(11).text("ADV.", 30, 245);
    doc.lineWidth(0.8).strokeColor(brandColor).moveTo(30, 258).lineTo(120, 258).stroke();

    if (appointment.treatment) {
      doc.fillColor(textDark)
         .font("Helvetica-Bold")
         .fontSize(9.5)
         .text(appointment.treatment, 30, 268, { width: 90, align: "left" });
    }

    // --- RIGHT COLUMN (Rx / PRESCRIPTION DETAILS) ---
    doc.fillColor(brandColor).font("Times-Bold").fontSize(26).text("Rx", 145, 245);

    if (appointment.adminNotes) {
      doc.fillColor(textDark)
         .font("Helvetica")
         .fontSize(10.5)
         .text(appointment.adminNotes, 145, 285, { width: 410, align: "left", lineGap: 3 });
    }

    // --- SIGNATURE BLOCK ---
    doc.lineWidth(0.8).strokeColor("#cbd5e1").moveTo(410, 735).lineTo(550, 735).stroke();
    doc.fillColor(textMuted).font("Helvetica").fontSize(9.5).text("Signature", 410, 742, { width: 140, align: "center" });

    // --- FOOTER CLINIC INFO ---
    doc.lineWidth(1).strokeColor(brandColor).moveTo(25, 765).lineTo(570, 765).stroke();

    const addrText = (process.env.CLINIC_ADDRESS || "GAJAPATI NAGAR MAIN ROAD, BERHAMPUR -760010 (GANJAM)").toUpperCase();
    doc.fillColor(brandColor)
       .font("Helvetica-Bold")
       .fontSize(9)
       .text(addrText, 25, 775, { align: "center", width: 545.28 });

    doc.end();

    stream.on("finish", () => resolve(`appointments/${fileName}`));
    stream.on("error", reject);
  });
}

module.exports = { generatePrescriptionPDF };
