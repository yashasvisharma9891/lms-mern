const Lead = require('../models/Lead');
const Interaction = require('../models/Interaction');

/**
 * Helper: Converts empty/null date input to null, or returns a Date object.
 */
const parseOptionalDate = (value) => {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  return new Date(value);
};

/**
 * @desc    Add a new append-only interaction for a lead & sync lead status / next follow-up date
 * @route   POST /api/interactions/:leadId
 * @access  Private
 */
const addInteraction = async (req, res, next) => {
  try {
    const { leadId } = req.params;
    const {
      interactionDate,
      method,
      summary,
      response,
      statusAfter,
      nextFollowUpDate,
    } = req.body;

    // 1. Confirm the target lead exists
    const lead = await Lead.findById(leadId);
    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found.',
        data: null,
      });
    }

    // 2. Determine the follow-up date to store
    // Closed leads (Converted or Lost) should not keep a pending follow-up date
    const isClosedStatus = statusAfter === 'Converted' || statusAfter === 'Lost';
    const resolvedNextFollowUp = isClosedStatus
      ? null
      : parseOptionalDate(nextFollowUpDate);

    // 3. Create the append-only Interaction record
    const interaction = await Interaction.create({
      lead: lead._id,
      interactionDate: interactionDate ? new Date(interactionDate) : new Date(),
      method,
      summary: summary.trim(),
      response: response ? response.trim() : '',
      statusAfter,
      nextFollowUpDate: resolvedNextFollowUp,
    });

    // 4. Sync the parent Lead's current status and nextFollowUpDate
    lead.status = statusAfter;

    if (isClosedStatus) {
      lead.nextFollowUpDate = null;
    } else if (nextFollowUpDate !== undefined) {
      // Update or clear lead.nextFollowUpDate only when the operator passed the field
      lead.nextFollowUpDate = resolvedNextFollowUp;
    }

    const updatedLead = await lead.save();

    // 5. Return BOTH the new interaction and the updated lead so the UI updates immediately
    res.status(201).json({
      success: true,
      message: `Interaction logged for ${updatedLead.leadId} and lead status updated to "${updatedLead.status}".`,
      data: {
        interaction,
        lead: updatedLead,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get full append-only interaction history for a single lead (newest first)
 * @route   GET /api/interactions/:leadId
 * @access  Private
 */
const getLeadInteractions = async (req, res, next) => {
  try {
    const { leadId } = req.params;

    // Confirm lead exists first so invalid IDs return a clear 404
    const lead = await Lead.findById(leadId).select(
      'leadId fullName mobile status nextFollowUpDate'
    );

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found.',
        data: null,
      });
    }

    // Uses our compound index { lead: 1, interactionDate: -1 } for instant lookup
    const interactions = await Interaction.find({ lead: lead._id }).sort({
      interactionDate: -1,
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      message: 'Lead interaction history fetched successfully.',
      data: {
        lead,
        count: interactions.length,
        interactions,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  addInteraction,
  getLeadInteractions,
};