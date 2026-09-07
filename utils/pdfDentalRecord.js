const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const { getToothName } = require("./toothInfo");
const { getPatientCode } = require("./patientCode");

const brandPrimary = "#0284c7"; // Medical Blue
const brandDark = "#0f172a";    // Dark Navy
const textDark = "#1e293b";     // Slate 800
const textMuted = "#64748b";    // Slate 500
const bgLight = "#f8fafc";      // Slate 50
const bgCard = "#f1f5f9";       // Slate 100
const borderColor = "#cbd5e1";  // Slate 300
const badgeBg = "#e0f2fe";      // Light Sky
const badgeText = "#0369a1";

const UNIVERSAL_TO_FDI = {
  1: 18, 2: 17, 3: 16, 4: 15, 5: 14, 6: 13, 7: 12, 8: 11,
  9: 21, 10: 22, 11: 23, 12: 24, 13: 25, 14: 26, 15: 27, 16: 28,
  17: 38, 18: 37, 19: 36, 20: 35, 21: 34, 22: 33, 23: 32, 24: 31,
  25: 41, 26: 42, 27: 43, 28: 44, 29: 45, 30: 46, 31: 47, 32: 48
};

function formatDoctorName(docObj) {
  if (!docObj || !docObj.name) return "Not Assigned";
  let name = docObj.name.trim();
  if (/^dr\.?/i.test(name)) {
    return name;
  }
  return `Dr. ${name}`;
}

function isToothRecorded(t) {
  if (!t) return false;

  const hasCondition = t.condition && t.condition !== "healthy" && t.condition !== "not_recorded";
  const hasNotes = Boolean(t.notes && t.notes.trim() !== "");
  const hasTreatment = Boolean(t.treatment && t.treatment.trim() !== "");
  const hasDiagnosis = Boolean(t.diagnosis && t.diagnosis.trim() !== "" && t.diagnosis !== "Healthy");
  const hasSurfaces = Boolean(
    t.surfaces &&
      typeof t.surfaces === "object" &&
      Object.values(t.surfaces).some((s) => s && s !== "healthy" && s !== "not_recorded")
  );
  const hasPeriodontal = Boolean(
    t.recessionBuccal || t.pocketDepthBuccal || t.mobilityBuccal || t.recessionPalatal || t.pocketDepthPalatal
  );

  return hasCondition || hasNotes || hasTreatment || hasDiagnosis || hasSurfaces || hasPeriodontal;
}

