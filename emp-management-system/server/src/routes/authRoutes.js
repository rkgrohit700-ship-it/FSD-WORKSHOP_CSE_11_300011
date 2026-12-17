import express from 'express';
import {
  changePassword,
  forgotPassword,
  getMe,
  login,
  register,
  resetPassword,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password/:token', resetPassword);

router.get('/me', protect, getMe);
router.put('/change-password', protect, changePassword);

export default router;
