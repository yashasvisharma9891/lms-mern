const mongoose = require('mongoose');
const { INTERACTION_METHODS, LEAD_STATUSES } = require('../utils/constants');

const interactionSchema = new mongoose.Schema(
  {
    // Foreign key linking this interaction to a specific Lead
    lead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: [true, 'Lead reference is required'],
      index: true,
    },
    interactionDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    method: {
      type: String,
      required: [true, 'Communication method is required'],
      enum: {
        values: INTERACTION_METHODS,
        message: '{VALUE} is not a valid communication method',
      },
    },
    summary: {
      type: String,
      required: [true, 'Discussion summary is required'],
      trim: true,
      maxlength: [1000, 'Discussion summary cannot exceed 1000 characters'],
    },
    response: {
      type: String,
      trim: true,
      maxlength: [500, 'Lead response cannot exceed 500 characters'],
      default: '',
    },
    statusAfter: {
      type: String,
      required: [true, 'Updated status is required'],
      enum: {
        values: LEAD_STATUSES,
        message: '{VALUE} is not a valid status',
      },
    },
    nextFollowUpDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to load a lead's timeline newest-first instantaneously
interactionSchema.index({ lead: 1, interactionDate: -1 });

const Interaction = mongoose.model('Interaction', interactionSchema);

module.exports = Interaction;