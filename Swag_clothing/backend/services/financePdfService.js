// services/financePdfService.js
// Professional PDF report generator using pdfkit (already installed)

const PDFDocument = require("pdfkit");

const BRAND_DARK = "#0B1F3A";
const BRAND_ACCENT = "#F5C842"; // Yellow from SWAG brand
const GRAY = "#718096";
const LIGHT_GRAY = "#F7FAFC";
const SUCCESS = "#38a169";
const DANGER = "#e53e3e";

const fmt = (n) =>
  `Rs. ${Number(n || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (d) =>
  new Date(d).toLocaleDateString("en-LK", { year: "numeric", month: "short", day: "numeric" });

/**
 * Draw a horizontal line
 */
const hline = (doc, y, color = "#E2E8F0") => {
  doc.strokeColor(color).moveTo(40, y).lineTo(doc.page.width - 40, y).stroke();
};

/**
 * Draw a KPI summary box
 */
const kpiBox = (doc, x, y, w, h, label, value, color = BRAND_DARK) => {
  doc.save().roundedRect(x, y, w, h, 8).fillColor(LIGHT_GRAY).fill().restore();
  doc.strokeColor(color).lineWidth(3).moveTo(x, y).lineTo(x, y + h).stroke();
  doc.fillColor(GRAY).fontSize(10).text(label, x + 12, y + 10, { width: w - 16 });
  doc.fillColor(color).fontSize(16).font("Helvetica-Bold").text(value, x + 12, y + 26, { width: w - 16 });
  doc.font("Helvetica");
};

/**
 * Build and pipe a finance PDF report.
 *
 * @param {Object} data  – dashboard data object
 * @param {string} type  – "monthly" | "profit_loss" | "refund" | "expense" | "product"
 * @param {string} period – human-readable date range label
 * @param {stream.Writable} outputStream – response stream
 */
const generateFinancePdf = (data, type, period, outputStream) => {
  const doc = new PDFDocument({ size: "A4", margin: 40, bufferPages: true });
  doc.pipe(outputStream);

  const pageW = doc.page.width;

  // ── HEADER ────────────────────────────────────────────────────
  doc.rect(0, 0, pageW, 90).fillColor(BRAND_DARK).fill();
  doc.fillColor(BRAND_ACCENT).fontSize(28).font("Helvetica-Bold").text("SWAG", 40, 22);
  doc.fillColor("#FFFFFF").fontSize(13).font("Helvetica").text("Finance Intelligence Report", 40, 54);
  const reportTitles = {
    monthly: "Monthly Finance Summary",
    profit_loss: "Profit & Loss Statement",
    refund: "Refund Impact Report",
    expense: "Expense Summary Report",
    product: "Product Performance Report",
  };
  doc
    .fillColor(BRAND_ACCENT)
    .fontSize(11)
    .font("Helvetica-Bold")
    .text(reportTitles[type] || "Finance Report", pageW - 240, 22, { width: 200, align: "right" });
  doc
    .fillColor("#CBD5E0")
    .fontSize(9)
    .font("Helvetica")
    .text(`Period: ${period}`, pageW - 240, 42, { width: 200, align: "right" })
    .text(`Generated: ${new Date().toLocaleString("en-LK")}`, pageW - 240, 56, { width: 200, align: "right" });

  let y = 110;

  // ── KPI SUMMARY CARDS ─────────────────────────────────────────
  doc.fillColor(BRAND_DARK).fontSize(13).font("Helvetica-Bold").text("Key Performance Indicators", 40, y);
  y += 20;
  hline(doc, y); y += 12;

  const kpiW = (pageW - 100) / 4;
  const kpiH = 60;
  const kpis = [
    { label: "Total Revenue", value: fmt(data.totalRevenue), color: SUCCESS },
    { label: "Total Expenses", value: fmt(data.totalExpenses), color: DANGER },
    { label: "Net Profit", value: fmt(data.netProfit), color: data.netProfit >= 0 ? SUCCESS : DANGER },
    { label: "Refund Loss", value: fmt(data.refundLoss || 0), color: "#ED8936" },
  ];

  kpis.forEach((k, i) => {
    kpiBox(doc, 40 + i * (kpiW + 6), y, kpiW, kpiH, k.label, k.value, k.color);
  });
  y += kpiH + 20;

  // ── REVENUE VS EXPENSE TABLE ──────────────────────────────────
  if (type === "monthly" || type === "profit_loss") {
    doc.fillColor(BRAND_DARK).fontSize(13).font("Helvetica-Bold").text("Monthly Trend", 40, y);
    y += 20;
    hline(doc, y); y += 12;

    const trend = Array.isArray(data.monthlyTrend) ? data.monthlyTrend : [];
    if (trend.length === 0) {
      doc.fillColor(GRAY).fontSize(10).font("Helvetica").text("No monthly data available.", 40, y);
      y += 20;
    } else {
      // Table header
      const cols = [130, 110, 110, 110, 110];
      const headers = ["Month", "Revenue", "Expenses", "Net Profit", "Orders"];
      let cx = 40;
      doc.rect(40, y, pageW - 80, 22).fillColor("#EDF2F7").fill();
      headers.forEach((h, i) => {
        doc.fillColor(BRAND_DARK).fontSize(9).font("Helvetica-Bold").text(h, cx + 4, y + 6, { width: cols[i] });
        cx += cols[i];
      });
      y += 22;

      trend.slice(0, 12).forEach((row, ri) => {
        if (y > 700) { doc.addPage(); y = 60; }
        if (ri % 2 === 0) {
          doc.rect(40, y, pageW - 80, 20).fillColor(LIGHT_GRAY).fill();
        }
        cx = 40;
        const rowData = [
          row.month || "",
          fmt(row.revenue || 0),
          fmt(row.expenses || 0),
          fmt((row.revenue || 0) - (row.expenses || 0)),
          String(row.orders || 0),
        ];
        rowData.forEach((v, i) => {
          const color =
            i === 3
              ? (row.revenue || 0) - (row.expenses || 0) >= 0 ? SUCCESS : DANGER
              : "#2D3748";
          doc.fillColor(color).fontSize(9).font("Helvetica").text(v, cx + 4, y + 4, { width: cols[i] });
          cx += cols[i];
        });
        y += 20;
      });
      y += 12;
    }
  }

  // ── EXPENSE CATEGORIES ────────────────────────────────────────
  if ((type === "monthly" || type === "expense") && Array.isArray(data.expenseByCategory) && data.expenseByCategory.length > 0) {
    if (y > 620) { doc.addPage(); y = 60; }
    doc.fillColor(BRAND_DARK).fontSize(13).font("Helvetica-Bold").text("Expense by Category", 40, y);
    y += 20;
    hline(doc, y); y += 12;

    const catCols = [200, 120, 120];
    const catHeaders = ["Category", "Total Spent", "% of Expenses"];
    let cx = 40;
    doc.rect(40, y, pageW - 80, 22).fillColor("#EDF2F7").fill();
    catHeaders.forEach((h, i) => {
      doc.fillColor(BRAND_DARK).fontSize(9).font("Helvetica-Bold").text(h, cx + 4, y + 6, { width: catCols[i] });
      cx += catCols[i];
    });
    y += 22;

    data.expenseByCategory.slice(0, 10).forEach((cat, ri) => {
      if (y > 700) { doc.addPage(); y = 60; }
      if (ri % 2 === 0) doc.rect(40, y, pageW - 80, 20).fillColor(LIGHT_GRAY).fill();
      cx = 40;
      const pct = data.totalExpenses > 0 ? `${((cat.total / data.totalExpenses) * 100).toFixed(1)}%` : "0%";
      [cat.category || "—", fmt(cat.total), pct].forEach((v, i) => {
        doc.fillColor("#2D3748").fontSize(9).font("Helvetica").text(v, cx + 4, y + 4, { width: catCols[i] });
        cx += catCols[i];
      });
      y += 20;
    });
    y += 12;
  }

  // ── PRODUCT PERFORMANCE ───────────────────────────────────────
  if ((type === "monthly" || type === "product") && Array.isArray(data.topProducts) && data.topProducts.length > 0) {
    if (y > 620) { doc.addPage(); y = 60; }
    doc.fillColor(BRAND_DARK).fontSize(13).font("Helvetica-Bold").text("Product Performance", 40, y);
    y += 20;
    hline(doc, y); y += 12;

    const pCols = [180, 90, 110, 90, 90];
    const pHeaders = ["Product", "Units Sold", "Revenue", "Refunds", "Net"];
    let cx = 40;
    doc.rect(40, y, pageW - 80, 22).fillColor("#EDF2F7").fill();
    pHeaders.forEach((h, i) => {
      doc.fillColor(BRAND_DARK).fontSize(9).font("Helvetica-Bold").text(h, cx + 4, y + 6, { width: pCols[i] });
      cx += pCols[i];
    });
    y += 22;

    data.topProducts.slice(0, 10).forEach((p, ri) => {
      if (y > 700) { doc.addPage(); y = 60; }
      if (ri % 2 === 0) doc.rect(40, y, pageW - 80, 20).fillColor(LIGHT_GRAY).fill();
      cx = 40;
      const net = (p.revenue || 0) - (p.refunds || 0);
      [p.name || "—", String(p.qty || 0), fmt(p.revenue), fmt(p.refunds || 0), fmt(net)].forEach((v, i) => {
        const color = i === 4 ? (net >= 0 ? SUCCESS : DANGER) : "#2D3748";
        doc.fillColor(color).fontSize(9).font("Helvetica").text(v, cx + 4, y + 4, { width: pCols[i] });
        cx += pCols[i];
      });
      y += 20;
    });
    y += 12;
  }

  // ── REFUND SECTION ────────────────────────────────────────────
  if (type === "refund") {
    if (y > 620) { doc.addPage(); y = 60; }
    doc.fillColor(BRAND_DARK).fontSize(13).font("Helvetica-Bold").text("Refund Impact Analysis", 40, y);
    y += 20;
    hline(doc, y); y += 12;
    const refundItems = [
      ["Total Refunded Orders", String(data.refundedOrders || 0)],
      ["Total Refund Value", fmt(data.refundLoss || 0)],
      ["Refund Rate", `${data.refundRate || 0}%`],
      ["Most Refunded Product", data.mostRefundedProduct?.name || "—"],
    ];
    refundItems.forEach(([label, value], ri) => {
      if (ri % 2 === 0) doc.rect(40, y, pageW - 80, 22).fillColor(LIGHT_GRAY).fill();
      doc.fillColor(GRAY).fontSize(10).font("Helvetica").text(label, 50, y + 5);
      doc.fillColor(BRAND_DARK).fontSize(10).font("Helvetica-Bold").text(value, 300, y + 5);
      y += 22;
    });
    y += 12;
  }

  // ── FOOTER ────────────────────────────────────────────────────
  const totalPages = doc.bufferedPageRange().count;
  for (let i = 0; i < totalPages; i++) {
    doc.switchToPage(i);
    const fY = doc.page.height - 40;
    hline(doc, fY - 5, "#E2E8F0");
    doc
      .fillColor(GRAY)
      .fontSize(8)
      .font("Helvetica")
      .text("SWAG Clothing — Confidential Finance Report", 40, fY, { align: "left" })
      .text(`Page ${i + 1} of ${totalPages}`, 40, fY, { align: "right", width: pageW - 80 });
  }

  doc.end();
};

module.exports = { generateFinancePdf };
