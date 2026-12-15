const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  createAccount,
  getAccounts,
  getAccountById,
  updateAccount,
  deleteAccount,
  transferBetweenAccounts,
  getAccountHistory,
} = require('../controllers/accountController');

const router = express.Router();

router.use(protect);

router.post('/transfer', transferBetweenAccounts);
router.get('/', getAccounts);
router.post('/', createAccount);
router.get('/:id', getAccountById);
router.put('/:id', updateAccount);
router.delete('/:id', deleteAccount);
router.get('/:id/history', getAccountHistory);

module.exports = router;
