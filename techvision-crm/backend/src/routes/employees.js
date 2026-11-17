
import { Router } from 'express';
import mongoose from 'mongoose';
import Employee from '../models/Employee.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// Only Admin can access Employee Management
function requireAdmin(req, res, next) {
  if (req.auth.role !== 'admin') {
    return res.status(403).json({
      message: 'Access denied. Admin permission required.'
    });
  }

  next();
}

router.use(requireAdmin);

const departments = [
  'development',
  'design',
  'marketing',
  'sales',
  'management',
  'other'
];

const statuses = ['active', 'inactive'];

const allowedFields = [
  'name',
  'email',
  'phone',
  'department',
  'designation',
  'salary',
  'joiningDate',
  'status'
];

function validateEmployee(data) {
  if (
    data.name !== undefined &&
    (
      typeof data.name !== 'string' ||
      !data.name.trim()
    )
  ) {
    return 'Employee name is required';
  }

  if (
    data.email !== undefined &&
    (
      typeof data.email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())
    )
  ) {
    return 'Valid email is required';
  }

  if (
    data.department !== undefined &&
    !departments.includes(data.department)
  ) {
    return 'Invalid department';
  }

  if (
    data.status !== undefined &&
    !statuses.includes(data.status)
  ) {
    return 'Invalid status';
  }

  if (
    data.salary !== undefined &&
    (
      data.salary === null ||
      data.salary === '' ||
      !Number.isFinite(Number(data.salary)) ||
      Number(data.salary) < 0
    )
  ) {
    return 'Invalid salary';
  }

  if (
    data.joiningDate !== undefined &&
    data.joiningDate !== null &&
    (
      data.joiningDate === '' ||
      Number.isNaN(new Date(data.joiningDate).getTime())
    )
  ) {
    return 'Invalid joining date';
  }

  return null;
}

function pickAllowedFields(body) {
  const data = {};

  for (const key of allowedFields) {
    if (Object.hasOwn(body, key)) {
      data[key] = body[key];
    }
  }

  return data;
}

// GET all employees (Admin only)
router.get('/', async (req, res, next) => {
  try {
    const employees = await Employee.find({
      organizationId: req.auth.organizationId,
      deletedAt: null
    }).sort({ createdAt: -1 });

    res.json(employees);
  } catch (error) {
    next(error);
  }
});

// POST create employee (Admin only)
router.post('/', async (req, res, next) => {
  try {
    const data = pickAllowedFields(req.body);

    const error = validateEmployee(data);

    if (error) {
      return res.status(400).json({
        message: error
      });
    }

    if (!data.name || !data.email) {
      return res.status(400).json({
        message: 'Name and email are required'
      });
    }

    const employee = await Employee.create({
      ...data,
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      organizationId: req.auth.organizationId
    });

    res.status(201).json(employee);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'Employee email already exists'
      });
    }

    next(error);
  }
});

// PATCH update employee (Admin only)
router.patch('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid employee ID'
      });
    }

    const updates = pickAllowedFields(req.body);

    const error = validateEmployee(updates);

    if (error) {
      return res.status(400).json({
        message: error
      });
    }

    if (updates.name !== undefined) {
      updates.name = updates.name.trim();
    }

    if (updates.email !== undefined) {
      updates.email = updates.email.trim().toLowerCase();
    }

    const employee = await Employee.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth.organizationId,
        deletedAt: null
      },
      {
        $set: updates
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!employee) {
      return res.status(404).json({
        message: 'Employee not found'
      });
    }

    res.json(employee);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'Employee email already exists'
      });
    }

    next(error);
  }
});

// DELETE employee (Soft Delete - Admin only)
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid employee ID'
      });
    }

    const employee = await Employee.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth.organizationId,
        deletedAt: null
      },
      {
        $set: {
          deletedAt: new Date(),
          status: 'inactive'
        }
      },
      {
        new: true
      }
    );

    if (!employee) {
      return res.status(404).json({
        message: 'Employee not found'
      });
    }

    res.json({
      message: 'Employee deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
