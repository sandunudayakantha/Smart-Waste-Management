const CollectionRequest = require('../models/CollectionRequest');
const Bill = require('../models/Bill');
const Payment = require('../models/Payment');
const User = require('../models/User');
const BinTag = require('../models/BinTag');

// @desc    Get dashboard analytics
// @route   GET /api/analytics/dashboard
// @access  Private (Admin/Authority)
exports.getDashboardAnalytics = async (req, res, next) => {
  try {
    const { dateFrom, dateTo } = req.query;
    
    // Set default date range (last 30 days)
    const defaultDateTo = new Date();
    const defaultDateFrom = new Date();
    defaultDateFrom.setDate(defaultDateFrom.getDate() - 30);

    const filter = {
      createdAt: {
        $gte: dateFrom ? new Date(dateFrom) : defaultDateFrom,
        $lte: dateTo ? new Date(dateTo) : defaultDateTo
      }
    };

    // Total collections
    const totalCollections = await CollectionRequest.countDocuments(filter);
    
    // Collections by status
    const collectionsByStatus = await CollectionRequest.aggregate([
      { $match: filter },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    // Collections by waste type
    const collectionsByWasteType = await CollectionRequest.aggregate([
      { $match: filter },
      { $group: { _id: '$wasteType', count: { $sum: 1 }, totalQuantity: { $sum: '$quantity' } } }
    ]);

    // Daily collection trends
    const dailyTrends = await CollectionRequest.aggregate([
      { $match: filter },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
          totalQuantity: { $sum: '$quantity' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Revenue analytics
    const totalRevenue = await Payment.aggregate([
      { $match: { status: 'completed', createdAt: filter.createdAt } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    // Bills by status
    const billsByStatus = await Bill.aggregate([
      { $match: filter },
      { $group: { _id: '$status', count: { $sum: 1 }, totalAmount: { $sum: '$totalAmount' } } }
    ]);

    // User statistics
    const totalUsers = await User.countDocuments({ role: { $in: ['resident', 'business'] } });
    const activeUsers = await User.countDocuments({ 
      role: { $in: ['resident', 'business'] },
      createdAt: { $gte: filter.createdAt.$gte }
    });

    // Zone-wise analytics
    const zoneAnalytics = await CollectionRequest.aggregate([
      { $match: filter },
      {
        $lookup: {
          from: 'bintags',
          localField: 'binTagId',
          foreignField: '_id',
          as: 'binTag'
        }
      },
      { $unwind: '$binTag' },
      {
        $lookup: {
          from: 'users',
          localField: 'binTag.assignedTo',
          foreignField: '_id',
          as: 'user'
        }
      },
      { $unwind: '$user' },
      {
        $group: {
          _id: '$user.address.city',
          count: { $sum: 1 },
          totalQuantity: { $sum: '$quantity' }
        }
      },
      { $sort: { count: -1 } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalCollections,
          totalUsers,
          activeUsers,
          totalRevenue: totalRevenue.length > 0 ? totalRevenue[0].total : 0
        },
        collectionsByStatus,
        collectionsByWasteType,
        dailyTrends,
        billsByStatus,
        zoneAnalytics
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get collection efficiency report
// @route   GET /api/analytics/efficiency
// @access  Private (Admin/Authority)
exports.getEfficiencyReport = async (req, res, next) => {
  try {
    const { dateFrom, dateTo } = req.query;
    
    const filter = {
      createdAt: {
        $gte: dateFrom ? new Date(dateFrom) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        $lte: dateTo ? new Date(dateTo) : new Date()
      }
    };

    // Collection completion rate
    const completionStats = await CollectionRequest.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } }
        }
      }
    ]);

    // Average response time
    const responseTimeStats = await CollectionRequest.aggregate([
      { 
        $match: { 
          ...filter, 
          status: 'completed',
          actualDate: { $exists: true }
        } 
      },
      {
        $project: {
          responseTime: {
            $divide: [
              { $subtract: ['$actualDate', '$preferredDate'] },
              24 * 60 * 60 * 1000 // Convert to days
            ]
          }
        }
      },
      {
        $group: {
          _id: null,
          avgResponseTime: { $avg: '$responseTime' },
          minResponseTime: { $min: '$responseTime' },
          maxResponseTime: { $max: '$responseTime' }
        }
      }
    ]);

    // Waste type efficiency
    const wasteTypeEfficiency = await CollectionRequest.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$wasteType',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          avgQuantity: { $avg: '$quantity' }
        }
      },
      {
        $project: {
          wasteType: '$_id',
          total,
          completed,
          completionRate: { $multiply: [{ $divide: ['$completed', '$total'] }, 100] },
          avgQuantity: { $round: ['$avgQuantity', 2] }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      data: {
        completionStats: completionStats[0] || { total: 0, completed: 0, cancelled: 0 },
        responseTimeStats: responseTimeStats[0] || { avgResponseTime: 0, minResponseTime: 0, maxResponseTime: 0 },
        wasteTypeEfficiency
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get financial report
// @route   GET /api/analytics/financial
// @access  Private (Admin/Authority)
exports.getFinancialReport = async (req, res, next) => {
  try {
    const { dateFrom, dateTo } = req.query;
    
    const filter = {
      createdAt: {
        $gte: dateFrom ? new Date(dateFrom) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        $lte: dateTo ? new Date(dateTo) : new Date()
      }
    };

    // Revenue by month
    const monthlyRevenue = await Payment.aggregate([
      { $match: { status: 'completed', createdAt: filter.createdAt } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          revenue: { $sum: '$amount' },
          transactionCount: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Revenue by waste type
    const revenueByWasteType = await Payment.aggregate([
      { $match: { status: 'completed', createdAt: filter.createdAt } },
      {
        $lookup: {
          from: 'bills',
          localField: 'billId',
          foreignField: '_id',
          as: 'bill'
        }
      },
      { $unwind: '$bill' },
      {
        $lookup: {
          from: 'collectionrequests',
          localField: 'bill.collectionRequests',
          foreignField: '_id',
          as: 'collections'
        }
      },
      { $unwind: '$collections' },
      {
        $group: {
          _id: '$collections.wasteType',
          revenue: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);

    // Outstanding payments
    const outstandingBills = await Bill.aggregate([
      { $match: { status: { $in: ['pending', 'overdue'] }, createdAt: filter.createdAt } },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$totalAmount' },
          count: { $sum: 1 },
          overdueCount: { $sum: { $cond: [{ $eq: ['$status', 'overdue'] }, 1, 0] } }
        }
      }
    ]);

    // Payment method distribution
    const paymentMethodDistribution = await Payment.aggregate([
      { $match: { status: 'completed', createdAt: filter.createdAt } },
      {
        $group: {
          _id: '$method',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      data: {
        monthlyRevenue,
        revenueByWasteType,
        outstandingBills: outstandingBills[0] || { totalAmount: 0, count: 0, overdueCount: 0 },
        paymentMethodDistribution
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Export analytics data
// @route   GET /api/analytics/export
// @access  Private (Admin/Authority)
exports.exportAnalytics = async (req, res, next) => {
  try {
    const { type, format, dateFrom, dateTo } = req.query;
    
    const filter = {
      createdAt: {
        $gte: dateFrom ? new Date(dateFrom) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        $lte: dateTo ? new Date(dateTo) : new Date()
      }
    };

    let data = [];

    switch (type) {
      case 'collections':
        data = await CollectionRequest.find(filter)
          .populate('userId', 'name email phone')
          .populate('binTagId', 'tagCode location')
          .sort({ createdAt: -1 });
        break;
      
      case 'payments':
        data = await Payment.find({ status: 'completed', createdAt: filter.createdAt })
          .populate('billId', 'billNumber description')
          .populate('userId', 'name email')
          .sort({ createdAt: -1 });
        break;
      
      case 'bills':
        data = await Bill.find(filter)
          .populate('userId', 'name email phone')
          .populate('collectionRequests', 'wasteType quantity')
          .sort({ createdAt: -1 });
        break;
      
      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid export type'
        });
    }

    if (format === 'csv') {
      // Convert to CSV format
      const csv = convertToCSV(data);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${type}-${new Date().toISOString().split('T')[0]}.csv"`);
      res.send(csv);
    } else {
      // Return JSON
      res.status(200).json({
        success: true,
        data,
        exportedAt: new Date(),
        recordCount: data.length
      });
    }
  } catch (error) {
    next(error);
  }
};

// Helper function to convert data to CSV
const convertToCSV = (data) => {
  if (data.length === 0) return '';
  
  const headers = Object.keys(data[0].toObject ? data[0].toObject() : data[0]);
  const csvRows = [headers.join(',')];
  
  for (const row of data) {
    const values = headers.map(header => {
      const value = row.toObject ? row.toObject()[header] : row[header];
      return typeof value === 'string' ? `"${value}"` : value;
    });
    csvRows.push(values.join(','));
  }
  
  return csvRows.join('\n');
};
