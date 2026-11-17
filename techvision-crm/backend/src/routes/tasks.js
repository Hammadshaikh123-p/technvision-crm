
import { Router } from 'express';
import mongoose from 'mongoose';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);


function requireManager(req, res, next) {
  if (!['admin', 'manager'].includes(req.auth.role)) {
    return res.status(403).json({
      message: 'Manager or Admin access required'
    });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (req.auth.role !== 'admin') {
    return res.status(403).json({
      message: 'Admin access required'
    });
  }
  next();
}


const statuses = ['todo', 'in_progress', 'review', 'completed'];
const priorities = ['low', 'medium', 'high', 'urgent'];

const allowedFields = [
  'title', 'description', 'projectId', 'assignedTo',
  'priority', 'status', 'dueDate'
];

// Check that project belongs to the logged-in organization
async function validProject(id, organizationId) {
  if (!mongoose.isValidObjectId(id)) return false;

  return !!(await Project.exists({
    _id: id,
    organizationId,
    deletedAt: null
  }));
}

// Check that employee belongs to the organization
async function validUser(id, organizationId) {
  if (!mongoose.isValidObjectId(id)) return false;

  return !!(await User.exists({
    _id: id,
    organizationId
  }));
}

function validateTask(data) {
  if (
    data.title !== undefined &&
    (typeof data.title !== 'string' || !data.title.trim())
  ) return 'Valid task title is required';

  if (
    data.status !== undefined &&
    !statuses.includes(data.status)
  ) return 'Invalid task status';

  if (
    data.priority !== undefined &&
    !priorities.includes(data.priority)
  ) return 'Invalid priority';

  if (
    data.dueDate &&
    Number.isNaN(new Date(data.dueDate).getTime())
  ) return 'Invalid due date';

  return null;
}

// GET all tasks
router.get('/', async (req, res, next) => {
  try {
    const filter = {
      organizationId: req.auth.organizationId,
      deletedAt: null
    };

    if (req.auth.role === 'employee') {
  filter.assignedTo = req.auth.userId;
}

    if (req.query.status) {
      if (!statuses.includes(req.query.status)) {
        return res.status(400).json({
          message: 'Invalid status'
        });
      }
      filter.status = req.query.status;
    }

    if (req.query.projectId) {
      if (!mongoose.isValidObjectId(req.query.projectId)) {
        return res.status(400).json({
          message: 'Invalid project ID'
        });
      }
      filter.projectId = req.query.projectId;
    }

    const tasks = await Task.find(filter)
      .populate('projectId', 'projectName')
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json(tasks);
  } catch (error) {
    next(error);
  }
});

// POST create task
router.post('/', requireManager, async (req, res, next) => {
  try {
    const data = {};

    for (const key of allowedFields) {
      if (Object.hasOwn(req.body, key)) {
        data[key] = req.body[key];
      }
    }

    const error = validateTask(data);
    if (error) {
      return res.status(400).json({ message: error });
    }

    if (!data.title || !data.title.trim()) {
      return res.status(400).json({
        message: 'Task title required'
      });
    }

    if (!await validProject(
      data.projectId,
      req.auth.organizationId
    )) {
      return res.status(400).json({
        message: 'Select a valid project'
      });
    }

    if (
      data.assignedTo &&
      !await validUser(data.assignedTo, req.auth.organizationId)
    ) {
      return res.status(400).json({
        message: 'Invalid assigned employee'
      });
    }

    const task = await Task.create({
      ...data,
      title: data.title.trim(),
      organizationId: req.auth.organizationId,
      assignedTo: data.assignedTo || null,
      dueDate: data.dueDate || null,
      completedAt: data.status === 'completed'
        ? new Date()
        : null
    });

    res.status(201).json(task);
  } catch (error) {
    next(error);
  }
});

// PATCH update task
router.patch('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID'
      });
    }


    if (req.auth.role === 'employee') {
      const keys = Object.keys(req.body);

      if (
        keys.length !== 1 ||
        keys[0] !== 'status' ||
        !statuses.includes(req.body.status)
      ) {
        return res.status(403).json({
          message: 'Employees can only update task status'
        });
      }

      const task = await Task.findOneAndUpdate(
        {
          _id: req.params.id,
          organizationId: req.auth.organizationId,
          assignedTo: req.auth.userId,
          deletedAt: null
        },
        {
          $set: {
            status: req.body.status,
            completedAt: req.body.status === 'completed'
              ? new Date()
              : null
          }
        },
        { new: true, runValidators: true }
      );

      if (!task) {
        return res.status(404).json({
          message: 'Assigned task not found'
        });
      }

      return res.json(task);
    }


    const updates = {};

    for (const key of allowedFields) {
      if (Object.hasOwn(req.body, key)) {
        updates[key] = req.body[key];
      }
    }

    const error = validateTask(updates);
    if (error) {
      return res.status(400).json({ message: error });
    }

    if (updates.projectId !== undefined) {
      if (!await validProject(
        updates.projectId,
        req.auth.organizationId
      )) {
        return res.status(400).json({
          message: 'Invalid project'
        });
      }
    }

    if (
      updates.assignedTo !== undefined &&
      updates.assignedTo !== null &&
      !await validUser(
        updates.assignedTo,
        req.auth.organizationId
      )
    ) {
      return res.status(400).json({
        message: 'Invalid employee'
      });
    }

    if (updates.dueDate === '') {
      updates.dueDate = null;
    }

    if (updates.status === 'completed') {
      updates.completedAt = new Date();
    } else if (updates.status !== undefined) {
      updates.completedAt = null;
    }

    const task = await Task.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth.organizationId,
        deletedAt: null
      },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!task) {
      return res.status(404).json({
        message: 'Task not found'
      });
    }

    res.json(task);
  } catch (error) {
    next(error);
  }
});

// DELETE soft delete
router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID'
      });
    }

    const task = await Task.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth.organizationId,
        deletedAt: null
      },
      { $set: { deletedAt: new Date() } },
      { new: true }
    );

    if (!task) {
      return res.status(404).json({
        message: 'Task not found'
      });
    }

    res.json({
      message: 'Task deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
