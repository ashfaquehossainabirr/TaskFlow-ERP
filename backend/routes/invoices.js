const express = require('express');
const Invoice = require('../models/Invoice');
const Client = require('../models/Client');
const { protect, authorize } = require('../middleware/auth');
const { newDocument, streamPdf, drawBrandHeader, labelValue, drawTableHeader, drawTableRow, tableRowHeight, contentBottom, drawNotes, money } = require('../utils/pdf');
const { formatDay, currentMonthKey, monthKeyOf } = require('../utils/dates');
const { sendError } = require('../utils/sendError');
const router = express.Router();

router.use(protect);
router.use(authorize('admin'));

async function generateInvoiceNumber() {
  const prefix = `INV-${currentMonthKey().slice(0, 4)}-`;
  // Highest number used so far this year. Compared as numbers, so INV-2026-10000 comes after 9999.
  const existing = await Invoice.find({ invoiceNumber: new RegExp(`^${prefix}\\d+$`) }).select('invoiceNumber').lean();
  const highest = existing.reduce((max, inv) => Math.max(max, Number(inv.invoiceNumber.slice(prefix.length))), 0);
  return `${prefix}${String(highest + 1).padStart(4, '0')}`;
}

// Two invoices created at the same moment can pick the same number: try again with the next one.
async function createWithNextNumber(fields, attempts = 3) {
  try {
    return await Invoice.create({ ...fields, invoiceNumber: await generateInvoiceNumber() });
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.invoiceNumber && attempts > 1) return createWithNextNumber(fields, attempts - 1);
    throw err;
  }
}

router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.client) filter.client = req.query.client;
    const invoices = await Invoice.find(filter)
      .populate('client', 'name company email')
      .populate('project', 'name')
      .sort({ createdAt: -1 });
    res.json(invoices);
  } catch (err) {
    sendError(res, err, 'Failed to fetch invoices');
  }
});

router.get('/stats', async (req, res) => {
  try {
    const invoices = await Invoice.find();
    const month = currentMonthKey();
    let outstanding = 0;
    let paidThisMonth = 0;
    let overdueCount = 0;
    invoices.forEach((inv) => {
      if (inv.isOverdue) overdueCount += 1;
      if (Invoice.OUTSTANDING_STATUSES.includes(inv.status)) outstanding += inv.total;
      if (inv.status === 'paid' && inv.paidDate && monthKeyOf(inv.paidDate) === month) paidThisMonth += inv.total;
    });
    res.json({
      totalInvoices: invoices.length,
      outstanding,
      paidThisMonth,
      overdueCount,
    });
  } catch (err) {
    sendError(res, err, 'Failed to fetch invoice stats');
  }
});

router.get('/:id', async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id).populate('client', 'name company email phone address').populate('project', 'name');
    if (!invoice) return res.status(404).json({ message: 'Invoice not found' });
    res.json(invoice);
  } catch (err) {
    sendError(res, err, 'Failed to fetch invoice');
  }
});

router.get('/:id/pdf', async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate('client', 'name company email phone address')
      .populate('project', 'name');
    if (!invoice) return res.status(404).json({ message: 'Invoice not found' });

    const doc = await newDocument();
    streamPdf(res, doc, `${invoice.invoiceNumber}.pdf`);

    drawBrandHeader(doc, 'INVOICE', invoice.invoiceNumber);

    const infoY = 130;
    labelValue(doc, 50, infoY, 'Bill To', invoice.client?.company || invoice.client?.name || 'Client', { bold: true });
    if (invoice.client?.name && invoice.client?.company) {
      doc.fillColor('#6b7280').font('Helvetica').fontSize(9.5).text(invoice.client.name, 50, infoY + 26);
    }
    if (invoice.client?.email) {
      doc.fillColor('#6b7280').font('Helvetica').fontSize(9.5).text(invoice.client.email, 50, doc.y + 2);
    }
    if (invoice.client?.address) {
      doc.fillColor('#6b7280').font('Helvetica').fontSize(9.5).text(invoice.client.address, 50, doc.y + 2, { width: 240 });
    }

    const billToBottom = doc.y;

    labelValue(doc, 330, infoY, 'Status', invoice.status.toUpperCase(), { width: 100 });
    labelValue(doc, 430, infoY, 'Issue Date', formatDay(invoice.issueDate), { width: 115 });
    labelValue(doc, 330, infoY + 46, 'Due Date', formatDay(invoice.dueDate), { width: 100 });
    if (invoice.project?.name) {
      labelValue(doc, 430, infoY + 46, 'Project', invoice.project.name, { width: 115 });
    }

    const tableX = 50;
    const columns = [
      { key: 'description', label: 'Description', x: 0, width: 230 },
      { key: 'quantity', label: 'Qty', x: 230, width: 60, align: 'right' },
      { key: 'rate', label: 'Rate', x: 290, width: 90, align: 'right' },
      { key: 'amount', label: 'Amount', x: 380, width: 115, align: 'right' },
    ];
    // Start below the longer of the two info columns (a long address or project name can wrap).
    let y = Math.max(infoY + 100, billToBottom + 18, doc.y + 18);
    drawTableHeader(doc, tableX, y, columns);
    y += 24;

    invoice.items.forEach((item, idx) => {
      const values = [item.description, item.quantity, money(item.rate), money(item.quantity * item.rate)];
      const rowHeight = tableRowHeight(doc, columns, values);
      if (y + rowHeight > contentBottom(doc)) {
        doc.addPage();
        y = 60;
        drawTableHeader(doc, tableX, y, columns);
        y += 24;
      }
      if (idx % 2 === 1) {
        doc.rect(tableX, y - 6, 495, rowHeight + 8).fill('#f7f8fa');
      }
      drawTableRow(doc, tableX, y, columns, values);
      y += rowHeight + 10;
    });

    // Keep the totals together on one page.
    if (y + 120 > contentBottom(doc)) {
      doc.addPage();
      y = 60;
    }
    y += 10;
    doc.moveTo(tableX, y).lineTo(545, y).strokeColor('#e2e5ea').lineWidth(1).stroke();
    y += 14;

    const totalsX = 305;
    const totalsWidth = 240;
    const totalRow = (label, value, opts = {}) => {
      doc.fillColor(opts.bold ? '#1a2028' : '#6b7280').font(opts.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(opts.bold ? 12 : 10);
      doc.text(label, totalsX, y, { width: 100 });
      doc.text(value, totalsX + 100, y, { width: totalsWidth - 100, align: 'right' });
      y += opts.bold ? 22 : 18;
    };
    totalRow('Subtotal', money(invoice.subtotal));
    if (invoice.taxPercent > 0) totalRow(`Tax (${invoice.taxPercent}%)`, money(invoice.taxAmount));
    if (invoice.discount > 0) totalRow('Discount', `-${money(invoice.discount)}`);
    y += 4;
    doc.moveTo(totalsX, y - 4).lineTo(totalsX + totalsWidth, y - 4).strokeColor('#e2e5ea').stroke();
    totalRow('Total Due', money(invoice.total), { bold: true });

    if (invoice.notes) drawNotes(doc, tableX, y + 20, invoice.notes);

    doc.end();
  } catch (err) {
    sendError(res, err, 'Failed to generate invoice PDF');
  }
});

