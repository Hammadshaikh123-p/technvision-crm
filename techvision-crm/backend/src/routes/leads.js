
import { Router } from 'express';
import mongoose from 'mongoose';
import Lead from '../models/Lead.js';
import { requireAuth } from '../middleware/auth.js';


const router = Router();

router.use(requireAuth);

// Only Admin can manage leads
function requireAdmin(req, res, next) {
  if (req.auth.role !== 'admin') {
    return res.status(403).json({
      message: 'Access denied. Admin permission required.'
    });
  }

  next();
}

router.use(requireAdmin);


// Get all leads with search and filters
router.get('/', async (req, res, next) => {
  try {
    const filter = {
      organizationId: req.auth.organizationId,
      deletedAt: null
    };

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.search) {
      const search = String(req.query.search).slice(0, 100);
      const safe = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      filter.$or = [
        { firstName: { $regex: safe, $options: 'i' } },
        { lastName: { $regex: safe, $options: 'i' } },
        { companyName: { $regex: safe, $options: 'i' } },
        { email: { $regex: safe, $options: 'i' } }
      ];
    }

    const leads = await Lead.find(filter)
      .sort({ createdAt: -1 })
      .limit(100);

    res.json(leads);
  } catch (error) {
    next(error);
  }
});

// Add new lead
router.post('/', async (req, res, next) => {
  try {
    const { firstName, lastName, companyName,
      email, phone, status, rating, source,
      description } = req.body;

    if (typeof firstName !== 'string' || !firstName.trim()) {
      return res.status(400).json({
        message: 'Lead first name is required'
      });
    }

    // Unique identifier for each lead
    const leadCode = `LEAD-${new mongoose.Types.ObjectId().toString()}`;

    const lead = await Lead.create({
      organizationId: req.auth.organizationId,
      leadCode,
      firstName: firstName.trim(),
      lastName,
      companyName,
      email,
      phone,
      status: status || 'new',
      rating: rating || 'warm',
      source: source || 'website',
      description
    });

    res.status(201).json(lead);
  } catch (error) {
    next(error);
  }
});

// Update lead
router.patch('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid lead ID'
      });
    }

    const updates = {};
    const allowed = [
      'firstName', 'lastName', 'companyName',
      'email', 'phone', 'status', 'rating',
      'source', 'description'
    ];

    for (const key of allowed) {
      if (Object.hasOwn(req.body, key)) {
        updates[key] = req.body[key];
      }
    }

    const lead = await Lead.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth.organizationId,
        deletedAt: null
      },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!lead) {
      return res.status(404).json({
        message: 'Lead not found'
      });
    }

    res.json(lead);
  } catch (error) {
    next(error);
  }
});

// Soft delete lead
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid lead ID'
      });
    }

    const lead = await Lead.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth.organizationId,
        deletedAt: null
      },
      { $set: { deletedAt: new Date() } },
      { new: true }
    );

    if (!lead) {
      return res.status(404).json({
        message: 'Lead not found'
      });
    }

    res.json({ message: 'Lead deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;
