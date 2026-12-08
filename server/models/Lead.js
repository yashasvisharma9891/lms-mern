const mongoose = require('mongoose');
const { LEAD_STATUSES, LEAD_SOURCES } = require('../utils/constants');

const leadSchema = new mongoose.Schema(
  {
    leadId: {
      type: String,
      required: [true, 'Lead ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    mobile: {
      type: String,
      required: [true, 'Mobile number is required'],
      unique: true, // Enforces duplicate lead detection at the database level
      trim: true,
      match: [
        /^[6-9]\d{9}$/,
        'Please enter a valid 10-digit Indian mobile number starting with 6-9',
      ],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      validate: {
        validator: function (value) {
          // Email is optional; if provided, verify basic email pattern
          if (!value) return true;
          return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
        },
        message: 'Please enter a valid email address',
      },
    },
    course: {
      type: String,
      required: [true, 'Course or service is required'],
      trim: true,
      maxlength: [100, 'Course/Service cannot exceed 100 characters'],
    },
    source: {
      type: String,
      required: [true, 'Lead source is required'],
      enum: {
        values: LEAD_SOURCES,
        message: '{VALUE} is not a valid lead source',
      },
      default: 'Other',
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: LEAD_STATUSES,
        message: '{VALUE} is not a valid lead status',
      },
      default: 'New',
    },
    nextFollowUpDate: {
      type: Date,
      default: null,
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: [1000, 'Remarks cannot exceed 1000 characters'],
      default: '',
    },
  },
  {
    timestamps: true, // createdAt serves as "Date Added (auto)"
  }
);

// Indexes for fast filtering, searching, sorting, and follow-up lookups
leadSchema.index({ fullName: 1 });
leadSchema.index({ status: 1 });
leadSchema.index({ source: 1 });
leadSchema.index({ course: 1 });
leadSchema.index({ nextFollowUpDate: 1 });
leadSchema.index({ createdAt: -1 });

const Lead = mongoose.model('Lead', leadSchema);

module.exports = Lead;