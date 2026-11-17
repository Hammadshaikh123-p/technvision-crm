
import mongoose from 'mongoose';

const contactSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true
    },

    firstName: {
      type: String,
      required: true,
      trim: true
    },

    lastName: {
      type: String,
      trim: true,
      default: ''
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: ''
    },

    phone: {
      type: String,
      trim: true,
      default: ''
    },

    company: {
      type: String,
      trim: true,
      default: ''
    },

    jobTitle: {
      type: String,
      trim: true,
      default: ''
    },

    notes: {
      type: String,
      default: ''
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

contactSchema.index({
  organizationId: 1,
  deletedAt: 1
});

export default mongoose.model('Contact', contactSchema);
