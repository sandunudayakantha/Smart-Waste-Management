const mongoose = require('mongoose');

const binTagSchema = new mongoose.Schema({
  tagCode: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'lost', 'damaged'],
    default: 'active'
  },
  binType: {
    type: String,
    enum: ['regular', 'recyclable', 'organic', 'e-waste'],
    default: 'regular'
  },
  capacity: {
    type: Number,
    default: 50 // in liters
  },
  location: {
    type: String,
    required: true
  },
  qrCodeImage: {
    type: String, // URL to QR code image
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
});

// Update lastUpdated field before saving
binTagSchema.pre('save', function(next) {
  this.lastUpdated = new Date();
  next();
});

module.exports = mongoose.model('BinTag', binTagSchema);
