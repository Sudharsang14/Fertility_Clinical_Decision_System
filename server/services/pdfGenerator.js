import PDFDocument from "pdfkit";

const DARK = "#1c2b20";
const SAGE = "#4a7c59";
const SAGE2 = "#52b06e";
const DGREEN = "#1e6b35";
const GREEN = "#27ae60";
const RED = "#e74c3c";
const DGREY = "#555555";
const MGREY = "#cccccc";
const LGREY = "#f5f5f5";

function headerBar(doc, title) {
  const { width } = doc.page;
  const barY = doc.y;
  const barWidth = width - doc.page.margins.left - doc.page.margins.right;
  doc.rect(doc.page.margins.left, barY, barWidth, 36).fill(DARK);
  doc.fillColor("#fff").fontSize(14).font("Helvetica-Bold")
    .text(title, doc.page.margins.left, barY + 11, {
      width: barWidth,
      align: "center",
      lineBreak: false,
    });
  doc.y = barY + 36;
  doc.moveDown(1.5);
  doc.fillColor(DARK);
}

function divider(doc) {
  doc.moveDown(0.3);
  doc.strokeColor(MGREY).lineWidth(1)
    .moveTo(doc.page.margins.left, doc.y)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y)
    .stroke();
  doc.moveDown(0.5);
  doc.strokeColor("#000");
}

function sectionHeading(doc, text) {
  doc.moveDown(0.5);
  doc.fillColor(DARK).font("Helvetica-Bold").fontSize(13).text(text);
  divider(doc);
}

function kv(doc, label, value) {
  doc.font("Helvetica-Bold").fillColor(DARK).fontSize(10).text(`${label}: `, { continued: true });
  doc.font("Helvetica").fillColor(DGREY).text(String(value));
}

function impactChart(doc, expRows) {
  const startX = doc.page.margins.left + 120;
  const chartWidth = doc.page.width - doc.page.margins.right - startX - 15;
  const barHeight = 18;
  const gap = 8;
  const values = expRows.map((r) => r.Impact);
  const minV = Math.min(...values, 0);
  const maxV = Math.max(...values, 0);
  const span = maxV - minV || 0.001;
  const zeroX = startX + ((-minV) / span) * chartWidth;

  let y = doc.y + 10;
  expRows.forEach((row) => {
    const valFrac = (row.Impact - minV) / span;
    const barEndX = startX + valFrac * chartWidth;
    const isPos = row.Impact >= 0;
    const bx = isPos ? zeroX : barEndX;
    const bw = Math.max(Math.abs(barEndX - zeroX), 1.5);

    doc.fillColor(isPos ? GREEN : RED).rect(bx, y, bw, barHeight - 4).fill();
    doc.fillColor(DARK).font("Helvetica").fontSize(9)
      .text(row.Feature, doc.page.margins.left, y + 2, { width: 110, align: "right" });
    y += barHeight + gap;
  });

  doc.strokeColor(DGREY).lineWidth(1)
    .moveTo(zeroX, doc.y + 10 - 4)
    .lineTo(zeroX, y - gap + 4)
    .stroke();

  const legendY = y + 6;
  doc.fillColor(GREEN).rect(startX, legendY, 10, 10).fill();
  doc.fillColor(DGREY).font("Helvetica").fontSize(8)
    .text("Positive", startX + 14, legendY, { lineBreak: false });
  doc.fillColor(RED).rect(startX + 90, legendY, 10, 10).fill();
  doc.fillColor(DGREY)
    .text("Negative", startX + 104, legendY, { lineBreak: false });
  doc.y = legendY + 24;
}

function rankingChart(doc, stats, bestTreatment) {
  const chartLeft = doc.page.margins.left + 40;
  const chartWidth = doc.page.width - doc.page.margins.right - chartLeft;
  const chartHeight = 140;
  const baseY = doc.y + chartHeight + 20;
  const maxRate = Math.max(...stats.map((s) => s["SuccessRate(%)"]), 1);
  const slot = chartWidth / stats.length;
  const barW = slot * 0.55;

  stats.forEach((row, i) => {
    const rate = row["SuccessRate(%)"];
    const bh = (rate / (maxRate * 1.1)) * chartHeight;
    const bx = chartLeft + i * slot + (slot - barW) / 2;
    const by = baseY - bh;
    const isBest = row.Treatment === bestTreatment;

    doc.fillColor(isBest ? DGREEN : SAGE2).rect(bx, by, barW, bh).fill();
    doc.fillColor(DARK).font("Helvetica-Bold").fontSize(9)
      .text(`${rate.toFixed(1)}%`, bx - 10, by - 12, { width: barW + 20, align: "center" });
    doc.font("Helvetica").fontSize(8)
      .text(row.Treatment, bx - 10, baseY + 4, { width: barW + 20, align: "center" });
  });

  doc.strokeColor(MGREY).lineWidth(1)
    .moveTo(chartLeft, baseY).lineTo(chartLeft + chartWidth, baseY).stroke();

  const legendY = baseY + 22;
  doc.fillColor(DGREEN).rect(chartLeft, legendY, 10, 10).fill();
  doc.fillColor(DGREY).font("Helvetica").fontSize(8)
    .text("AI Recommended", chartLeft + 14, legendY, { lineBreak: false });
  doc.fillColor(SAGE2).rect(chartLeft + 110, legendY, 10, 10).fill();
  doc.fillColor(DGREY)
    .text("Other", chartLeft + 124, legendY, { lineBreak: false });

  doc.y = legendY + 24;
}

