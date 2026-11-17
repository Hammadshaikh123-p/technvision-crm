
import { Router } from 'express';
import mongoose from 'mongoose';
import Invoice from '../models/Invoice.js';
import Client from '../models/Client.js';
import Project from '../models/Project.js';
import { requireAuth } from '../middleware/auth.js';


const router = Router();

router.use(requireAuth);

// Only Admin can access invoices and payments
function requireAdmin(req, res, next) {
  if (req.auth.role !== 'admin') {
    return res.status(403).json({
      message: 'Access denied. Admin permission required.'
    });
  }

  next();
}

router.use(requireAdmin);


const currencies = [
  'PKR', 'USD', 'GBP', 'EUR',
  'AED', 'SAR', 'CAD', 'AUD'
];

const methods = [
  'cash', 'bank_transfer', 'card', 'paypal', 'other'
];

const round = n => Math.round((n + Number.EPSILON) * 100) / 100;

function calculate(data) {
  if (!Array.isArray(data.items) || !data.items.length) {
    throw new Error('At least one invoice item is required');
  }

  const items = data.items.map(item => {
    const description = String(item.description || '').trim();
    const quantity = Number(item.quantity);
    const rate = Number(item.rate);

    if (
      !description ||
      !Number.isFinite(quantity) || quantity <= 0 ||
      !Number.isFinite(rate) || rate < 0
    ) {
      throw new Error('Invalid invoice item');
    }

    return {
      description,
      quantity,
      rate,
      amount: round(quantity * rate)
    };
  });

  const subtotal = round(
    items.reduce((sum, item) => sum + item.amount, 0)
  );

  const discount = Number(data.discount ?? 0);
  const taxRate = Number(data.taxRate ?? 0);

  if (
    !Number.isFinite(discount) ||
    discount < 0 ||
    discount > subtotal ||
    !Number.isFinite(taxRate) ||
    taxRate < 0 ||
    taxRate > 100
  ) {
    throw new Error('Invalid discount or tax rate');
  }

  const taxAmount = round((subtotal - discount) * taxRate / 100);
  const total = round(subtotal - discount + taxAmount);

  return { items, subtotal, discount, taxRate, taxAmount, total };
}

function paymentSummary(total, payments, dueDate) {
  const amountPaid = round(
    payments.reduce((sum, p) => sum + Number(p.amount), 0)
  );

  const balanceDue = round(Math.max(0, total - amountPaid));

  let status = 'unpaid';

  if (balanceDue <= 0) {
    status = 'paid';
  } else if (new Date(dueDate) < new Date()) {
    status = 'overdue';
  } else if (amountPaid > 0) {
    status = 'partially_paid';
  }

  return { amountPaid, balanceDue, status };
}

async function checkRelations(data, organizationId) {
  if (!mongoose.isValidObjectId(data.clientId)) {
    throw new Error('Valid client is required');
  }

  const client = await Client.exists({
    _id: data.clientId,
    organizationId
  });

  if (!client) throw new Error('Client not found');

  if (data.projectId) {
    if (!mongoose.isValidObjectId(data.projectId)) {
      throw new Error('Invalid project');
    }

    const project = await Project.findOne({
      _id: data.projectId,
      organizationId,
      deletedAt: null
    });

    if (!project) throw new Error('Project not found');

    if (String(project.clientId) !== String(data.clientId)) {
      throw new Error('Project does not belong to selected client');
    }
  }
}

function validDate(value) {
  return value && !Number.isNaN(new Date(value).getTime());
}

function sendError(res, error) {
  if (error.code === 11000) {
    return res.status(409).json({
      message: 'Invoice number already exists'
    });
  }

  return res.status(400).json({
    message: error.message || 'Invalid invoice data'
  });
}

// GET invoices
router.get('/', async (req, res, next) => {
  try {
    const filter = {
      organizationId: req.auth.organizationId,
      deletedAt: null
    };

    const invoices = await Invoice.find(filter)
      .populate('clientId', 'name company')
      .populate('projectId', 'projectName')
      .sort({ createdAt: -1 });

    res.json(invoices);
  } catch (error) {
    next(error);
  }
});