router.post('/', async (req, res) => {
  try {
    const { client, project, items, taxPercent, discount, status, issueDate, dueDate, notes } = req.body;
    if (!client) return res.status(400).json({ message: 'Client is required' });
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'At least one line item is required' });
    }
    if (!dueDate) return res.status(400).json({ message: 'Due date is required' });
    const clientExists = await Client.findById(client);
    if (!clientExists) return res.status(404).json({ message: 'Client not found' });
    const resolvedStatus = Invoice.STATUS_VALUES.includes(status) ? status : 'draft';
    const invoice = await createWithNextNumber({
      client,
      project: project || null,
      items,
      taxPercent: taxPercent || 0,
      discount: discount || 0,
      status: resolvedStatus,
      paidDate: resolvedStatus === 'paid' ? new Date() : null,
      issueDate: issueDate || Date.now(),
      dueDate,
      notes: notes || '',
      createdBy: req.user._id,
    });
    const populated = await invoice.populate([
      { path: 'client', select: 'name company email' },
      { path: 'project', select: 'name' },
    ]);
    res.status(201).json(populated);
  } catch (err) {
    sendError(res, err, 'Failed to create invoice');
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { client, project, items, taxPercent, discount, status, issueDate, dueDate, notes } = req.body;
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ message: 'Invoice not found' });
    if (client !== undefined) invoice.client = client;
    if (project !== undefined) invoice.project = project || null;
    if (items !== undefined) invoice.items = items;
    if (taxPercent !== undefined) invoice.taxPercent = taxPercent || 0;
    if (discount !== undefined) invoice.discount = discount || 0;
    if (issueDate !== undefined) invoice.issueDate = issueDate;
    if (dueDate !== undefined) invoice.dueDate = dueDate;
    if (notes !== undefined) invoice.notes = notes;
    if (status !== undefined && Invoice.STATUS_VALUES.includes(status)) {
      invoice.status = status;
      if (status === 'paid' && !invoice.paidDate) invoice.paidDate = new Date();
      if (status !== 'paid') invoice.paidDate = null;
    }
    await invoice.save();
    const populated = await invoice.populate([
      { path: 'client', select: 'name company email' },
      { path: 'project', select: 'name' },
    ]);
    res.json(populated);
  } catch (err) {
    sendError(res, err, 'Failed to update invoice');
  }
});

router.patch('/:id/mark-paid', async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ message: 'Invoice not found' });
    invoice.status = 'paid';
    if (!invoice.paidDate) invoice.paidDate = new Date();
    await invoice.save();
    res.json(invoice);
  } catch (err) {
    sendError(res, err, 'Failed to mark invoice as paid');
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const invoice = await Invoice.findByIdAndDelete(req.params.id);
    if (!invoice) return res.status(404).json({ message: 'Invoice not found' });
    res.json({ message: 'Invoice deleted successfully' });
  } catch (err) {
    sendError(res, err, 'Failed to delete invoice');
  }
});

module.exports = router;