/**
 * Generates the clinical PDF report. Mirrors the 4-page layout of the
 * original ReportLab implementation (patient info, feature impact,
 * treatment ranking, AI recommendation + doctor override).
 */
export function generateClinicalPdf({
  pdata, prob, mlTreatment, expRows, stats, best,
  override, overrideTreatment, overrideReason, doctorName, patientId,
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 56 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const reportId = patientId ? `PAT-${patientId}` : `${pdata.PatientName.replace(/\s+/g, "_").toLowerCase()}_${Date.now()}`;

    // Page 1
    headerBar(doc, "Fertility Clinical Decision Support Report");
    doc.font("Helvetica-Bold").fontSize(13).fillColor(DARK).text("Clinical Evaluation Report");
    divider(doc);
    kv(doc, "Report ID", reportId);
    kv(doc, "Report Date", new Date().toLocaleDateString("en-GB"));
    kv(doc, "Attending Doctor", doctorName);
    doc.moveDown(0.5);

    sectionHeading(doc, "Patient Information");
    const infoRows = [
      ["Patient Name", pdata.PatientName, "Age", String(pdata.Age)],
      ["BMI", String(pdata.BMI), "Diagnosis", pdata.Diagnosis],
      ["AMH", String(pdata.AMH), "FSH", String(pdata.FSH)],
      ["LH", String(pdata.LH), "Previous Failures", String(pdata.PreviousFailures)],
    ];
    infoRows.forEach((row, i) => {
      const y = doc.y;
      const rowHeight = 20;
      const fullWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
      doc.rect(doc.page.margins.left, y, fullWidth, rowHeight)
        .fill(i % 2 === 0 ? "#ffffff" : LGREY);

      const left = doc.page.margins.left + 6;
      doc.fillColor(DARK).font("Helvetica-Bold").fontSize(9)
        .text(row[0], left, y + 5, { width: 120, lineBreak: false });
      doc.fillColor(DGREY).font("Helvetica")
        .text(row[1], left + 120, y + 5, { width: 110, lineBreak: false });
      doc.fillColor(DARK).font("Helvetica-Bold")
        .text(row[2], left + 240, y + 5, { width: 130, lineBreak: false });
      doc.fillColor(DGREY).font("Helvetica")
        .text(row[3], left + 370, y + 5, { width: 100, lineBreak: false });

      doc.x = doc.page.margins.left;
      doc.y = y + rowHeight;
    });
    doc.moveDown(1);

    sectionHeading(doc, "ML Assessment");
    kv(doc, "Predicted Success", `${prob}%`);
    kv(doc, "ML Suggested Treatment", mlTreatment);

    // Page 2 — Feature impact
    doc.addPage();
    headerBar(doc, "Fertility Clinical Decision Support Report");
    sectionHeading(doc, "Feature Impact Analysis");
    expRows.forEach((row) => {
      const sign = row.Impact >= 0 ? "+" : "";
      kv(doc, row.Feature, `${sign}${row.Impact.toFixed(4)}`);
    });
    doc.moveDown(1);
    doc.font("Helvetica-Bold").fontSize(11).fillColor(DARK)
      .text("Feature Impact on Prediction", { align: "center" });
    doc.moveDown(0.5);
    impactChart(doc, expRows);

    // Page 3 — Treatment ranking
    doc.addPage();
    headerBar(doc, "Fertility Clinical Decision Support Report");
    sectionHeading(doc, "Treatment Success Analysis");
    stats.forEach((row) => kv(doc, row.Treatment, `${row["SuccessRate(%)"]}%`));
    doc.moveDown(1);
    doc.font("Helvetica-Bold").fontSize(11).fillColor(DARK)
      .text("Treatment Success Rate (Similar Patients)", { align: "center" });
    doc.moveDown(0.5);
    rankingChart(doc, stats, best.Treatment);

    // Page 4 — Recommendation + override
    doc.addPage();
    headerBar(doc, "Fertility Clinical Decision Support Report");
    sectionHeading(doc, "AI Clinical Recommendation");
    kv(doc, "Recommended Treatment", best.Treatment);
    kv(doc, "Hybrid Score", best.HybridScore.toFixed(2));
    doc.moveDown(0.5);

    sectionHeading(doc, "Decision Explanation");
    kv(doc, "ML Probability", `${prob}%`);
    kv(doc, "ML Suggested", mlTreatment);
    kv(doc, "Best Treatment", best.Treatment);
    kv(doc, "Success Rate", `${best["SuccessRate(%)"]}%`);

    if (override) {
      doc.moveDown(0.5);
      sectionHeading(doc, "Doctor Override Applied");
      kv(doc, "AI Recommended Treatment", best.Treatment);
      kv(doc, "Doctor Selected Treatment", overrideTreatment || "—");
      if (overrideReason) kv(doc, "Override Reason", overrideReason);
    }

    doc.moveDown(2);
    doc.strokeColor(DARK).moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.margins.left + 200, doc.y).stroke();
    doc.moveDown(0.3);
    doc.font("Helvetica-Bold").fillColor(DARK).fontSize(10).text(doctorName);
    doc.font("Helvetica").fillColor(DGREY).fontSize(10).text("Doctor Signature / Fertility Specialist");
    doc.moveDown(1);
    doc.font("Helvetica").fontSize(9).fillColor(MGREY).text(
      "Disclaimer: This AI-assisted report is intended to assist healthcare professionals. " +
      "Final decisions should be made by qualified practitioners."
    );

    doc.end();
  });
}
