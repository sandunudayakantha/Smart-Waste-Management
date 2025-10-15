const express = require('express');
const {
  createCollectionRequest,
  getMyCollectionRequests,
  getCollectionRequest,
  updateCollectionRequest,
  cancelCollectionRequest,
  getAllCollectionRequests,
  assignDriver
} = require('../controllers/collectionController');
const { protect, isAdminOrAuthority } = require('../middleware/auth');

const router = express.Router();

// Public routes (protected by authentication)
router.use(protect);

// User routes
router.post('/', createCollectionRequest);
router.get('/my-requests', getMyCollectionRequests);
router.get('/:id', getCollectionRequest);
router.put('/:id', updateCollectionRequest);
router.put('/:id/cancel', cancelCollectionRequest);

// Admin/Authority routes
router.get('/', isAdminOrAuthority, getAllCollectionRequests);
router.put('/:id/assign', isAdminOrAuthority, assignDriver);

module.exports = router;
