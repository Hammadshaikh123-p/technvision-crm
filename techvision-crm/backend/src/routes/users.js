
import { Router } from 'express';
import { createClerkClient } from '@clerk/backend';
import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import User from '../models/User.js';
import Employee from '../models/Employee.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// Only admins can manage and invite users
router.use((req, res, next) =>
  req.auth.role === 'admin'
    ? next()
    : res.status(403).json({
        message: 'Admin access required'
      })
);

// Get all organization users
router.get('/', async (req, res, next) => {
  try {
    const users = await User.find({
      organizationId: req.auth.organizationId
    })
      .select('-passwordHash')
      .sort({ createdAt: -1 });

    res.json(users);
  } catch (error) {
    next(error);
  }
});

// Create user and send Clerk invitation
router.post('/', async (req, res, next) => {
  try {
    const { employeeId, role } = req.body;

    // Allow Admin, Manager and Employee roles
    const allowedRoles = [
      'admin',
      'manager',
      'employee'
    ];

    if (
      !mongoose.isValidObjectId(employeeId) ||
      !allowedRoles.includes(role)
    ) {
      return res.status(400).json({
        message: 'Valid employee and role are required'
      });
    }

    if (!process.env.CLERK_SECRET_KEY) {
      return res.status(503).json({
        message: 'Clerk configuration is missing'
      });
    }

    const employee = await Employee.findOne({
      _id: employeeId,
      organizationId: req.auth.organizationId,
      deletedAt: null,
      status: 'active'
    });

    if (!employee || !employee.email?.trim()) {
      return res.status(404).json({
        message: 'Active employee with email not found'
      });
    }

    const email = employee.email.trim().toLowerCase();

    let user = await User.findOne({
      organizationId: req.auth.organizationId,
      email
    });

    if (user?.clerkUserId) {
      return res.status(409).json({
        message:
          'Employee already has a linked Clerk account'
      });
    }

    // Never change an existing account role silently
    if (user && user.role !== role) {
      return res.status(409).json({
        message:
          `Existing CRM account role is ${user.role}. Update it explicitly before inviting.`
      });
    }

    let created = false;

    if (!user) {
      user = await User.create({
        organizationId: req.auth.organizationId,
        name: employee.name,
        email,
        phone: employee.phone,
        role,
        passwordHash: randomBytes(48).toString('hex')
      });

      created = true;
    }

    try {
      const clerk = createClerkClient({
        secretKey: process.env.CLERK_SECRET_KEY
      });

      await clerk.invitations.createInvitation({
        emailAddress: email,
        ignoreExisting: false,
        publicMetadata: {
          crmUserId: String(user._id),
          crmOrganizationId: String(user.organizationId)
        }
      });

    } catch (error) {
      if (created) {
        await User.deleteOne({
          _id: user._id,
          clerkUserId: { $exists: false }
        });
      }

      console.error('Clerk invitation failed:', error);

      return res.status(502).json({
        message:
          'Clerk invitation failed. Check backend logs.'
      });
    }

    return res.status(201).json({
      message:
        'Clerk invitation sent. Employee must accept it using the invited email.',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'CRM account already exists'
      });
    }

    next(error);
  }
});

export default router;
