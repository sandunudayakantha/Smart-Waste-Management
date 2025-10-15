const CollectionRequest = require('../models/CollectionRequest');
const BinTag = require('../models/BinTag');
const Bill = require('../models/Bill');

// @desc    Create new collection request
// @route   POST /api/collections
// @access  Private
exports.createCollectionRequest = async (req, res, next) => {
  try {
    const { wasteType, quantity, unit, preferredDate, preferredTimeSlot, notes } = req.body;

    // Check if user has a bin tag
    const binTag = await BinTag.findOne({ assignedTo: req.user.id });
    if (!binTag) {
      return res.status(400).json({
        success: false,
        message: 'No bin tag found. Please register for a bin tag first.'
      });
    }

    // Check if preferred date is in the future
    const preferredDateObj = new Date(preferredDate);
    if (preferredDateObj <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Preferred date must be in the future'
      });
    }

    // Create collection request
    const collectionRequest = await CollectionRequest.create({
      userId: req.user.id,
      binTagId: binTag._id,
      wasteType,
      quantity,
      unit,
      preferredDate: preferredDateObj,
      preferredTimeSlot,
      notes
    });

    // Create bill for the collection
    const bill = await Bill.create({
      userId: req.user.id,
      amount: collectionRequest.collectionFee,
      dueDate: new Date(preferredDateObj.getTime() + 7 * 24 * 60 * 60 * 1000), // 7 days from collection date
      description: `Collection fee for ${wasteType} waste`,
      items: [{
        description: `${wasteType} waste collection`,
        quantity,
        rate: collectionRequest.collectionFee / quantity,
        amount: collectionRequest.collectionFee
      }],
      collectionRequests: [collectionRequest._id],
      totalAmount: collectionRequest.collectionFee
    });

    res.status(201).json({
      success: true,
      message: 'Collection request created successfully',
      data: {
        collectionRequest,
        bill
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all collection requests for a user
// @route   GET /api/collections/my-requests
// @access  Private
exports.getMyCollectionRequests = async (req, res, next) => {
  try {
    const collectionRequests = await CollectionRequest.find({ userId: req.user.id })
      .populate('binTagId', 'tagCode location')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: collectionRequests.length,
      data: collectionRequests
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single collection request
// @route   GET /api/collections/:id
// @access  Private
exports.getCollectionRequest = async (req, res, next) => {
  try {
    const collectionRequest = await CollectionRequest.findById(req.params.id)
      .populate('userId', 'name email phone')
      .populate('binTagId', 'tagCode location')
      .populate('assignedDriver', 'name phone');

    if (!collectionRequest) {
      return res.status(404).json({
        success: false,
        message: 'Collection request not found'
      });
    }

    // Check if user owns this request or is admin/authority
    if (collectionRequest.userId._id.toString() !== req.user.id && 
        !['admin', 'authority'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this collection request'
      });
    }

    res.status(200).json({
      success: true,
      data: collectionRequest
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update collection request
// @route   PUT /api/collections/:id
// @access  Private
exports.updateCollectionRequest = async (req, res, next) => {
  try {
    let collectionRequest = await CollectionRequest.findById(req.params.id);

    if (!collectionRequest) {
      return res.status(404).json({
        success: false,
        message: 'Collection request not found'
      });
    }

    // Check if user owns this request or is admin/authority
    if (collectionRequest.userId.toString() !== req.user.id && 
        !['admin', 'authority'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this collection request'
      });
    }

    // Only allow updates if status is pending or confirmed
    if (!['pending', 'confirmed'].includes(collectionRequest.status)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot update collection request with current status'
      });
    }

    collectionRequest = await CollectionRequest.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('binTagId', 'tagCode location');

    res.status(200).json({
      success: true,
      message: 'Collection request updated successfully',
      data: collectionRequest
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel collection request
// @route   PUT /api/collections/:id/cancel
// @access  Private
exports.cancelCollectionRequest = async (req, res, next) => {
  try {
    const collectionRequest = await CollectionRequest.findById(req.params.id);

    if (!collectionRequest) {
      return res.status(404).json({
        success: false,
        message: 'Collection request not found'
      });
    }

    // Check if user owns this request
    if (collectionRequest.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this collection request'
      });
    }

    // Only allow cancellation if status is pending or confirmed
    if (!['pending', 'confirmed'].includes(collectionRequest.status)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel collection request with current status'
      });
    }

    collectionRequest.status = 'cancelled';
    await collectionRequest.save();

    res.status(200).json({
      success: true,
      message: 'Collection request cancelled successfully',
      data: collectionRequest
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all collection requests (Admin/Authority)
// @route   GET /api/collections
// @access  Private (Admin/Authority)
exports.getAllCollectionRequests = async (req, res, next) => {
  try {
    const { status, wasteType, dateFrom, dateTo, page = 1, limit = 10 } = req.query;
    
    // Build filter object
    const filter = {};
    if (status) filter.status = status;
    if (wasteType) filter.wasteType = wasteType;
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
    }

    const skip = (page - 1) * limit;

    const collectionRequests = await CollectionRequest.find(filter)
      .populate('userId', 'name email phone address')
      .populate('binTagId', 'tagCode location')
      .populate('assignedDriver', 'name phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await CollectionRequest.countDocuments(filter);

    res.status(200).json({
      success: true,
      count: collectionRequests.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit),
      data: collectionRequests
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Assign driver to collection request
// @route   PUT /api/collections/:id/assign
// @access  Private (Admin/Authority)
exports.assignDriver = async (req, res, next) => {
  try {
    const { assignedDriver, assignedVehicle, actualDate, actualTimeSlot } = req.body;

    const collectionRequest = await CollectionRequest.findById(req.params.id);

    if (!collectionRequest) {
      return res.status(404).json({
        success: false,
        message: 'Collection request not found'
      });
    }

    collectionRequest.assignedDriver = assignedDriver;
    collectionRequest.assignedVehicle = assignedVehicle;
    collectionRequest.actualDate = actualDate;
    collectionRequest.actualTimeSlot = actualTimeSlot;
    collectionRequest.status = 'confirmed';

    await collectionRequest.save();

    res.status(200).json({
      success: true,
      message: 'Driver assigned successfully',
      data: collectionRequest
    });
  } catch (error) {
    next(error);
  }
};
