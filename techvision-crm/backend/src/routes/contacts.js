
import { Router } from 'express';
import mongoose from 'mongoose';
import Contact from '../models/Contact.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

const allowedFields = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'company',
  'jobTitle',
  'notes',
  'status'
];

function validateContact(data) {
  if (
    typeof data.firstName !== 'string' ||
    !data.firstName.trim()
  ) {
    return 'First name is required';
  }

  if (
    data.email &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
  ) {
    return 'Invalid email address';
  }

  if (
    data.status &&
    !['active', 'inactive'].includes(data.status)
  ) {
    return 'Invalid contact status';
  }

  return null;
}

// GET /api/contacts
router.get('/', async (req, res, next) => {
  try {
    const {
      search = '',
      status = ''
    } = req.query;

    const filter = {
      organizationId: req.auth.organizationId,
      deletedAt: null
    };

    if (status) {
      if (!['active', 'inactive'].includes(status)) {
        return res.status(400).json({
          message: 'Invalid status filter'
        });
      }

      filter.status = status;
    }

    if (search && typeof search === 'string') {
      const safeSearch = search
        .trim()
        .slice(0, 100)
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      filter.$or = [
        { firstName: { $regex: safeSearch, $options: 'i' } },
        { lastName: { $regex: safeSearch, $options: 'i' } },
        { email: { $regex: safeSearch, $options: 'i' } },
        { company: { $regex: safeSearch, $options: 'i' } },
        { phone: { $regex: safeSearch, $options: 'i' } }
      ];
    }

    const contacts = await Contact.find(filter)
      .sort({ createdAt: -1 })
      .limit(200);

    res.json(contacts);
  } catch (error) {
    next(error);
  }
});

// GET /api/contacts/:id
router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid contact ID'
      });
    }

    const contact = await Contact.findOne({
      _id: req.params.id,
      organizationId: req.auth.organizationId,
      deletedAt: null
    });

    if (!contact) {
      return res.status(404).json({
        message: 'Contact not found'
      });
    }

    res.json(contact);
  } catch (error) {
    next(error);
  }
});

// POST /api/contacts
router.post('/', async (req, res, next) => {
  try {
    const payload = {};

    for (const field of allowedFields) {
      if (Object.hasOwn(req.body, field)) {
        payload[field] = req.body[field];
      }
    }

    const error = validateContact(payload);

    if (error) {
      return res.status(400).json({
        message: error
      });
    }

    const contact = await Contact.create({
      ...payload,
      organizationId: req.auth.organizationId
    });

    res.status(201).json(contact);
  } catch (error) {
    next(error);
  }
});

// PATCH /api/contacts/:id
router.patch('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid contact ID'
      });
    }

    const contact = await Contact.findOne({
      _id: req.params.id,
      organizationId: req.auth.organizationId,
      deletedAt: null
    });

    if (!contact) {
      return res.status(404).json({
        message: 'Contact not found'
      });
    }

    const updates = {};

    for (const field of allowedFields) {
      if (Object.hasOwn(req.body, field)) {
        updates[field] = req.body[field];
      }
    }

    const merged = {
      ...contact.toObject(),
      ...updates
    };

    const error = validateContact(merged);

    if (error) {
      return res.status(400).json({
        message: error
      });
    }

    Object.assign(contact, updates);

    await contact.save();

    res.json(contact);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/contacts/:id
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid contact ID'
      });
    }

    const contact = await Contact.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth.organizationId,
        deletedAt: null
      },
      {
        $set: {
          deletedAt: new Date()
        }
      },
      { new: true }
    );

    if (!contact) {
      return res.status(404).json({
        message: 'Contact not found' 
      });
    }

    res.json({
      message: 'Contact deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