function generateDentalRecordPDF(patient, visits, summary) {
  return new Promise((resolve, reject) => {
    const fileName = `dental-record-${patient._id}-${Date.now()}.pdf`;
    const dir = path.join(__dirname, "..", "uploads", "dental-records");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const fullPath = path.join(dir, fileName);

    const doc = new PDFDocument({ size: "A4", margin: 36, bufferPages: true });
    const stream = fs.createWriteStream(fullPath);
    doc.pipe(stream);

    const margin = 36;
    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - margin * 2;
    const maxY = doc.page.height - 45; // Max Y threshold before adding a page

    // Helper: Check space on page before adding a new page
    const checkSpace = (neededHeight) => {
      if (doc.y + neededHeight > maxY) {
        doc.addPage();
        drawHeaderBanner();
      }
    };

    // Header Banner
    const drawHeaderBanner = () => {
      doc.rect(0, 0, pageWidth, 75).fill(brandDark);

      const logoPath = path.join(__dirname, "..", "assets", "logo.png");
      let titleX = margin;

      if (fs.existsSync(logoPath)) {
        try {
          doc.image(logoPath, margin, 12, { fit: [50, 50] });
          titleX = margin + 58;
        } catch (e) {
          titleX = margin;
        }
      }

      doc.fillColor("#ffffff").fontSize(15).font("Helvetica-Bold").text("THE ODONTOLOGIST - SMILE MAKERS", titleX, 15);
      doc.fontSize(8.5).font("Helvetica-Bold").fillColor("#38bdf8").text("Advanced Dental Implants, Micro-Endodontics & Cosmetic Dentistry", titleX, 35);
      doc.fontSize(8).font("Helvetica").fillColor("#94a3b8").text("Official Clinical Examination & Tooth-by-Tooth Charting Record", titleX, 49);

      const dateStr = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
      doc.fontSize(8).font("Helvetica").fillColor("#cbd5e1").text(`Generated: ${dateStr}\nCall: +91 80185 17617`, pageWidth - margin - 160, 20, { width: 160, align: "right" });
      doc.y = 84;
    };

    drawHeaderBanner();

    // Patient Profile Box (Card)
    const pBoxY = doc.y;
    const pBoxHeight = 72;
    doc.roundedRect(margin, pBoxY, contentWidth, pBoxHeight, 6).fillAndStroke(bgCard, borderColor);

    const pCode = getPatientCode(patient._id);
    const pPhone = patient.phone || "—";
    const pAge = patient.age ? `${patient.age} Yrs` : "—";
    const pGender = patient.gender ? patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1) : "—";

    doc.fillColor(brandDark).fontSize(14).font("Helvetica-Bold").text(patient.name, margin + 14, pBoxY + 12);
    
    doc.fontSize(9).font("Helvetica").fillColor(textMuted);
    doc.text(`Patient ID: `, margin + 14, pBoxY + 34, { continued: true })
       .font("Helvetica-Bold").fillColor(brandPrimary).text(pCode, { continued: true })
       .font("Helvetica").fillColor(textMuted).text(`   |   Phone: ${pPhone}`);

    doc.text(`Age / Gender: ${pAge} / ${pGender}   |   Total Visits: ${summary.totalVisits}`, margin + 14, pBoxY + 50);

    doc.y = pBoxY + pBoxHeight + 12;

    // Summary Metric Chips
    const summaryChips = [];
    if (summary.totalRootCanals > 0) summaryChips.push(`Root Canals: ${summary.totalRootCanals}`);
    if (summary.totalFillings > 0) summaryChips.push(`Fillings: ${summary.totalFillings}`);
    if (summary.totalCrowns > 0) summaryChips.push(`Crowns: ${summary.totalCrowns}`);
    if (summary.totalExtractions > 0) summaryChips.push(`Extractions: ${summary.totalExtractions}`);
    if (summary.totalImplants > 0) summaryChips.push(`Implants: ${summary.totalImplants}`);

    if (summaryChips.length > 0) {
      doc.fontSize(9).font("Helvetica-Bold").fillColor(textDark).text("Treatment Summary Breakdown:", margin, doc.y);
      doc.moveDown(0.3);

      let chipX = margin;
      const chipY = doc.y;
      summaryChips.forEach((chip) => {
        const textWidth = doc.widthOfString(chip) + 16;
        if (chipX + textWidth > margin + contentWidth) {
          chipX = margin;
        }
        doc.roundedRect(chipX, chipY, textWidth, 20, 10).fillAndStroke(badgeBg, "#93c5fd");
        doc.fillColor(badgeText).fontSize(8.5).font("Helvetica-Bold").text(chip, chipX + 8, chipY + 5);
        chipX += textWidth + 8;
      });
      doc.y = chipY + 26;
    }

    doc.strokeColor(borderColor).lineWidth(1).moveTo(margin, doc.y).lineTo(pageWidth - margin, doc.y).stroke();
    doc.y += 10;

    // Section Title
    doc.fillColor(brandDark).fontSize(11.5).font("Helvetica-Bold").text("CLINICAL VISITS & RECORDED ENTRIES", margin, doc.y);
    doc.y += 8;

    visits.forEach((v, idx) => {
      checkSpace(70);

      const dateStr = new Date(v.visitDate).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });

      const doctorName = formatDoctorName(v.doctor);
      const statusText = (v.treatmentStatus || "ongoing").replace(/_/g, " ").toUpperCase();

      // Visit Header Card Bar
      const vHeaderY = doc.y;
      doc.roundedRect(margin, vHeaderY, contentWidth, 22, 4).fill(brandPrimary);
      doc.fillColor("#ffffff").fontSize(9.5).font("Helvetica-Bold").text(`VISIT #${idx + 1} — DATE: ${dateStr.toUpperCase()}`, margin + 10, vHeaderY + 6);
      doc.fontSize(8.5).font("Helvetica-Bold").text(`STATUS: ${statusText}`, pageWidth - margin - 140, vHeaderY + 6, { width: 130, align: "right" });

      doc.y = vHeaderY + 26;

      // Table of Visit Details
      const visitRows = [
        { label: "Assigned Doctor", val: doctorName },
        { label: "Chief Complaint", val: v.chiefComplaint },
        { label: "Overall Diagnosis", val: v.diagnosis },
        { label: "Treatment Plan", val: v.treatmentPlan },
        { label: "Clinical Notes", val: v.clinicalNotes },
        { label: "Prescribed Rx / Medicines", val: v.medicinePrescribed },
        {
          label: "Next Appointment",
          val: v.nextAppointmentDate
            ? new Date(v.nextAppointmentDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
            : null,
        },
      ].filter((r) => Boolean(r.val && r.val.trim() !== ""));

      if (visitRows.length > 0) {
        visitRows.forEach((row, rIdx) => {
          checkSpace(20);
          const rowY = doc.y;
          const bg = rIdx % 2 === 0 ? bgLight : "#ffffff";
          doc.rect(margin, rowY, contentWidth, 18).fill(bg);
          doc.rect(margin, rowY, contentWidth, 18).strokeColor("#e2e8f0").stroke();

          doc.fillColor(textDark).fontSize(8).font("Helvetica-Bold").text(row.label, margin + 8, rowY + 4, { width: 140 });
          doc.fillColor(textDark).fontSize(8).font("Helvetica").text(row.val, margin + 150, rowY + 4, { width: contentWidth - 160 });
          doc.y = rowY + 18;
        });
      }

      doc.y += 6;

      // Recorded Teeth Box
      const recordedTeeth = (v.teeth || []).filter(isToothRecorded);

      checkSpace(30);
      doc.fillColor(brandDark).fontSize(9).font("Helvetica-Bold").text("Recorded Teeth & Specific Interventions:", margin + 4, doc.y);
      doc.y += 6;

      if (recordedTeeth.length === 0) {
        doc.fillColor(textMuted).fontSize(8.5).font("Helvetica-Oblique").text("No specific tooth issues or surface clicks recorded for this visit.", margin + 12, doc.y);
        doc.y += 10;
      } else {
        recordedTeeth.forEach((t) => {
          checkSpace(40);

          const toothY = doc.y;
          const fdiNum = UNIVERSAL_TO_FDI[t.toothNumber] ? ` (FDI #${UNIVERSAL_TO_FDI[t.toothNumber]})` : "";
          const toothName = getToothName(t.toothNumber) || `Tooth #${t.toothNumber}`;
          const conditionText = (t.condition || "recorded").replace(/_/g, " ").toUpperCase();

          // Tooth Title Pill
          doc.roundedRect(margin + 8, toothY, contentWidth - 16, 20, 4).fillAndStroke("#f0fdf4", "#86efac");
          doc.fillColor("#166534").fontSize(8.5).font("Helvetica-Bold").text(`Tooth #${t.toothNumber}${fdiNum} — ${toothName}`, margin + 16, toothY + 5);
          doc.fillColor("#15803d").fontSize(8).font("Helvetica-Bold").text(`CONDITION: ${conditionText}`, pageWidth - margin - 180, toothY + 5, { width: 160, align: "right" });

          doc.y = toothY + 23;

          // Tooth Details Table
          const tRows = [];
          if (t.diagnosis && t.diagnosis !== "Healthy") tRows.push({ label: "Diagnosis Input", val: t.diagnosis });
          if (t.treatment) tRows.push({ label: "Treatment Done", val: t.treatment });
          if (t.notes) tRows.push({ label: "Tooth Remarks", val: t.notes });

          if (t.surfaces && typeof t.surfaces === "object") {
            const surfaceEntries = Object.entries(t.surfaces)
              .filter(([_, cond]) => cond && cond !== "healthy" && cond !== "not_recorded")
              .map(([surfKey, cond]) => `${surfKey.toUpperCase()}: ${cond.replace(/_/g, " ").toUpperCase()}`);

            if (surfaceEntries.length > 0) {
              tRows.push({ label: "Affected Surfaces", val: surfaceEntries.join("  |  ") });
            }
          }

          const hasBuccal = t.recessionBuccal || t.pocketDepthBuccal || t.mobilityBuccal;
          const hasPalatal = t.recessionPalatal || t.pocketDepthPalatal;
          if (hasBuccal || hasPalatal) {
            const pParts = [];
            if (hasBuccal) {
              const bArr = [];
              if (t.pocketDepthBuccal) bArr.push(`PD=${t.pocketDepthBuccal}mm`);
              if (t.recessionBuccal) bArr.push(`REC=${t.recessionBuccal}mm`);
              if (t.mobilityBuccal) bArr.push(`MOB=${t.mobilityBuccal}`);
              pParts.push(`Buccal (${bArr.join(", ")})`);
            }
            if (hasPalatal) {
              const pArr = [];
              if (t.pocketDepthPalatal) pArr.push(`PD=${t.pocketDepthPalatal}mm`);
              if (t.recessionPalatal) pArr.push(`REC=${t.recessionPalatal}mm`);
              pParts.push(`Palatal (${pArr.join(", ")})`);
            }
            tRows.push({ label: "Periodontal Probe", val: pParts.join("  |  ") });
          }

          if (tRows.length > 0) {
            tRows.forEach((tr, tIdx) => {
              checkSpace(18);
              const trY = doc.y;
              doc.rect(margin + 12, trY, contentWidth - 24, 16).fill(tIdx % 2 === 0 ? "#fafafa" : "#ffffff");
              doc.rect(margin + 12, trY, contentWidth - 24, 16).strokeColor("#f1f5f9").stroke();

              doc.fillColor(textMuted).fontSize(7.5).font("Helvetica-Bold").text(tr.label, margin + 20, trY + 3, { width: 120 });
              doc.fillColor(textDark).fontSize(7.5).font("Helvetica").text(tr.val, margin + 145, trY + 3, { width: contentWidth - 170 });
              doc.y = trY + 16;
            });
          }

          doc.y += 6;
        });
      }

      doc.y += 8;
    });

    // Signature Box
    checkSpace(50);
    const sigY = doc.y + 6;
    doc.strokeColor(borderColor).lineWidth(1).moveTo(pageWidth - margin - 160, sigY).lineTo(pageWidth - margin, sigY).stroke();
    doc.fillColor(textDark).fontSize(8.5).font("Helvetica-Bold").text("Authorized Dental Surgeon Signature", pageWidth - margin - 160, sigY + 4, { width: 160, align: "center" });

    // Page Numbering Footer (Add to all pages)
    const range = doc.bufferedPageRange();
    doc.page.margins.bottom = 0;
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.strokeColor("#e2e8f0").lineWidth(0.5).moveTo(margin, doc.page.height - 30).lineTo(pageWidth - margin, doc.page.height - 30).stroke();
      doc.fillColor(textMuted).fontSize(8).font("Helvetica")
         .text("The Odontologist - Smile Makers — Official Patient Record", margin, doc.page.height - 22, { lineBreak: false });
      doc.text(`Page ${i + 1} of ${range.count}`, pageWidth - margin - 100, doc.page.height - 22, { lineBreak: false });
    }

    doc.end();
    stream.on("finish", () => resolve(`dental-records/${fileName}`));
    stream.on("error", reject);
  });
}

module.exports = { generateDentalRecordPDF };
