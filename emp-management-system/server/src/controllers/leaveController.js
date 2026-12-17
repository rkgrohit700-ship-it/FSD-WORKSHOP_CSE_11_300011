import Leave from '../models/Leave.js';
import Employee from '../models/Employee.js';
import Attendance from '../models/Attendance.js';
import { countDaysInclusive, resolveEmployeeForUser, toDateKey } from '../utils/helpers.js';

const BALANCE_KEY = {
  Casual: 'casual',
  Sick: 'sick',
  Earned: 'earned',
};

export async function applyLeave(req, res, next) {
  try {
    const emp = await resolveEmployeeForUser(req.user);
    if (!emp) {
      return res.status(400).json({ message: 'No employee profile linked to this account.' });
    }

    const { leaveType, startDate, endDate, reason } = req.body;
    if (!leaveType || !startDate || !endDate || !reason) {
      return res.status(400).json({ message: 'Leave type, start date, end date, and reason are required.' });
    }

    const key = BALANCE_KEY[leaveType];
    if (!key) {
      return res.status(400).json({ message: 'Invalid leave type. Choose Casual, Sick, or Earned.' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({ message: 'Invalid date values.' });
    }
    if (end < start) {
      return res.status(400).json({ message: 'End date cannot be earlier than start date.' });
    }

    const totalDays = countDaysInclusive(start, end);
    const available = emp.leaveBalance?.[key] ?? 0;

    if (totalDays > available) {
      return res.status(400).json({
        message: `Insufficient ${leaveType} leave balance. Available: ${available} day(s), requested: ${totalDays} day(s).`,
      });
    }

    const overlap = await Leave.findOne({
      employee: emp._id,
      status: { $in: ['Pending', 'Approved'] },
      startDate: { $lte: end },
      endDate: { $gte: start },
    });

    if (overlap) {
      return res.status(409).json({
        message: 'You already have a pending or approved leave request overlapping these dates.',
      });
    }

    const leave = await Leave.create({
      employee: emp._id,
      leaveType,
      startDate: start,
      endDate: end,
      totalDays,
      reason: reason.trim(),
    });

    const populated = await Leave.findById(leave._id).populate({
      path: 'employee',
      select: 'firstName lastName employeeCode designation department leaveBalance',
      populate: { path: 'department', select: 'name code' },
    });

    res.status(201).json({ leave: populated });
  } catch (err) {
    next(err);
  }
}

export async function getLeaves(req, res, next) {
  try {
    const { status, leaveType, employeeId, scope } = req.query;
    const filter = {};
    const currentEmp = await resolveEmployeeForUser(req.user);

    if (req.user.role === 'Employee' || scope === 'mine') {
      if (!currentEmp) return res.json({ leaves: [], leaveBalance: null });
      filter.employee = currentEmp._id;
    } else if (req.user.role === 'Manager') {
      if (employeeId) {
        filter.employee = employeeId;
      } else if (currentEmp?.department) {
        const deptEmps = await Employee.find({
          department: currentEmp.department._id || currentEmp.department,
        }).select('_id');
        const ids = deptEmps.map((e) => e._id);
        if (currentEmp && !ids.some((id) => String(id) === String(currentEmp._id))) {
          ids.push(currentEmp._id);
        }
        filter.employee = { $in: ids };
      }
    } else if (employeeId) {
      filter.employee = employeeId;
    }

    if (status) filter.status = status;
    if (leaveType) filter.leaveType = leaveType;

    const leaves = await Leave.find(filter)
      .populate({
        path: 'employee',
        select: 'firstName lastName employeeCode designation department leaveBalance',
        populate: { path: 'department', select: 'name code' },
      })
      .populate('reviewedBy', 'name email role')
      .sort({ createdAt: -1 });

    const freshEmp = currentEmp ? await Employee.findById(currentEmp._id).select('leaveBalance') : null;

    res.json({
      leaves,
      leaveBalance: freshEmp?.leaveBalance || null,
    });
  } catch (err) {
    next(err);
  }
}

export async function reviewLeave(req, res, next) {
  try {
    const { status, reviewerRemarks } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Approved or Rejected.' });
    }

    const leave = await Leave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found.' });
    }
    if (leave.status !== 'Pending') {
      return res.status(400).json({ message: `Leave request has already been ${leave.status.toLowerCase()}.` });
    }

    const currentEmp = await resolveEmployeeForUser(req.user);
    if (
      req.user.role === 'Manager' &&
      currentEmp &&
      String(currentEmp._id) === String(leave.employee)
    ) {
      return res.status(403).json({ message: 'Managers cannot approve their own leave request.' });
    }

    const emp = await Employee.findById(leave.employee);
    if (!emp) {
      return res.status(404).json({ message: 'Employee record not found.' });
    }

    if (status === 'Approved') {
      const key = BALANCE_KEY[leave.leaveType];
      const currentBal = emp.leaveBalance?.[key] ?? 0;
      if (currentBal < leave.totalDays) {
        return res.status(400).json({
          message: `Insufficient ${leave.leaveType} balance (${currentBal} available, ${leave.totalDays} required).`,
        });
      }
      emp.leaveBalance[key] = currentBal - leave.totalDays;
      await emp.save();

      // Mark attendance entries as 'On Leave' for dates without an existing check-in
      const cursor = new Date(leave.startDate);
      const end = new Date(leave.endDate);
      cursor.setHours(0, 0, 0, 0);
      end.setHours(0, 0, 0, 0);
      while (cursor <= end) {
        const dk = toDateKey(cursor);
        const existingAtt = await Attendance.findOne({ employee: emp._id, dateKey: dk });
        if (!existingAtt) {
          await Attendance.create({
            employee: emp._id,
            dateKey: dk,
            date: new Date(dk + 'T00:00:00.000Z'),
            status: 'On Leave',
            notes: `${leave.leaveType} Leave`,
          });
        }
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    leave.status = status;
    leave.reviewedBy = req.user._id;
    leave.reviewedAt = new Date();
    leave.reviewerRemarks = reviewerRemarks || '';
    await leave.save();

    const populated = await Leave.findById(leave._id)
      .populate({
        path: 'employee',
        select: 'firstName lastName employeeCode designation department leaveBalance',
        populate: { path: 'department', select: 'name code' },
      })
      .populate('reviewedBy', 'name email role');

    res.json({ leave: populated });
  } catch (err) {
    next(err);
  }
}

export async function cancelLeave(req, res, next) {
  try {
    const leave = await Leave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found.' });
    }

    const currentEmp = await resolveEmployeeForUser(req.user);
    const isOwner = currentEmp && String(currentEmp._id) === String(leave.employee);
    const isPrivileged = ['Admin', 'HR'].includes(req.user.role);

    if (!isOwner && !isPrivileged) {
      return res.status(403).json({ message: 'Not authorized to cancel this leave request.' });
    }
    if (leave.status !== 'Pending') {
      return res.status(400).json({ message: 'Only pending leave requests can be cancelled.' });
    }

    leave.status = 'Cancelled';
    await leave.save();

    res.json({ leave });
  } catch (err) {
    next(err);
  }
}
