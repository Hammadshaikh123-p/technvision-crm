
import mongoose from 'mongoose';

const employeeSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true
    },

    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },

    phone: {
      type: String,
      default: ''
    },

    department: {
      type: String,
      enum: [
        'development',
        'design',
        'marketing',
        'sales',
        'management',
        'other'
      ],
      default: 'development'
    },

    designation: {
      type: String,
      default: ''
    },

    salary: {
      type: Number,
      default: 0,
      min: 0
    },

    joiningDate: {
      type: Date,
      default: Date.now
    },

    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active'
    },

    deletedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

employeeSchema.index(
  { organizationId: 1, email: 1 },
  { unique: true }
);

export default mongoose.model('Employee', employeeSchema);
