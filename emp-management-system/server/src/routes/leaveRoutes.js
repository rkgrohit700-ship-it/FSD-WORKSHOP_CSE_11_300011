import express from 'express';
import { applyLeave, cancelLeave, getLeaves, reviewLeave } from '../controllers/leaveController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getLeaves);
router.post('/', applyLeave);
router.patch('/:id/review', authorize('Admin', 'HR', 'Manager'), reviewLeave);
router.patch('/:id/cancel', cancelLeave);

export default router;
