
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true
  },

  clerkUserId: {
    type: String,
    trim: true,
    default: undefined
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
    default: '',
    trim: true
  },

  avatarUrl: {
    type: String,
    default: ''
  },

  passwordHash: {
    type: String,
    required: true,
    select: false
  },

  role: {
    type: String,
    enum: ['admin', 'manager', 'employee'],
    default: 'employee'
  }
}, {
  timestamps: true
});

schema.index(
  { organizationId: 1, email: 1 },
  { unique: true }
);

schema.index(
  { clerkUserId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      clerkUserId: { $type: 'string' }
    }
  }
);

export default mongoose.model('User', schema);
