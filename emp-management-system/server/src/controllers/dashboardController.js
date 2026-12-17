import Employee from '../models/Employee.js';
import Department from '../models/Department.js';
import Attendance from '../models/Attendance.js';
import Leave from '../models/Leave.js';
import Payroll from '../models/Payroll.js';
import { toDateKey } from '../utils/helpers.js';

export async function getDashboardStats(req, res, next) {
  try {
    const now = new Date();
    const todayKey = toDateKey(now);
    const currentMonth = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const currentYear = parseInt(req.query.year, 10) || now.getFullYear();

    const [employees, departments, todayRecords, pendingLeaves, monthPayrolls] = await Promise.all([
      Employee.find().select('firstName lastName status role department').lean(),
      Department.find().select('name code').sort({ name: 1 }).lean(),
      Attendance.find({ dateKey: todayKey }).lean(),
      Leave.find({ status: 'Pending' })
        .populate({
          path: 'employee',
          select: 'firstName lastName employeeCode designation department',
          populate: { path: 'department', select: 'name code' },
        })
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      Payroll.find({ month: currentMonth, year: currentYear }).lean(),
    ]);

    const totalEmployees = employees.length;
    const activeEmployees = employees.filter((e) => e.status === 'Active').length;
    const inactiveEmployees = totalEmployees - activeEmployees;

    // Department-wise counts
    const deptCounts = new Map();
    for (const emp of employees) {
      if (!emp.department) continue;
      const k = String(emp.department);
      if (!deptCounts.has(k)) deptCounts.set(k, { total: 0, active: 0 });
      const entry = deptCounts.get(k);
      entry.total += 1;
      if (emp.status === 'Active') entry.active += 1;
    }

    const departmentStats = departments.map((d) => {
      const c = deptCounts.get(String(d._id)) || { total: 0, active: 0 };
      return {
        _id: d._id,
        name: d.name,
        code: d.code,
        count: c.total,
        activeCount: c.active,
      };
    });

    const unassignedCount = employees.filter((e) => !e.department).length;
    if (unassignedCount > 0) {
      departmentStats.push({
        _id: 'unassigned',
        name: 'Unassigned',
        code: 'N/A',
        count: unassignedCount,
        activeCount: employees.filter((e) => !e.department && e.status === 'Active').length,
      });
    }

    // Today's attendance summary
    const present = todayRecords.filter((r) => r.status === 'Present').length;
    const late = todayRecords.filter((r) => r.status === 'Late').length;
    const halfDay = todayRecords.filter((r) => r.status === 'Half-Day').length;
    const onLeave = todayRecords.filter((r) => r.status === 'On Leave').length;
    const explicitAbsent = todayRecords.filter((r) => r.status === 'Absent').length;
    const totalPresentToday = present + late + halfDay;
    const absentToday = Math.max(explicitAbsent, activeEmployees - totalPresentToday - onLeave);

    // Monthly payroll summary (if current month has no slips yet, also report latest payroll month if desired, or exact month)
    const monthlyPayrollSummary = monthPayrolls.reduce(
      (acc, p) => {
        acc.totalGross += p.grossSalary || 0;
        acc.totalNet += p.netSalary || 0;
        acc.totalDeductions += p.totalDeductions || 0;
        acc.totalAllowances += p.totalAllowances || 0;
        acc.slipCount += 1;
        if (p.status === 'Paid') acc.paidCount += 1;
        return acc;
      },
      {
        month: currentMonth,
        year: currentYear,
        totalGross: 0,
        totalNet: 0,
        totalDeductions: 0,
        totalAllowances: 0,
        slipCount: 0,
        paidCount: 0,
      }
    );

    // Last 7 days attendance trend for charts
    const dayKeys = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      dayKeys.push(toDateKey(d));
    }

    const trendRecords = await Attendance.find({ dateKey: { $in: dayKeys } }).lean();
    const trendMap = new Map(
      dayKeys.map((dk) => [
        dk,
        {
          dateKey: dk,
          label: dk.slice(5),
          present: 0,
          late: 0,
          onLeave: 0,
          absent: 0,
        },
      ])
    );

    for (const r of trendRecords) {
      const bucket = trendMap.get(r.dateKey);
      if (!bucket) continue;
      if (r.status === 'Present' || r.status === 'Half-Day') bucket.present += 1;
      else if (r.status === 'Late') bucket.late += 1;
      else if (r.status === 'On Leave') bucket.onLeave += 1;
      else if (r.status === 'Absent') bucket.absent += 1;
    }

    const attendanceTrend = Array.from(trendMap.values()).map((b) => ({
      ...b,
      totalPresent: b.present + b.late,
      absent: Math.max(b.absent, activeEmployees - (b.present + b.late + b.onLeave)),
    }));

    // Role distribution
    const roleCounts = employees.reduce((acc, e) => {
      acc[e.role] = (acc[e.role] || 0) + 1;
      return acc;
    }, {});

    const roleDistribution = Object.entries(roleCounts).map(([role, count]) => ({
      name: role,
      value: count,
    }));

    // Leave statistics
    const allLeaves = await Leave.find().select('leaveType status').lean();
    const leaveStats = ['Casual', 'Sick', 'Earned'].map((type) => ({
      type,
      total: allLeaves.filter((l) => l.leaveType === type).length,
      approved: allLeaves.filter((l) => l.leaveType === type && l.status === 'Approved').length,
      pending: allLeaves.filter((l) => l.leaveType === type && l.status === 'Pending').length,
    }));

    res.json({
      overview: {
        totalEmployees,
        activeEmployees,
        inactiveEmployees,
        totalDepartments: departments.length,
        pendingLeavesCount: await Leave.countDocuments({ status: 'Pending' }),
      },
      todayAttendance: {
        dateKey: todayKey,
        present: totalPresentToday,
        onTime: present,
        late,
        halfDay,
        onLeave,
        absent: absentToday,
      },
      departmentStats,
      monthlyPayrollSummary,
      pendingLeaves,
      attendanceTrend,
      roleDistribution,
      leaveStats,
    });
  } catch (err) {
    next(err);
  }
}
