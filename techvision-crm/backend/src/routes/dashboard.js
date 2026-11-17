import mongoose from 'mongoose';
import { Router } from 'express';
import Client from '../models/Client.js';
import Lead from '../models/Lead.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import Employee from '../models/Employee.js';
import Invoice from '../models/Invoice.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);


function requireAdmin(req, res, next) {
  if (req.auth.role !== 'admin') {
    return res.status(403).json({
      message: 'Access denied. Admin permission required.'
    });
  }

  next();
}

router.use(requireAdmin);


// GET /api/dashboard
router.get('/', async (req, res, next) => {
  try {
    const organizationId = req.auth.organizationId;

    const activeFilter = {
      organizationId,
      deletedAt: null
    };

    const aggregateFilter = {
  organizationId: new mongoose.Types.ObjectId(organizationId),
  deletedAt: null
};

    const [
      totalClients,
      totalLeads,
      totalProjects,
      totalEmployees,
      totalTasks,
      totalInvoices,
      activeProjects,
      pendingTasks,
      invoiceTotals,
      projectStatuses,
      recentProjects,
      recentInvoices
    ] = await Promise.all([
      Client.countDocuments({ organizationId }),

      Lead.countDocuments(activeFilter),

      Project.countDocuments(activeFilter),

      Employee.countDocuments(activeFilter),

      Task.countDocuments(activeFilter),

      Invoice.countDocuments(activeFilter),

      Project.countDocuments({
        ...activeFilter,
        status: 'in_progress'
      }),

      Task.countDocuments({
        ...activeFilter,
        status: { $ne: 'completed' }
      }),

      Invoice.aggregate([
        { $match: aggregateFilter },
        {
          $group: {
            _id: '$currency',
            totalInvoiced: { $sum: '$total' },
            revenueReceived: { $sum: '$amountPaid' },
            outstandingBalance: { $sum: '$balanceDue' }
          }
        },
        { $sort: { _id: 1 } }
      ]),

      Project.aggregate([
  { $match: aggregateFilter },
  {
    $group: {
      _id: '$status',
      count: { $sum: 1 }
    }
  }
]),

      Project.find(activeFilter)
        .select('projectName status progress deadline')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),

      Invoice.find(activeFilter)
        .select(
          'invoiceNumber clientId currency total amountPaid balanceDue status dueDate'
        )
        .populate('clientId', 'name company')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean()
    ]);

    res.json({
      stats: {
        totalClients,
        totalLeads,
        totalProjects,
        totalEmployees,
        totalTasks,
        totalInvoices,
        activeProjects,
        pendingTasks
      },

      financials: invoiceTotals,

      charts: {
        projectStatuses
      },

      recentProjects,
      recentInvoices
    });
  } catch (error) {
    next(error);
  }
});

export default router;
