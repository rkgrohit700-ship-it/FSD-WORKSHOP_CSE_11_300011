import SalaryStructure from '../models/SalaryStructure.js';
import Payroll from '../models/Payroll.js';
import Employee from '../models/Employee.js';
import Attendance from '../models/Attendance.js';
import { calculateSalaryTotals } from '../utils/payrollCalc.js';
import { resolveEmployeeForUser } from '../utils/helpers.js';

export async function getSalaryStructures(req, res, next) {
  try {
    const structures = await SalaryStructure.find()
      .populate({
        path: 'employee',
        select: 'firstName lastName employeeCode designation status department',
        populate: { path: 'department', select: 'name code' },
      })
      .sort({ updatedAt: -1 });

    res.json({ salaryStructures: structures });
  } catch (err) {
    next(err);
  }
}

export async function upsertSalaryStructure(req, res, next) {
  try {
    const { employeeId, basicSalary, allowances, deductions, currency, bankAccount } = req.body;
    if (!employeeId || basicSalary === undefined) {
      return res.status(400).json({ message: 'Employee and basic salary are required.' });
    }

    const emp = await Employee.findById(employeeId);
    if (!emp) {
      return res.status(404).json({ message: 'Employee not found.' });
    }

    const structure = await SalaryStructure.findOneAndUpdate(
      { employee: emp._id },
      {
        employee: emp._id,
        basicSalary: Number(basicSalary) || 0,
        allowances: {
          hra: Number(allowances?.hra) || 0,
          transport: Number(allowances?.transport) || 0,
          medical: Number(allowances?.medical) || 0,
          special: Number(allowances?.special) || 0,
        },
        deductions: {
          tax: Number(deductions?.tax) || 0,
          providentFund: Number(deductions?.providentFund) || 0,
          insurance: Number(deductions?.insurance) || 0,
          other: Number(deductions?.other) || 0,
        },
        currency: currency || 'USD',
        ...(bankAccount ? { bankAccount } : {}),
        effectiveFrom: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate({
      path: 'employee',
      select: 'firstName lastName employeeCode designation status department',
      populate: { path: 'department', select: 'name code' },
    });

    res.json({ salaryStructure: structure });
  } catch (err) {
    next(err);
  }
}

async function buildPayrollForEmployee({ employee, structure, month, year, bonus = 0, unpaidLeaveDays, workingDays = 22, notes = '', userId }) {
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const attRecords = await Attendance.find({
    employee: employee._id,
    dateKey: { $regex: `^${monthPrefix}` },
  }).lean();

  const presentDays = attRecords.filter((r) => ['Present', 'Late', 'Half-Day'].includes(r.status)).length;
  const absentDays = attRecords.filter((r) => r.status === 'Absent').length;
  const effectiveUnpaid = unpaidLeaveDays !== undefined ? Number(unpaidLeaveDays) || 0 : absentDays;

  const totals = calculateSalaryTotals({
    basicSalary: structure.basicSalary,
    allowances: structure.allowances,
    deductions: structure.deductions,
    bonus,
    unpaidLeaveDays: effectiveUnpaid,
    workingDays,
  });

  const slipNumber = `PAY-${year}${String(month).padStart(2, '0')}-${employee.employeeCode}`;

  return Payroll.create({
    employee: employee._id,
    month,
    year,
    slipNumber,
    basicSalary: totals.basicSalary,
    allowances: totals.allowances,
    deductions: totals.deductions,
    totalAllowances: totals.totalAllowances,
    totalDeductions: totals.totalDeductions,
    grossSalary: totals.grossSalary,
    netSalary: totals.netSalary,
    workingDays,
    presentDays: presentDays || workingDays - effectiveUnpaid,
    unpaidLeaveDays: effectiveUnpaid,
    status: 'Generated',
    generatedBy: userId,
    notes,
  });
}

export async function generatePayroll(req, res, next) {
  try {
    const now = new Date();
    const month = parseInt(req.body.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.body.year, 10) || now.getFullYear();
    const { employeeId, generateAll, bonus = 0, unpaidLeaveDays, workingDays = 22, notes = '' } = req.body;

    if (month < 1 || month > 12 || year < 2000) {
      return res.status(400).json({ message: 'Valid month (1-12) and year are required.' });
    }

    if (generateAll) {
      const structures = await SalaryStructure.find().populate('employee');
      const created = [];
      const skipped = [];

      for (const structure of structures) {
        const emp = structure.employee;
        if (!emp || emp.status !== 'Active') continue;

        const exists = await Payroll.findOne({ employee: emp._id, month, year });
        if (exists) {
          skipped.push(emp.employeeCode);
          continue;
        }

        const slip = await buildPayrollForEmployee({
          employee: emp,
          structure,
          month,
          year,
          bonus: 0,
          workingDays,
          notes: notes || 'Monthly batch payroll',
          userId: req.user._id,
        });
        created.push(slip._id);
      }

      const slips = await Payroll.find({ _id: { $in: created } }).populate({
        path: 'employee',
        select: 'firstName lastName employeeCode designation department',
        populate: { path: 'department', select: 'name code' },
      });

      return res.status(201).json({
        message: `Generated ${slips.length} salary slip(s).${skipped.length ? ` Skipped ${skipped.length} existing.` : ''}`,
        payrolls: slips,
        skippedCount: skipped.length,
      });
    }

    if (!employeeId) {
      return res.status(400).json({ message: 'Select an employee or enable Generate All Active.' });
    }

    const emp = await Employee.findById(employeeId);
    if (!emp) return res.status(404).json({ message: 'Employee not found.' });

    const structure = await SalaryStructure.findOne({ employee: emp._id });
    if (!structure) {
      return res.status(400).json({ message: 'Please define a salary structure for this employee first.' });
    }

    const existing = await Payroll.findOne({ employee: emp._id, month, year });
    if (existing) {
      return res.status(409).json({
        message: `Salary slip already exists for ${emp.firstName} ${emp.lastName} for ${month}/${year}.`,
      });
    }

    const slip = await buildPayrollForEmployee({
      employee: emp,
      structure,
      month,
      year,
      bonus,
      unpaidLeaveDays,
      workingDays,
      notes,
      userId: req.user._id,
    });

    const populated = await Payroll.findById(slip._id).populate({
      path: 'employee',
      select: 'firstName lastName employeeCode designation department',
      populate: { path: 'department', select: 'name code' },
    });

    res.status(201).json({ payroll: populated });
  } catch (err) {
    next(err);
  }
}

export async function getPayrolls(req, res, next) {
  try {
    const { month, year, status, employeeId, departmentId } = req.query;
    const filter = {};
    const isPrivileged = ['Admin', 'HR'].includes(req.user.role);
    const currentEmp = await resolveEmployeeForUser(req.user);

    if (!isPrivileged) {
      if (!currentEmp) return res.json({ payrolls: [], summary: { totalGross: 0, totalNet: 0, totalDeductions: 0, count: 0 } });
      filter.employee = currentEmp._id;
    } else if (employeeId) {
      filter.employee = employeeId;
    } else if (departmentId) {
      const deptEmps = await Employee.find({ department: departmentId }).select('_id');
      filter.employee = { $in: deptEmps.map((e) => e._id) };
    }

    if (month) filter.month = parseInt(month, 10);
    if (year) filter.year = parseInt(year, 10);
    if (status) filter.status = status;

    const payrolls = await Payroll.find(filter)
      .populate({
        path: 'employee',
        select: 'firstName lastName employeeCode designation email dateOfJoining department',
        populate: { path: 'department', select: 'name code' },
      })
      .sort({ year: -1, month: -1, createdAt: -1 });

    const summary = payrolls.reduce(
      (acc, p) => {
        acc.totalBasic += p.basicSalary || 0;
        acc.totalAllowances += p.totalAllowances || 0;
        acc.totalDeductions += p.totalDeductions || 0;
        acc.totalGross += p.grossSalary || 0;
        acc.totalNet += p.netSalary || 0;
        acc.count += 1;
        if (p.status === 'Paid') acc.paidCount += 1;
        return acc;
      },
      { totalBasic: 0, totalAllowances: 0, totalDeductions: 0, totalGross: 0, totalNet: 0, count: 0, paidCount: 0 }
    );

    res.json({ payrolls, summary });
  } catch (err) {
    next(err);
  }
}

export async function getPayrollById(req, res, next) {
  try {
    const payroll = await Payroll.findById(req.params.id).populate({
      path: 'employee',
      select: 'firstName lastName employeeCode designation email dateOfJoining department',
      populate: { path: 'department', select: 'name code location' },
    });

    if (!payroll) {
      return res.status(404).json({ message: 'Salary slip not found.' });
    }

    const isPrivileged = ['Admin', 'HR'].includes(req.user.role);
    const currentEmp = await resolveEmployeeForUser(req.user);
    if (!isPrivileged && (!currentEmp || String(currentEmp._id) !== String(payroll.employee._id))) {
      return res.status(403).json({ message: 'Not authorized to view this salary slip.' });
    }

    res.json({ payroll });
  } catch (err) {
    next(err);
  }
}

export async function markPayrollPaid(req, res, next) {
  try {
    const payroll = await Payroll.findById(req.params.id);
    if (!payroll) {
      return res.status(404).json({ message: 'Salary slip not found.' });
    }

    payroll.status = 'Paid';
    payroll.paidAt = new Date();
    await payroll.save();

    const populated = await Payroll.findById(payroll._id).populate({
      path: 'employee',
      select: 'firstName lastName employeeCode designation department',
      populate: { path: 'department', select: 'name code' },
    });

    res.json({ payroll: populated });
  } catch (err) {
    next(err);
  }
}
