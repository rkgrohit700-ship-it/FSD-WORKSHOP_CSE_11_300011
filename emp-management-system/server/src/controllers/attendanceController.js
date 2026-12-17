import Attendance from '../models/Attendance.js';
import Employee from '../models/Employee.js';
import { resolveEmployeeForUser, toDateKey } from '../utils/helpers.js';

export async function checkIn(req, res, next) {
  try {
    const emp = await resolveEmployeeForUser(req.user);
    if (!emp) {
      return res.status(400).json({ message: 'No employee profile linked to this account.' });
    }
    if (emp.status === 'Inactive') {
      return res.status(403).json({ message: 'Inactive employees cannot check in.' });
    }

    const now = new Date();
    const dateKey = toDateKey(now);

    const existing = await Attendance.findOne({ employee: emp._id, dateKey });
    if (existing && existing.checkInTime) {
      return res.status(409).json({
        message: 'You have already checked in today.',
        attendance: existing,
      });
    }

    // Mark Late if check-in is after 09:30 AM local server time
    const hour = now.getHours();
    const minute = now.getMinutes();
    const isLate = hour > 9 || (hour === 9 && minute > 30);

    const normalizedDate = new Date(dateKey + 'T00:00:00.000Z');
    const attendance = existing
      ? await Attendance.findByIdAndUpdate(
          existing._id,
          {
            checkInTime: now,
            status: isLate ? 'Late' : 'Present',
            notes: req.body.notes || existing.notes || '',
          },
          { new: true }
        )
      : await Attendance.create({
          employee: emp._id,
          dateKey,
          date: normalizedDate,
          checkInTime: now,
          status: isLate ? 'Late' : 'Present',
          notes: req.body.notes || '',
        });

    const populated = await Attendance.findById(attendance._id).populate({
      path: 'employee',
      select: 'firstName lastName employeeCode designation department',
      populate: { path: 'department', select: 'name code' },
    });

    res.status(201).json({ attendance: populated });
  } catch (err) {
    next(err);
  }
}

export async function checkOut(req, res, next) {
  try {
    const emp = await resolveEmployeeForUser(req.user);
    if (!emp) {
      return res.status(400).json({ message: 'No employee profile linked to this account.' });
    }

    const now = new Date();
    const dateKey = toDateKey(now);
    const attendance = await Attendance.findOne({ employee: emp._id, dateKey });

    if (!attendance || !attendance.checkInTime) {
      return res.status(400).json({ message: 'Please check in first before checking out.' });
    }
    if (attendance.checkOutTime) {
      return res.status(409).json({
        message: 'You have already checked out today.',
        attendance,
      });
    }

    const diffMs = Math.max(0, now.getTime() - new Date(attendance.checkInTime).getTime());
    const workingHours = Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100;
    const overtimeHours = workingHours > 8 ? Math.round((workingHours - 8) * 100) / 100 : 0;

    attendance.checkOutTime = now;
    attendance.workingHours = workingHours;
    attendance.overtimeHours = overtimeHours;
    if (workingHours > 0 && workingHours < 4) {
      attendance.status = 'Half-Day';
    }
    if (req.body.notes) {
      attendance.notes = req.body.notes;
    }

    await attendance.save();

    const populated = await Attendance.findById(attendance._id).populate({
      path: 'employee',
      select: 'firstName lastName employeeCode designation department',
      populate: { path: 'department', select: 'name code' },
    });

    res.json({ attendance: populated });
  } catch (err) {
    next(err);
  }
}

export async function getTodayStatus(req, res, next) {
  try {
    const emp = await resolveEmployeeForUser(req.user);
    if (!emp) return res.json({ attendance: null });

    const dateKey = toDateKey(new Date());
    const attendance = await Attendance.findOne({ employee: emp._id, dateKey });
    res.json({ attendance });
  } catch (err) {
    next(err);
  }
}

export async function getAttendanceHistory(req, res, next) {
  try {
    const { employeeId, departmentId, startDate, endDate, status, scope } = req.query;
    const filter = {};

    const isPrivileged = ['Admin', 'HR', 'Manager'].includes(req.user.role);
    const currentEmp = await resolveEmployeeForUser(req.user);

    if (!isPrivileged || scope === 'mine') {
      if (!currentEmp) return res.json({ records: [] });
      filter.employee = currentEmp._id;
    } else if (employeeId) {
      filter.employee = employeeId;
    } else if (departmentId) {
      const deptEmps = await Employee.find({ department: departmentId }).select('_id');
      filter.employee = { $in: deptEmps.map((e) => e._id) };
    } else if (req.user.role === 'Manager' && currentEmp?.department) {
      const deptEmps = await Employee.find({ department: currentEmp.department._id || currentEmp.department }).select('_id');
      filter.employee = { $in: deptEmps.map((e) => e._id) };
    }

    if (status) filter.status = status;

    if (startDate || endDate) {
      filter.dateKey = {};
      if (startDate) filter.dateKey.$gte = startDate;
      if (endDate) filter.dateKey.$lte = endDate;
    }

    const records = await Attendance.find(filter)
      .populate({
        path: 'employee',
        select: 'firstName lastName employeeCode designation department',
        populate: { path: 'department', select: 'name code' },
      })
      .sort({ dateKey: -1, checkInTime: -1 })
      .limit(500);

    res.json({ records });
  } catch (err) {
    next(err);
  }
}

