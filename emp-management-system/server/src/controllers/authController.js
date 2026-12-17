import crypto from 'crypto';
import User from '../models/User.js';
import Employee from '../models/Employee.js';
import { signToken } from '../middleware/auth.js';
import { generateEmployeeCode } from '../utils/helpers.js';

export async function register(req, res, next) {
  try {
    const { name, email, password, designation, phone, department } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const userCount = await User.countDocuments();
    const assignedRole = userCount === 0 ? 'Admin' : 'Employee';

    const parts = name.trim().split(/\s+/);
    const firstName = parts[0] || name.trim();
    const lastName = parts.slice(1).join(' ') || '-';

    let employee = await Employee.findOne({ email: normalizedEmail });

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: employee?.role || assignedRole,
    });

    if (!employee) {
      const employeeCode = await generateEmployeeCode();
      employee = await Employee.create({
        employeeCode,
        user: user._id,
        firstName,
        lastName,
        email: normalizedEmail,
        phone: phone || '',
        department: department || null,
        designation: designation || (assignedRole === 'Admin' ? 'System Administrator' : 'Associate'),
        role: assignedRole,
      });
    } else {
      employee.user = user._id;
      await employee.save();
    }

    user.employee = employee._id;
    await user.save();

    const populatedUser = await User.findById(user._id).populate({
      path: 'employee',
      populate: { path: 'department', select: 'name code' },
    });

    const token = signToken(user._id);
    res.status(201).json({
      token,
      user: populatedUser,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select('+password')
      .populate({
        path: 'employee',
        populate: { path: 'department', select: 'name code' },
      });

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is inactive. Please contact an administrator.' });
    }

    const userObj = user.toObject();
    delete userObj.password;

    const token = signToken(user._id);
    res.json({ token, user: userObj });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res) {
  res.json({ user: req.user });
}

export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Please provide your email address.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'No user account found with that email address.' });
    }

    const resetToken = user.getResetPasswordToken();
    await user.save({ validateBeforeSave: false });

    const clientBase = process.env.CLIENT_URL || 'http://localhost:5173';
    const resetUrl = `${clientBase}/reset-password/${resetToken}`;

    res.json({
      message: 'Password reset link generated. Use the reset token or link below to set a new password.',
      // Exposed in non-SMTP dev mode so local testing works without external email setup
      ...(process.env.NODE_ENV !== 'production' ? { resetToken, resetUrl } : {}),
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password || password.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired password reset token.' });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    const jwtToken = signToken(user._id);
    res.json({
      message: 'Password has been reset successfully.',
      token: jwtToken,
    });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: 'Valid current password and new password (min 6 chars) required.' });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.matchPassword(currentPassword))) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}
