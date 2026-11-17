
import { Router } from 'express';
import mongoose from 'mongoose';
import Project from '../models/Project.js';
import Client from '../models/Client.js';
import { requireAuth } from '../middleware/auth.js';


const router = Router();

router.use(requireAuth);

// Only Admin can manage projects
function requireAdmin(req, res, next) {
  if (req.auth.role !== 'admin') {
    return res.status(403).json({
      message: 'Access denied. Admin permission required.'
    });
  }

  next();
}

router.use(requireAdmin);


// GET - All projects
router.get('/', async (req, res, next) => {
  try {
    const filter = {
      organizationId: req.auth.organizationId,
      deletedAt: null
    };

    if (req.query.status) {
      const allowed = [
        'planning', 'in_progress', 'on_hold',
        'completed', 'cancelled'
      ];

      if (!allowed.includes(req.query.status)) {
        return res.status(400).json({
          message: 'Invalid project status'
        });
      }

      filter.status = req.query.status;
    }

    const projects = await Project.find(filter)
      .populate('clientId', 'name company')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json(projects);
  } catch (error) {
    next(error);
  }
});

// POST - Create project
router.post('/', async (req, res, next) => {
  try {
    const {
      projectName, clientId, description,
      projectType, budget, currency,
      startDate, deadline, status, progress
    } = req.body;

    if (
      typeof projectName !== 'string' ||
      !projectName.trim()
    ) {
      return res.status(400).json({
        message: 'Project name is required'
      });
    }

    if (!mongoose.isValidObjectId(clientId)) {
      return res.status(400).json({
        message: 'Valid client is required'
      });
    }

    // Verify client belongs to this organization
    const client = await Client.findOne({
      _id: clientId,
      organizationId: req.auth.organizationId
    });

    if (!client) {
      return res.status(404).json({
        message: 'Client not found'
      });
    }

    const project = await Project.create({
      organizationId: req.auth.organizationId,
      projectName: projectName.trim(),
      clientId,
      description,
      projectType,
      budget,
      currency,
      startDate: startDate || null,
      deadline: deadline || null,
      status,
      progress
    });

    res.status(201).json(project);
  } catch (error) {
    next(error);
  }
});

// PATCH - Update project
router.patch('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid project ID'
      });
    }

    const updates = {};

    const allowed = [
      'projectName', 'clientId', 'description',
      'projectType', 'budget', 'currency',
      'startDate', 'deadline', 'status', 'progress'
    ];

    for (const key of allowed) {
      if (Object.hasOwn(req.body, key)) {
        updates[key] = req.body[key];
      }
    }

    // Validate client on reassignment
    if (Object.hasOwn(updates, 'clientId')) {
      if (!mongoose.isValidObjectId(updates.clientId)) {
        return res.status(400).json({
          message: 'Invalid client ID'
        });
      }

      const client = await Client.findOne({
        _id: updates.clientId,
        organizationId: req.auth.organizationId
      });

      if (!client) {
        return res.status(404).json({
          message: 'Client not found'
        });
      }
    }

    const project = await Project.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth.organizationId,
        deletedAt: null
      },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!project) {
      return res.status(404).json({
        message: 'Project not found'
      });
    }

    res.json(project);
  } catch (error) {
    next(error);
  }
});

// DELETE - Soft delete project
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid project ID'
      });
    }

    const project = await Project.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth.organizationId,
        deletedAt: null
      },
      { $set: { deletedAt: new Date() } },
      { new: true }
    );

    if (!project) {
      return res.status(404).json({
        message: 'Project not found'
      });
    }

    res.json({
      message: 'Project deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
