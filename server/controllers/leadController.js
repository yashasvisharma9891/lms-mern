const Lead = require('../models/Lead');
const Interaction = require('../models/Interaction');
const Counter = require('../models/Counter');
const { normalizeMobile } = require('../utils/mobileHelper');

/**
 * Helper: Safely converts empty/null follow-up input to null, or returns a Date object.
 */
const parseFollowUpDate = (value) => {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  return new Date(value);
};

/**
 * @desc    Create a new lead with auto Lead ID & duplicate mobile detection
 * @route   POST /api/leads
 * @access  Private
 */
const createLead = async (req, res, next) => {
  try {
    const {
      fullName,
      mobile,
      email,
      course,
      source,
      status,
      nextFollowUpDate,
      remarks,
    } = req.body;

    // 1. Normalize mobile number to clean 10-digit format
    const normalizedMobile = normalizeMobile(mobile);

    // 2. Check for duplicate mobile BEFORE incrementing the Lead ID counter
    const existingLead = await Lead.findOne({ mobile: normalizedMobile });
    if (existingLead) {
      return res.status(409).json({
        success: false,
        message: `A lead with mobile ${normalizedMobile} already exists (${existingLead.leadId} - ${existingLead.fullName}).`,
        data: {
          existingLead: {
            _id: existingLead._id,
            leadId: existingLead.leadId,
            fullName: existingLead.fullName,
            mobile: existingLead.mobile,
            status: existingLead.status,
          },
        },
      });
    }

    // 3. Generate unique sequential Lead ID (e.g., LMS-0001)
    const leadId = await Counter.getNextLeadId();

    // 4. Create and save the lead in MongoDB
    const lead = await Lead.create({
      leadId,
      fullName: fullName.trim(),
      mobile: normalizedMobile,
      email: email ? email.trim().toLowerCase() : '',
      course: course.trim(),
      source: source || 'Other',
      status: status || 'New',
      nextFollowUpDate: parseFollowUpDate(nextFollowUpDate),
      remarks: remarks ? remarks.trim() : '',
    });

    res.status(201).json({
      success: true,
      message: `Lead ${lead.leadId} created successfully.`,
      data: { lead },
    });
  } catch (error) {
    // Fallback: if two simultaneous requests hit the unique index, return a friendly 409
    if (error.code === 11000 && error.keyPattern && error.keyPattern.mobile) {
      return res.status(409).json({
        success: false,
        message: 'A lead with this mobile number already exists.',
        data: null,
      });
    }
    next(error);
  }
};

/**
 * @desc    Get all leads (newest first — search/filter/pagination will be added in Phase 7)
 * @route   GET /api/leads
 * @access  Private
 */
const getAllLeads = async (req, res, next) => {
  try {
    const leads = await Lead.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      message: 'Leads fetched successfully.',
      data: {
        count: leads.length,
        leads,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single lead details along with its append-only interaction history
 * @route   GET /api/leads/:id
 * @access  Private
 */
const getLeadById = async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found.',
        data: null,
      });
    }

    // Fetch interaction history newest-first (populated in Phase 5)
    const interactions = await Interaction.find({ lead: lead._id }).sort({
      interactionDate: -1,
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      message: 'Lead details fetched successfully.',
      data: {
        lead,
        interactions,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update an existing lead's details
 * @route   PUT /api/leads/:id
 * @access  Private
 */
const updateLead = async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found.',
        data: null,
      });
    }

    const {
      fullName,
      mobile,
      email,
      course,
      source,
      status,
      nextFollowUpDate,
      remarks,
    } = req.body;

    // If mobile is being changed, normalize and ensure no OTHER lead has it
    if (mobile !== undefined) {
      const normalizedMobile = normalizeMobile(mobile);
      const duplicateLead = await Lead.findOne({
        mobile: normalizedMobile,
        _id: { $ne: lead._id }, // Exclude the current lead itself
      });

      if (duplicateLead) {
        return res.status(409).json({
          success: false,
          message: `Mobile ${normalizedMobile} is already assigned to another lead (${duplicateLead.leadId} - ${duplicateLead.fullName}).`,
          data: null,
        });
      }

      lead.mobile = normalizedMobile;
    }

    // Update only fields provided in the request (leadId is immutable and never changed)
    if (fullName !== undefined) lead.fullName = fullName.trim();
    if (email !== undefined) lead.email = email.trim().toLowerCase();
    if (course !== undefined) lead.course = course.trim();
    if (source !== undefined) lead.source = source;
    if (status !== undefined) lead.status = status;
    if (nextFollowUpDate !== undefined) {
      lead.nextFollowUpDate = parseFollowUpDate(nextFollowUpDate);
    }
    if (remarks !== undefined) lead.remarks = remarks.trim();

    const updatedLead = await lead.save();

    res.status(200).json({
      success: true,
      message: `Lead ${updatedLead.leadId} updated successfully.`,
      data: { lead: updatedLead },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Quickly update only a lead's status (and optional nextFollowUpDate)
 * @route   PATCH /api/leads/:id/status
 * @access  Private
 */
const updateLeadStatus = async (req, res, next) => {
  try {
    const { status, nextFollowUpDate } = req.body;

    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found.',
        data: null,
      });
    }

    lead.status = status;

    // If Converted or Lost and no follow-up date is explicitly passed, clear pending follow-up
    if (nextFollowUpDate !== undefined) {
      lead.nextFollowUpDate = parseFollowUpDate(nextFollowUpDate);
    } else if (status === 'Converted' || status === 'Lost') {
      lead.nextFollowUpDate = null;
    }

    const updatedLead = await lead.save();

    res.status(200).json({
      success: true,
      message: `Lead ${updatedLead.leadId} status updated to "${updatedLead.status}".`,
      data: { lead: updatedLead },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a lead and cascade-delete all of its interaction history
 * @route   DELETE /api/leads/:id
 * @access  Private
 */
const deleteLead = async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found.',
        data: null,
      });
    }

    // Cascade delete: remove all interactions linked to this lead so no orphan records remain
    const deletedInteractions = await Interaction.deleteMany({ lead: lead._id });

    // Delete the lead document itself
    await lead.deleteOne();

    res.status(200).json({
      success: true,
      message: `Lead ${lead.leadId} and its history deleted successfully.`,
      data: {
        deletedLeadId: lead.leadId,
        deletedInteractionsCount: deletedInteractions.deletedCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createLead,
  getAllLeads,
  getLeadById,
  updateLead,
  updateLeadStatus,
  deleteLead,
};