import express from 'express';
import {
  checkIn,
  checkOut,
  getAttendanceHistory,
  getMonthlyAttendanceReport,
  getTodayStatus,
  markManualAttendance,
} from '../controllers/attendanceController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.post('/check-in', checkIn);
router.post('/check-out', checkOut);
router.get('/today', getTodayStatus);
router.get('/history', getAttendanceHistory);
router.get('/report/monthly', getMonthlyAttendanceReport);
router.post('/manual', authorize('Admin', 'HR'), markManualAttendance);

export default router;
