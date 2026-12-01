const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
  // Name of the sequence, e.g., 'leadId'
  _id: {
    type: String,
    required: true,
  },
  // Current numeric count
  seq: {
    type: Number,
    default: 0,
  },
});

/**
 * Atomically increments the lead counter and returns a formatted ID like 'LMS-0001'
 */
counterSchema.statics.getNextLeadId = async function () {
  const counter = await this.findByIdAndUpdate(
    'leadId',
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  // Pad number to at least 4 digits (1 -> '0001', 10000 -> '10000')
  const paddedNumber = String(counter.seq).padStart(4, '0');
  return `LMS-${paddedNumber}`;
};

const Counter = mongoose.model('Counter', counterSchema);

module.exports = Counter;