export async function markManualAttendance(req, res, next) {
  try {
    const { employeeId, dateKey, checkInTime, checkOutTime, status, notes } = req.body;
    if (!employeeId || !dateKey) {
      return res.status(400).json({ message: 'Employee and date are required.' });
    }

    const emp = await Employee.findById(employeeId);
    if (!emp) return res.status(404).json({ message: 'Employee not found.' });

    const inDate = checkInTime ? new Date(checkInTime) : null;
    const outDate = checkOutTime ? new Date(checkOutTime) : null;
    let workingHours = 0;
    let overtimeHours = 0;

    if (inDate && outDate && outDate > inDate) {
      workingHours = Math.round(((outDate - inDate) / (1000 * 60 * 60)) * 100) / 100;
      overtimeHours = workingHours > 8 ? Math.round((workingHours - 8) * 100) / 100 : 0;
    }

    const record = await Attendance.findOneAndUpdate(
      { employee: emp._id, dateKey },
      {
        employee: emp._id,
        dateKey,
        date: new Date(dateKey + 'T00:00:00.000Z'),
        checkInTime: inDate,
        checkOutTime: outDate,
        workingHours,
        overtimeHours,
        status: status || 'Present',
        notes: notes || '',
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate({
      path: 'employee',
      select: 'firstName lastName employeeCode designation department',
      populate: { path: 'department', select: 'name code' },
    });

    res.json({ attendance: record });
  } catch (err) {
    next(err);
  }
}

export async function getMonthlyAttendanceReport(req, res, next) {
  try {
    const now = new Date();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.query.year, 10) || now.getFullYear();
    const departmentId = req.query.departmentId || null;

    const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
    const isPrivileged = ['Admin', 'HR', 'Manager'].includes(req.user.role);
    const currentEmp = await resolveEmployeeForUser(req.user);

    const empFilter = { status: 'Active' };
    if (!isPrivileged) {
      if (!currentEmp) return res.json({ month, year, report: [] });
      empFilter._id = currentEmp._id;
    } else if (departmentId) {
      empFilter.department = departmentId;
    } else if (req.user.role === 'Manager' && currentEmp?.department) {
      empFilter.department = currentEmp.department._id || currentEmp.department;
    }

    const employees = await Employee.find(empFilter)
      .populate('department', 'name code')
      .sort({ firstName: 1 })
      .lean();

    const empIds = employees.map((e) => e._id);
    const records = await Attendance.find({
      employee: { $in: empIds },
      dateKey: { $regex: `^${monthPrefix}` },
    }).lean();

    const recordsByEmp = new Map();
    for (const rec of records) {
      const key = String(rec.employee);
      if (!recordsByEmp.has(key)) recordsByEmp.set(key, []);
      recordsByEmp.get(key).push(rec);
    }

    const report = employees.map((emp) => {
      const empRecords = recordsByEmp.get(String(emp._id)) || [];
      let present = 0;
      let late = 0;
      let halfDay = 0;
      let absent = 0;
      let onLeave = 0;
      let totalHours = 0;
      let overtimeHours = 0;

      for (const r of empRecords) {
        if (r.status === 'Present') present += 1;
        else if (r.status === 'Late') late += 1;
        else if (r.status === 'Half-Day') halfDay += 1;
        else if (r.status === 'Absent') absent += 1;
        else if (r.status === 'On Leave') onLeave += 1;

        totalHours += Number(r.workingHours) || 0;
        overtimeHours += Number(r.overtimeHours) || 0;
      }

      const attendedDays = present + late + halfDay;
      return {
        employee: {
          _id: emp._id,
          employeeCode: emp.employeeCode,
          fullName: `${emp.firstName} ${emp.lastName}`.trim(),
          designation: emp.designation,
          department: emp.department,
        },
        present,
        late,
        halfDay,
        absent,
        onLeave,
        attendedDays,
        totalHours: Math.round(totalHours * 100) / 100,
        overtimeHours: Math.round(overtimeHours * 100) / 100,
        avgHoursPerDay: attendedDays > 0 ? Math.round((totalHours / attendedDays) * 100) / 100 : 0,
      };
    });

    res.json({ month, year, report });
  } catch (err) {
    next(err);
  }
}
