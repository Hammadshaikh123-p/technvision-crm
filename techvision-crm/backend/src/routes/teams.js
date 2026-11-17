
import { Router } from 'express';
import mongoose from 'mongoose';
import Team from '../models/Team.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// Only admins can manage teams
router.use((req, res, next) => {
  if (req.auth.role !== 'admin') {
    return res.status(403).json({
      message: 'Admin permission required'
    });
  }
  next();
});

async function validateMembers(organizationId, teamLeadId, memberIds) {
  if (!Array.isArray(memberIds)) {
    return 'Members must be an array';
  }

  const ids = [...memberIds];

  if (teamLeadId) ids.push(teamLeadId);

  if (!ids.every(id => mongoose.isValidObjectId(id))) {
    return 'Invalid user ID';
  }

  const uniqueIds = [...new Set(ids.map(String))];

  if (!uniqueIds.length) return null;

  const count = await User.countDocuments({
    _id: { $in: uniqueIds },
    organizationId
  });

  return count === uniqueIds.length
    ? null
    : 'One or more users do not belong to this organization';
}

// GET /api/teams
router.get('/', async (req, res, next) => {
  try {
    const teams = await Team.find({
      organizationId: req.auth.organizationId,
      deletedAt: null
    })
      .populate('teamLeadId', 'name email role')
      .populate('memberIds', 'name email role')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json(teams);
  } catch (error) {
    next(error);
  }
});

// POST /api/teams
router.post('/', async (req, res, next) => {
  try {
    const {
      name,
      description = '',
      teamLeadId = null,
      memberIds = []
    } = req.body;

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({
        message: 'Team name is required'
      });
    }

    const error = await validateMembers(
      req.auth.organizationId,
      teamLeadId,
      memberIds
    );

    if (error) {
      return res.status(400).json({ message: error });
    }

    const team = await Team.create({
      organizationId: req.auth.organizationId,
      name: name.trim(),
      description,
      teamLeadId: teamLeadId || null,
      memberIds: [...new Set(memberIds.map(String))]
    });

    res.status(201).json(team);
  } catch (error) {
    next(error);
  }
});

// PATCH /api/teams/:id
router.patch('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid team ID'
      });
    }

    const team = await Team.findOne({
      _id: req.params.id,
      organizationId: req.auth.organizationId,
      deletedAt: null
    });

    if (!team) {
      return res.status(404).json({
        message: 'Team not found'
      });
    }

    const allowed = [
      'name',
      'description',
      'teamLeadId',
      'memberIds',
      'isActive'
    ];

    const updates = {};

    for (const key of allowed) {
      if (Object.hasOwn(req.body, key)) {
        updates[key] = req.body[key];
      }
    }

    if (
      updates.name !== undefined &&
      (typeof updates.name !== 'string' || !updates.name.trim())
    ) {
      return res.status(400).json({
        message: 'Valid team name required'
      });
    }

    const teamLeadId = Object.hasOwn(updates, 'teamLeadId')
      ? updates.teamLeadId
      : team.teamLeadId;

    const memberIds = Object.hasOwn(updates, 'memberIds')
      ? updates.memberIds
      : team.memberIds;

    const error = await validateMembers(
      req.auth.organizationId,
      teamLeadId,
      memberIds
    );

    if (error) {
      return res.status(400).json({ message: error });
    }

    if (updates.name) updates.name = updates.name.trim();

    if (updates.memberIds) {
      updates.memberIds = [
        ...new Set(updates.memberIds.map(String))
      ];
    }

    Object.assign(team, updates);

    await team.save();

    res.json(team);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/teams/:id (soft delete)
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid team ID'
      });
    }

    const team = await Team.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth.organizationId,
        deletedAt: null
      },
      {
        $set: {
          deletedAt: new Date(),
          isActive: false
        }
      },
      { new: true }
    );

    if (!team) {
      return res.status(404).json({
        message: 'Team not found'
      });
    }

    res.json({
      message: 'Team deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
