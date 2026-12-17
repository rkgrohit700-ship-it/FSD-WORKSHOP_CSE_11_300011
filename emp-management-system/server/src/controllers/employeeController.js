import Employee from '../models/Employee.js';
import User from '../models/User.js';
import Department from '../models/Department.js';
import Attendance from '../models/Attendance.js';
import Leave from '../models/Leave.js';
import SalaryStructure from '../models/SalaryStructure.js';
import { generateEmployeeCode } from '../utils/helpers.js';

export async function getEmployees(req, res, next) {
  try {
    const { search, department, status, role } = req.query;
    const filter = {};

    if (department) filter.department = department;
    if (status) filter.status = status;
    if (role) filter.role = role;

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        { employeeCode: regex },
        { designation: regex },
      ];
    }

    // Managers see either all employees in directory or can filter; keep full directory readable, sensitive actions restricted
    const employees = await Employee.find(filter)
      .populate('department', 'name code')
      .populate('reportingManager', 'firstName lastName employeeCode designation')
      .sort({ createdAt: -1 });

    res.json({ employees });
  } catch (err) {
    next(err);
  }
}

export async function getEmployeeById(req, res, next) {
  try {
    const employee = await Employee.findById(req.params.id)
      .populate('department', 'name code location')
      .populate('reportingManager', 'firstName lastName employeeCode designation email');

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found.' });
    }

    const [salaryStructure, recentAttendance, leaves] = await Promise.all([
      SalaryStructure.findOne({ employee: employee._id }),
      Attendance.find({ employee: employee._id }).sort({ date: -1 }).limit(10),
      Leave.find({ employee: employee._id }).sort({ createdAt: -1 }).limit(10),
    ]);

    res.json({
      employee,
      salaryStructure,
      recentAttendance,
      leaves,
    });
  } catch (err) {
    next(err);
  }
}

export async function createEmployee(req, res, next) {
  try {
    const {
      firstName,
      lastName,
      email,
      phone,
      department,
      designation,
      role = 'Employee',
      reportingManager,
      dateOfJoining,
      dateOfBirth,
      gender,
      address,
      employmentType,
      status = 'Active',
      password,
      leaveBalance,
      emergencyContact,
    } = req.body;

    if (!firstName || !lastName || !email || !designation) {
      return res.status(400).json({ message: 'First name, last name, email, and designation are required.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingEmp = await Employee.findOne({ email: normalizedEmail });
    if (existingEmp) {
      return res.status(409).json({ message: 'An employee with this email already exists.' });
    }

    if (department) {
      const deptExists = await Department.exists({ _id: department });
      if (!deptExists) return res.status(404).json({ message: 'Selected department does not exist.' });
    }

    const employeeCode = req.body.employeeCode || (await generateEmployeeCode());

    const employee = await Employee.create({
      employeeCode,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalizedEmail,
      phone: phone || '',
      department: department || null,
      designation: designation.trim(),
      role,
      reportingManager: reportingManager || null,
      dateOfJoining: dateOfJoining || new Date(),
      dateOfBirth: dateOfBirth || null,
      gender: gender || 'Prefer not to say',
      address: address || '',
      employmentType: employmentType || 'Full-Time',
      status,
      ...(leaveBalance ? { leaveBalance } : {}),
      ...(emergencyContact ? { emergencyContact } : {}),
    });

    // Create or link corresponding User account for portal login
    let user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      user = await User.create({
        name: `${employee.firstName} ${employee.lastName}`.trim(),
        email: normalizedEmail,
        password: password && password.length >= 6 ? password : 'Welcome@123',
        role,
        employee: employee._id,
        isActive: status === 'Active',
      });
    } else {
      user.employee = employee._id;
      user.role = role;
      user.isActive = status === 'Active';
      await user.save();
    }

    employee.user = user._id;
    await employee.save();

    const populated = await Employee.findById(employee._id)
      .populate('department', 'name code')
      .populate('reportingManager', 'firstName lastName employeeCode');

    res.status(201).json({ employee: populated });
  } catch (err) {
    next(err);
  }
}

export async function updateEmployee(req, res, next) {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found.' });
    }

    const isPrivileged = ['Admin', 'HR'].includes(req.user.role);
    const isSelf = req.user.employee && String(req.user.employee._id || req.user.employee) === String(employee._id);

    if (!isPrivileged && !isSelf) {
      return res.status(403).json({ message: 'Not authorized to update this employee profile.' });
    }

    const selfEditableFields = ['phone', 'address', 'emergencyContact', 'dateOfBirth', 'gender'];
    const adminEditableFields = [
      'firstName',
      'lastName',
      'email',
      'phone',
      'department',
      'designation',
      'role',
      'reportingManager',
      'dateOfJoining',
      'dateOfBirth',
      'gender',
      'address',
      'employmentType',
      'status',
      'leaveBalance',
      'emergencyContact',
    ];

    const allowed = isPrivileged ? adminEditableFields : selfEditableFields;
    for (const field of allowed) {
      if (req.body[field] !== undefined) {
        if (field === 'department' || field === 'reportingManager') {
          employee[field] = req.body[field] || null;
        } else {
          employee[field] = req.body[field];
        }
      }
    }

    await employee.save();

    // Sync user status / role / name if linked
    if (employee.user) {
      const userUpdate = {
        name: `${employee.firstName} ${employee.lastName}`.trim(),
        email: employee.email,
      };
      if (isPrivileged) {
        userUpdate.role = employee.role;
        userUpdate.isActive = employee.status === 'Active';
      }
      await User.findByIdAndUpdate(employee.user, userUpdate);
    }

    const updated = await Employee.findById(employee._id)
      .populate('department', 'name code')
      .populate('reportingManager', 'firstName lastName employeeCode');

    res.json({ employee: updated });
  } catch (err) {
    next(err);
  }
}

export async function toggleEmployeeStatus(req, res, next) {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found.' });
    }

    const nextStatus = req.body.status || (employee.status === 'Active' ? 'Inactive' : 'Active');
    employee.status = nextStatus;
    await employee.save();

    if (employee.user) {
      await User.findByIdAndUpdate(employee.user, { isActive: nextStatus === 'Active' });
    }

    res.json({ employee });
  } catch (err) {
    next(err);
  }
}

export async function deleteEmployee(req, res, next) {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found.' });
    }

    if (req.user.employee && String(req.user.employee._id || req.user.employee) === String(employee._id)) {
      return res.status(400).json({ message: 'You cannot delete your own active admin record.' });
    }

    // Clear department manager reference if applicable
    await Department.updateMany({ manager: employee._id }, { $set: { manager: null } });
    if (employee.user) {
      await User.findByIdAndDelete(employee.user);
    }
    await employee.deleteOne();

    res.json({ message: 'Employee record deleted successfully.' });
  } catch (err) {
    next(err);
  }
}
