const Lead = require('../models/Lead');
const Interaction = require('../models/Interaction');
const Counter = require('../models/Counter');
const { normalizeMobile } = require('../utils/mobileHelper');
const { getISTDayRange, parseFollowUpDate } = require('../utils/dateHelper');
const { escapeRegex, cleanMobileQuery } = require('../utils/queryHelper');

// Whitelist of fields allowed for sorting (prevents arbitrary query injection)
const ALLOWED_SORT_FIELDS = [
  'createdAt',
  'nextFollowUpDate',
  'fullName',
  'leadId',
  'status',
];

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
 * @desc    Get all leads with global search, multi-field filters, IST date filters, sorting & pagination
 * @route   GET /api/leads
 * @access  Private
 */
const getAllLeads = async (req, res, next) => {
  try {
    const {
      search,
      name,
      mobile,
      course,
      source,
      status,
      dateAdded,
      dateAddedFrom,
      dateAddedTo,
      followUpDate,
      followUpFrom,
      followUpTo,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 10,
    } = req.query;

    // Build dynamic MongoDB filter object
    const filter = {};

    // 1. Global search bar across multiple fields (safe escaped regex)
    if (search && search.trim()) {
      const safeSearch = escapeRegex(search);
      const searchRegex = new RegExp(safeSearch, 'i');
      const cleanedDigits = cleanMobileQuery(search);

      const orConditions = [
        { leadId: searchRegex },
        { fullName: searchRegex },
        { email: searchRegex },
        { course: searchRegex },
        { remarks: searchRegex },
        { mobile: searchRegex },
      ];

      // Also match normalized mobile if operator typed "+91 98765" in search bar
      if (cleanedDigits) {
        orConditions.push({ mobile: new RegExp(escapeRegex(cleanedDigits), 'i') });
      }

      filter.$or = orConditions;
    }

    // 2. Individual field filters
    if (name && name.trim()) {
      filter.fullName = new RegExp(escapeRegex(name), 'i');
    }

    if (mobile && mobile.trim()) {
      const cleanedMobile = cleanMobileQuery(mobile);
      if (cleanedMobile) {
        filter.mobile = new RegExp(escapeRegex(cleanedMobile), 'i');
      } else {
        // Non-digit input in mobile filter will cleanly return 0 matches
        filter.mobile = new RegExp(escapeRegex(mobile), 'i');
      }
    }

    if (course && course.trim()) {
      filter.course = new RegExp(escapeRegex(course), 'i');
    }

    // Exact matches for indexed enum fields (fastest index lookups)
    if (source && source.trim()) {
      filter.source = source.trim();
    }

    if (status && status.trim()) {
      filter.status = status.trim();
    }

    // 3. Date Added filter (single IST day OR IST date range)
    if (dateAdded) {
      const { start, end } = getISTDayRange(dateAdded);
      filter.createdAt = { $gte: start, $lte: end };
    } else if (dateAddedFrom || dateAddedTo) {
      filter.createdAt = {};
      if (dateAddedFrom) {
        filter.createdAt.$gte = getISTDayRange(dateAddedFrom).start;
      }
      if (dateAddedTo) {
        filter.createdAt.$lte = getISTDayRange(dateAddedTo).end;
      }
    }

    // 4. Follow-up Date filter (single IST day OR IST date range)
    if (followUpDate) {
      const { start, end } = getISTDayRange(followUpDate);
      filter.nextFollowUpDate = { $gte: start, $lte: end };
    } else if (followUpFrom || followUpTo) {
      filter.nextFollowUpDate = {};
      if (followUpFrom) {
        filter.nextFollowUpDate.$gte = getISTDayRange(followUpFrom).start;
      }
      if (followUpTo) {
        filter.nextFollowUpDate.$lte = getISTDayRange(followUpTo).end;
      }
    }

    // 5. Safe Pagination calculations
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    // 6. Safe Sorting
    const safeSortField = ALLOWED_SORT_FIELDS.includes(sortBy)
      ? sortBy
      : 'createdAt';
    const safeSortDir = sortOrder === 'asc' ? 1 : -1;
    const sortObj = { [safeSortField]: safeSortDir, _id: -1 };

    // 7. Run data fetch and total count concurrently
    const [leads, totalRecords] = await Promise.all([
      Lead.find(filter).sort(sortObj).skip(skip).limit(limitNum),
      Lead.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalRecords / limitNum) || 1;

    res.status(200).json({
      success: true,
      message: 'Leads fetched successfully.',
      data: {
        count: leads.length,
        leads,
        pagination: {
          totalRecords,
          currentPage: pageNum,
          limit: limitNum,
          totalPages,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1,
        },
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

    if (mobile !== undefined) {
      const normalizedMobile = normalizeMobile(mobile);
      const duplicateLead = await Lead.findOne({
        mobile: normalizedMobile,
        _id: { $ne: lead._id },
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

    const deletedInteractions = await Interaction.deleteMany({ lead: lead._id });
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