
import mongoose from 'mongoose';

const invoiceItemSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: true,
      trim: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.01
    },
    rate: {
      type: Number,
      required: true,
      min: 0
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    }
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: true,
      min: 0.01
    },
    paymentDate: {
      type: Date,
      default: Date.now
    },
    method: {
      type: String,
      enum: [
        'cash',
        'bank_transfer',
        'card',
        'paypal',
        'other'
      ],
      default: 'bank_transfer'
    },
    reference: {
      type: String,
      default: ''
    },
    notes: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

const invoiceSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true
    },

    invoiceNumber: {
      type: String,
      required: true,
      trim: true
    },

    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: true
    },

    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null
    },

    issueDate: {
      type: Date,
      default: Date.now
    },

    dueDate: {
      type: Date,
      required: true
    },

    currency: {
      type: String,
      enum: [
        'PKR',
        'USD',
        'GBP',
        'EUR',
        'AED',
        'SAR',
        'CAD',
        'AUD'
      ],
      default: 'PKR'
    },

    items: {
      type: [invoiceItemSchema],
      validate: {
        validator: items => items.length > 0,
        message: 'At least one invoice item is required'
      }
    },

    subtotal: {
      type: Number,
      required: true,
      min: 0
    },

    discount: {
      type: Number,
      default: 0,
      min: 0
    },

    taxRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },

    taxAmount: {
      type: Number,
      default: 0,
      min: 0
    },

    total: {
      type: Number,
      required: true,
      min: 0
    },

    amountPaid: {
      type: Number,
      default: 0,
      min: 0
    },

    balanceDue: {
      type: Number,
      required: true,
      min: 0
    },

    status: {
      type: String,
      enum: [
        'unpaid',
        'partially_paid',
        'paid',
        'overdue'
      ],
      default: 'unpaid'
    },

    payments: {
      type: [paymentSchema],
      default: []
    },

    notes: {
      type: String,
      default: ''
    },

    deletedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

invoiceSchema.index(
  { organizationId: 1, invoiceNumber: 1 },
  { unique: true }
);

export default mongoose.model('Invoice', invoiceSchema);
