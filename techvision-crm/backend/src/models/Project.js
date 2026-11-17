
import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true
    },

    projectName: {
      type: String,
      required: true,
      trim: true
    },

    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: true
    },

    description: {
      type: String,
      default: ''
    },

    projectType: {
      type: String,
      enum: [
        'website',
        'mobile_app',
        'software',
        'ecommerce',
        'other'
      ],
      default: 'website'
    },

    budget: {
      type: Number,
      min: 0,
      default: 0
    },

    currency: {
      type: String,
      default: 'PKR'
    },

    startDate: {
      type: Date,
      default: null
    },

    deadline: {
      type: Date,
      default: null
    },

    status: {
      type: String,
      enum: [
        'planning',
        'in_progress',
        'on_hold',
        'completed',
        'cancelled'
      ],
      default: 'planning'
    },

    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0
    },

    assignedTo: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }],

    deletedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

// Indexes
projectSchema.index({
  organizationId: 1,
  status: 1
});

projectSchema.index({
  organizationId: 1,
  clientId: 1
});

export default mongoose.model('Project', projectSchema);
