
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// GET - Logged-in user profile
router.get('/', async (req, res, next) => {
  try {
    const user = await User.findOne({
      _id: req.auth.userId,
      organizationId: req.auth.organizationId
    }).select('-passwordHash');

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    res.json(user);
  } catch (error) {
    next(error);
  }
});

// PATCH - Update profile details
router.patch('/', async (req, res, next) => {
  try {
    const { name, email, phone, avatarUrl } = req.body;

    const user = await User.findOne({
      _id: req.auth.userId,
      organizationId: req.auth.organizationId
    });

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({
          message: 'Name is required'
        });
      }
      user.name = String(name).trim();
    }

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return res.status(400).json({
          message: 'Please enter a valid email'
        });
      }

      user.email = normalizedEmail;
    }

    if (phone !== undefined) {
      user.phone = String(phone).trim();
    }

    if (avatarUrl !== undefined) {
      user.avatarUrl = String(avatarUrl).trim();
    }

    await user.save();

    res.json({
      message: 'Profile updated successfully',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        role: user.role,
        organizationId: user.organizationId
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'Email already exists in this organization'
      });
    }

    next(error);
  }
});

// PATCH - Change password
router.patch('/password', async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        message: 'All password fields are required'
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        message: 'New password must contain at least 8 characters'
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: 'New passwords do not match'
      });
    }

    const user = await User.findOne({
      _id: req.auth.userId,
      organizationId: req.auth.organizationId
    }).select('+passwordHash');

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    const validPassword = await bcrypt.compare(
      currentPassword,
      user.passwordHash
    );

    if (!validPassword) {
      return res.status(400).json({
        message: 'Current password is incorrect'
      });
    }

    if (await bcrypt.compare(newPassword, user.passwordHash)) {
      return res.status(400).json({
        message: 'New password must be different from current password'
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    res.json({
      message: 'Password changed successfully'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
