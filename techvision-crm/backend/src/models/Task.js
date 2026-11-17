
import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true
    },

    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true
    },

    title: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      default: ''
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },

    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium'
    },

    status: {
      type: String,
      enum: [
        'todo',
        'in_progress',
        'review',
        'completed'
      ],
      default: 'todo'
    },

    dueDate: {
      type: Date,
      default: null
    },

    completedAt: {
      type: Date,
      default: null
    },

    deletedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

taskSchema.index({
  organizationId: 1,
  projectId: 1
});

taskSchema.index({
  organizationId: 1,
  assignedTo: 1,
  status: 1
});

export default mongoose.model('Task', taskSchema);
