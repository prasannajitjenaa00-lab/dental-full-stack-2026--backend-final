const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const { getToothName } = require("./toothInfo");
const { getPatientCode } = require("./patientCode");

const brandColor = "#791a44";
const textDark = "#1e293b";
const textMuted = "#475569";

function generateDentalRecordPDF(patient, visits, summary) {
  return new Promise((resolve, reject) => {
    const fileName = `dental-record-${patient._id}-${Date.now()}.pdf`;
    const dir = path.join(__dirname, "..", "uploads", "dental-records");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const fullPath = path.join(dir, fileName);

    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const stream = fs.createWriteStream(fullPath);
    doc.pipe(stream);

    // Header
    doc.rect(0, 0, doc.page.width, 90).fill(brandColor);
    doc.fillColor("#ffffff").fontSize(20).font("Helvetica-Bold").text("Dental Record", 40, 28);
    doc.fontSize(10).font("Helvetica").text("Complete tooth-by-tooth treatment history", 40, 54);

    doc.moveDown(3);
    doc.fillColor(textDark).fontSize(13).font("Helvetica-Bold").text(patient.name, 40, 110);
    doc.fontSize(9.5).font("Helvetica").fillColor(textMuted);
    doc.text(`Patient ID: ${getPatientCode(patient._id)}   |   Mobile: ${patient.phone}`);
    if (patient.age || patient.gender) {
      doc.text(`Age: ${patient.age || "-"}   |   Gender: ${patient.gender || "-"}`);
    }

    doc.moveDown(0.6);
    doc.fillColor(textDark).fontSize(11).font("Helvetica-Bold").text("Quick Summary");
    doc.font("Helvetica").fontSize(9.5).fillColor(textMuted);
    doc.text(
      `Total Visits: ${summary.totalVisits}   |   Root Canals: ${summary.totalRootCanals}   |   Fillings: ${summary.totalFillings}   |   Crowns: ${summary.totalCrowns}   |   Extractions: ${summary.totalExtractions}   |   Implants: ${summary.totalImplants}`
    );

    doc.moveDown(1);
    doc.strokeColor("#e2e8f0").moveTo(40, doc.y).lineTo(doc.page.width - 40, doc.y).stroke();
    doc.moveDown(0.8);

    doc.fillColor(textDark).fontSize(12).font("Helvetica-Bold").text("Visit History");
    doc.moveDown(0.4);

    visits.forEach((v, idx) => {
      if (doc.y > doc.page.height - 120) doc.addPage();

      const dateStr = new Date(v.visitDate).toLocaleDateString("en-IN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      doc.fillColor(brandColor).fontSize(10.5).font("Helvetica-Bold").text(`${idx + 1}. ${dateStr}`);
      doc.fillColor(textDark).fontSize(9.5).font("Helvetica");

      if (v.chiefComplaint) doc.text(`Chief Complaint: ${v.chiefComplaint}`);
      if (v.diagnosis) doc.text(`Diagnosis: ${v.diagnosis}`);
      if (v.treatmentPlan) doc.text(`Treatment Plan: ${v.treatmentPlan}`);
      if (v.doctor?.name) doc.text(`Doctor: ${v.doctor.name}`);

      (v.teeth || []).forEach((t) => {
        let text = `  • Tooth ${t.toothNumber} (${getToothName(t.toothNumber)}): ${t.treatment || "-"} [${(t.condition || "").replace(/_/g, " ")}]`;
        const hasBuccal = t.recessionBuccal || t.pocketDepthBuccal || t.mobilityBuccal;
        const hasPalatal = t.recessionPalatal || t.pocketDepthPalatal;
        if (hasBuccal || hasPalatal) {
          const parts = [];
          if (hasBuccal) {
            parts.push(`Buccal: PD=${t.pocketDepthBuccal || "-"}, REC=${t.recessionBuccal || "-"}, MOB=${t.mobilityBuccal || "-"}`);
          }
          if (hasPalatal) {
            parts.push(`Palatal: PD=${t.pocketDepthPalatal || "-"}, REC=${t.recessionPalatal || "-"}`);
          }
          text += `\n    (${parts.join(" | ")})`;
        }
        doc.text(text);
      });

      if (v.medicinePrescribed) doc.text(`Medicine Prescribed: ${v.medicinePrescribed}`);
      if (v.clinicalNotes) doc.text(`Notes: ${v.clinicalNotes}`);
      if (v.nextAppointmentDate) {
        doc.text(`Next Appointment: ${new Date(v.nextAppointmentDate).toLocaleDateString("en-IN")}`);
      }

      doc.moveDown(0.7);
    });

    doc.end();
    stream.on("finish", () => resolve(`dental-records/${fileName}`));
    stream.on("error", reject);
  });
}

module.exports = { generateDentalRecordPDF };