// POST create invoice
router.post('/', async (req, res) => {
  try {
    const data = req.body;
    const organizationId = req.auth.organizationId;

    await checkRelations(data, organizationId);

    if (!validDate(data.dueDate)) {
      throw new Error('Valid due date is required');
    }

    if (data.issueDate && !validDate(data.issueDate)) {
      throw new Error('Invalid issue date');
    }

    const currency = data.currency || 'PKR';

    if (!currencies.includes(currency)) {
      throw new Error('Invalid currency');
    }

    const totals = calculate(data);

    const invoiceNumber =
      'INV-' + new mongoose.Types.ObjectId().toString()
        .slice(-10).toUpperCase();

    const summary = paymentSummary(
      totals.total,
      [],
      data.dueDate
    );

    const invoice = await Invoice.create({
      organizationId,
      invoiceNumber,
      clientId: data.clientId,
      projectId: data.projectId || null,
      issueDate: data.issueDate || new Date(),
      dueDate: data.dueDate,
      currency,
      ...totals,
      ...summary,
      payments: [],
      notes: String(data.notes || '')
    });

    res.status(201).json(invoice);
  } catch (error) {
    sendError(res, error);
  }
});

// PATCH update invoice
router.patch('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new Error('Invalid invoice ID');
    }

    const invoice = await Invoice.findOne({
      _id: req.params.id,
      organizationId: req.auth.organizationId,
      deletedAt: null
    });

    if (!invoice) {
      return res.status(404).json({
        message: 'Invoice not found'
      });
    }

    const data = req.body;

    const clientId = data.clientId ?? invoice.clientId;
    const projectId = data.projectId !== undefined
      ? data.projectId
      : invoice.projectId;

    await checkRelations(
      { clientId, projectId },
      req.auth.organizationId
    );

    const dueDate = data.dueDate ?? invoice.dueDate;
    const issueDate = data.issueDate ?? invoice.issueDate;
    const currency = data.currency ?? invoice.currency;

    if (!validDate(dueDate) || !validDate(issueDate)) {
      throw new Error('Invalid invoice dates');
    }

    if (!currencies.includes(currency)) {
      throw new Error('Invalid currency');
    }

    const totals = calculate({
      items: data.items ?? invoice.items,
      discount: data.discount ?? invoice.discount,
      taxRate: data.taxRate ?? invoice.taxRate
    });

    const summary = paymentSummary(
      totals.total,
      invoice.payments,
      dueDate
    );

    if (summary.amountPaid > totals.total) {
      throw new Error('Invoice total cannot be below payments received');
    }

    Object.assign(invoice, {
      clientId,
      projectId: projectId || null,
      dueDate,
      issueDate,
      currency,
      ...totals,
      ...summary,
      notes: data.notes !== undefined
        ? String(data.notes)
        : invoice.notes
    });

    await invoice.save();
    res.json(invoice);
  } catch (error) {
    sendError(res, error);
  }
});

// POST record payment
router.post('/:id/payments', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new Error('Invalid invoice ID');
    }

    const invoice = await Invoice.findOne({
      _id: req.params.id,
      organizationId: req.auth.organizationId,
      deletedAt: null
    });

    if (!invoice) {
      return res.status(404).json({
        message: 'Invoice not found'
      });
    }

    const amount = Number(req.body.amount);
    const method = req.body.method || 'bank_transfer';

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Valid payment amount is required');
    }

    if (!methods.includes(method)) {
      throw new Error('Invalid payment method');
    }

    if (round(amount) > round(invoice.balanceDue)) {
      throw new Error('Payment exceeds remaining balance');
    }

    const paymentDate = req.body.paymentDate || new Date();

    if (!validDate(paymentDate)) {
      throw new Error('Invalid payment date');
    }

    invoice.payments.push({
      amount: round(amount),
      paymentDate,
      method,
      reference: String(req.body.reference || ''),
      notes: String(req.body.notes || '')
    });

    Object.assign(
      invoice,
      paymentSummary(
        invoice.total,
        invoice.payments,
        invoice.dueDate
      )
    );

    await invoice.save();
    res.json(invoice);
  } catch (error) {
    sendError(res, error);
  }
});

// DELETE invoice (soft delete)
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid invoice ID'
      });
    }

    const invoice = await Invoice.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth.organizationId,
        deletedAt: null
      },
      { $set: { deletedAt: new Date() } },
      { new: true }
    );

    if (!invoice) {
      return res.status(404).json({
        message: 'Invoice not found'
      });
    }

    res.json({ message: 'Invoice deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;
