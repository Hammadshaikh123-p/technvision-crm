
import mongoose from 'mongoose';

const leadSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true
    },
    leadCode: { type: String, required: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, trim: true, default: '' },
    companyName: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    status: {
      type: String,
      enum: ['new', 'contacted', 'qualified', 'won', 'lost'],
      default: 'new'
    },
    rating: {
      type: String,
      enum: ['hot', 'warm', 'cold'],
      default: 'warm'
    },
    source: { type: String, default: 'website' },
    description: { type: String, default: '' },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    deletedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

leadSchema.index(
  { organizationId: 1, leadCode: 1 },
  { unique: true }
);

export default mongoose.model('Lead', leadSchema);
  