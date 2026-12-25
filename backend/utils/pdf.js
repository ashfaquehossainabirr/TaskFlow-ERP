const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const Setting = require('../models/Setting');

const INK = '#1a2028';
const MUTED = '#6b7280';
const LINE = '#e2e5ea';
const ACCENT = '#0e7c86';

function money(value) {
  return `$${(Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function bdt(value) {
  return `Tk ${(Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Public page opened when someone scans the QR code printed on every document.
function confidentialNoticeUrl() {
  const base = (process.env.PUBLIC_APP_URL || process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/+$/, '');
  return `${base}/confidential`;
}

const QR_SIZE = 72;
const PAGE_BOTTOM_MARGIN = 110; // leaves room below the content for the QR code and its label

// "Scan Here" label + QR code in the bottom-right corner, inside the bottom margin so they never overlap content.
function drawQr(doc) {
  const x = doc.page.width - 50 - QR_SIZE;
  const y = doc.page.height - 18 - QR_SIZE;
  const prevX = doc.x;
  const prevY = doc.y;
  const prevBottom = doc.page.margins.bottom;
  const prevFont = doc._font;
  const prevSize = doc._fontSize;
  const prevFill = doc._fillColor;

  doc.page.margins.bottom = 0; // text drawn in the margin must not trigger a new page
  doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(8).text('Scan Here', x, y - 12, { width: QR_SIZE, align: 'center', lineBreak: false });
  doc.page.margins.bottom = prevBottom;

  doc.image(doc._qrBuffer, x, y, { width: QR_SIZE, height: QR_SIZE });
  if (prevFont?.name) doc.font(prevFont.name);
  if (prevSize) doc.fontSize(prevSize);
  if (prevFill) doc.fillColor(...prevFill);
  doc.x = prevX;
  doc.y = prevY;
}

async function newDocument() {
  const [brandName, qrBuffer] = await Promise.all([
    Setting.getBrandName(),
    QRCode.toBuffer(confidentialNoticeUrl(), { type: 'png', margin: 1, width: 240, errorCorrectionLevel: 'M' }),
  ]);
  const doc = new PDFDocument({ size: 'A4', margins: { top: 50, left: 50, right: 50, bottom: PAGE_BOTTOM_MARGIN } });
  doc._brandName = brandName;
  doc._qrBuffer = qrBuffer;
  drawQr(doc);
  doc.on('pageAdded', () => drawQr(doc));
  return doc;
}

function streamPdf(res, doc, filename) {
  res.setHeader('Content-Type', 'application/pdf');
  // Header values must be plain ASCII: send a safe fallback plus the real name (RFC 5987).
  const fallback = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\/]/g, '_');
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  res.setHeader('Content-Disposition', `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`);
  doc.pipe(res);
}

// Brand header row shared by every document type.
function drawBrandHeader(doc, docType, docSubtitle) {
  doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(18).text(doc._brandName || Setting.DEFAULT_BRAND_NAME, 50, 50, { width: 300, height: 24, ellipsis: true });
  doc.fillColor(MUTED).font('Helvetica').fontSize(9).text('Developed by Ashfaque Hossain Abir', 50, 72);

  doc.fillColor(INK).font('Helvetica-Bold').fontSize(20).text(docType, 0, 50, { align: 'right' });
  if (docSubtitle) {
    doc.fillColor(MUTED).font('Helvetica').fontSize(10).text(docSubtitle, 0, 74, { align: 'right' });
  }

  doc
    .moveTo(50, 100)
    .lineTo(545, 100)
    .strokeColor(LINE)
    .lineWidth(1)
    .stroke();
  doc.moveDown();
  doc.y = 114;
}

function labelValue(doc, x, y, label, value, opts = {}) {
  doc.fillColor(MUTED).font('Helvetica').fontSize(8.5).text(label.toUpperCase(), x, y, { characterSpacing: 0.4 });
  doc
    .fillColor(INK)
    .font(opts.bold ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(opts.size || 11)
    .text(value || '—', x, y + 12, { width: opts.width || 240 });
}

function drawTableHeader(doc, x, y, columns) {
  doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(8.5);
  columns.forEach((col) => {
    doc.text(col.label.toUpperCase(), x + col.x, y, { width: col.width, align: col.align || 'left', characterSpacing: 0.3 });
  });
  doc
    .moveTo(x, y + 16)
    .lineTo(x + columns.reduce((sum, c) => Math.max(sum, c.x + c.width), 0), y + 16)
    .strokeColor(LINE)
    .lineWidth(1)
    .stroke();
}

// Lowest point content may reach on the current page (the QR code sits below it).
function contentBottom(doc) {
  return doc.page.height - doc.page.margins.bottom;
}

function tableRowHeight(doc, columns, values, size = 10.5) {
  doc.font('Helvetica').fontSize(size);
  return Math.max(...columns.map((col, i) => doc.heightOfString(String(values[i] ?? ''), { width: col.width })));
}

function drawNotes(doc, x, startY, notes) {
  let y = startY;
  if (y + 40 > contentBottom(doc)) {
    doc.addPage();
    y = 60;
  }
  doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(8.5).text('NOTES', x, y);
  doc.fillColor(INK).font('Helvetica').fontSize(10).text(notes, x, y + 14, { width: 495 });
}

function drawTableRow(doc, x, y, columns, values, opts = {}) {
  doc.fillColor(opts.color || INK).font(opts.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(opts.size || 10.5);
  columns.forEach((col, i) => {
    doc.text(String(values[i] ?? ''), x + col.x, y, { width: col.width, align: col.align || 'left' });
  });
}

module.exports = {
  newDocument,
  streamPdf,
  drawBrandHeader,
  labelValue,
  drawTableHeader,
  drawTableRow,
  tableRowHeight,
  contentBottom,
  drawNotes,
  money,
  bdt,
  INK,
  MUTED,
  LINE,
  ACCENT,
};
