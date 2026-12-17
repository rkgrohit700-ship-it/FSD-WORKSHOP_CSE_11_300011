import Department from '../models/Department.js';
import Employee from '../models/Employee.js';
import User from '../models/User.js';
import Attendance from '../models/Attendance.js';
import Leave from '../models/Leave.js';
import SalaryStructure from '../models/SalaryStructure.js';
import Payroll from '../models/Payroll.js';
import { toDateKey } from './helpers.js';
import { calculateSalaryTotals } from './payrollCalc.js';

export async function seedDatabaseIfEmpty() {
  const userCount = await User.countDocuments();
  if (userCount > 0) return false;

  // 1. Create Departments
  const [engDept, hrDept, prdDept, finDept] = await Department.create([
    {
      name: 'Engineering',
      code: 'ENG',
      description: 'Software architecture, platform services, and product engineering.',
      location: 'Building A · Floor 4',
    },
    {
      name: 'Human Resources',
      code: 'HR',
      description: 'Talent acquisition, employee relations, and people operations.',
      location: 'Building A · Floor 2',
    },
    {
      name: 'Product & Design',
      code: 'PRD',
      description: 'Product strategy, UX research, and interface design.',
      location: 'Building B · Floor 3',
    },
    {
      name: 'Finance & Operations',
      code: 'FIN',
      description: 'Payroll administration, financial planning, and compliance.',
      location: 'Building A · Floor 1',
    },
  ]);

  // 2. Create Employees + Users
  const demoPassword = 'Password@123';
  const people = [
    {
      employeeCode: 'EMP-1001',
      firstName: 'Alex',
      lastName: 'Morgan',
      email: 'admin@workpulse.io',
      phone: '+1 (555) 201-4401',
      department: hrDept._id,
      designation: 'VP of People & Systems',
      role: 'Admin',
      employmentType: 'Full-Time',
      status: 'Active',
      basicSalary: 9200,
      allowances: { hra: 2200, transport: 400, medical: 350, special: 600 },
      deductions: { tax: 1850, providentFund: 750, insurance: 220, other: 0 },
    },
    {
      employeeCode: 'EMP-1002',
      firstName: 'Elena',
      lastName: 'Rostova',
      email: 'hr@workpulse.io',
      phone: '+1 (555) 201-4402',
      department: hrDept._id,
      designation: 'HR Operations Lead',
      role: 'HR',
      employmentType: 'Full-Time',
      status: 'Active',
      basicSalary: 6800,
      allowances: { hra: 1600, transport: 300, medical: 300, special: 400 },
      deductions: { tax: 1150, providentFund: 520, insurance: 180, other: 0 },
    },
    {
      employeeCode: 'EMP-1003',
      firstName: 'Marcus',
      lastName: 'Chen',
      email: 'manager@workpulse.io',
      phone: '+1 (555) 201-4403',
      department: engDept._id,
      designation: 'Engineering Manager',
      role: 'Manager',
      employmentType: 'Full-Time',
      status: 'Active',
      basicSalary: 8400,
      allowances: { hra: 2000, transport: 350, medical: 350, special: 500 },
      deductions: { tax: 1600, providentFund: 650, insurance: 200, other: 0 },
    },
    {
      employeeCode: 'EMP-1004',
      firstName: 'Sofia',
      lastName: 'Patel',
      email: 'employee@workpulse.io',
      phone: '+1 (555) 201-4404',
      department: engDept._id,
      designation: 'Senior Full-Stack Engineer',
      role: 'Employee',
      employmentType: 'Full-Time',
      status: 'Active',
      basicSalary: 6400,
      allowances: { hra: 1500, transport: 300, medical: 250, special: 350 },
      deductions: { tax: 1050, providentFund: 480, insurance: 160, other: 0 },
    },
    {
      employeeCode: 'EMP-1005',
      firstName: 'Liam',
      lastName: 'OConnor',
      email: 'liam.oconnor@workpulse.io',
      phone: '+1 (555) 201-4405',
      department: engDept._id,
      designation: 'DevOps Engineer',
      role: 'Employee',
      employmentType: 'Full-Time',
      status: 'Active',
      basicSalary: 6100,
      allowances: { hra: 1400, transport: 300, medical: 250, special: 300 },
      deductions: { tax: 980, providentFund: 450, insurance: 160, other: 0 },
    },
    {
      employeeCode: 'EMP-1006',
      firstName: 'Priya',
      lastName: 'Nair',
      email: 'priya.nair@workpulse.io',
      phone: '+1 (555) 201-4406',
      department: prdDept._id,
      designation: 'Lead Product Designer',
      role: 'Manager',
      employmentType: 'Full-Time',
      status: 'Active',
      basicSalary: 7300,
      allowances: { hra: 1700, transport: 300, medical: 300, special: 450 },
      deductions: { tax: 1290, providentFund: 560, insurance: 180, other: 0 },
    },
    {
      employeeCode: 'EMP-1007',
      firstName: 'David',
      lastName: 'Miller',
      email: 'david.miller@workpulse.io',
      phone: '+1 (555) 201-4407',
      department: finDept._id,
      designation: 'Finance Controller',
      role: 'Manager',
      employmentType: 'Full-Time',
      status: 'Active',
      basicSalary: 7600,
      allowances: { hra: 1800, transport: 300, medical: 300, special: 400 },
      deductions: { tax: 1380, providentFund: 580, insurance: 190, other: 0 },
    },
    {
      employeeCode: 'EMP-1008',
      firstName: 'Hannah',
      lastName: 'Brooks',
      email: 'hannah.brooks@workpulse.io',
      phone: '+1 (555) 201-4408',
      department: prdDept._id,
      designation: 'UX Researcher',
      role: 'Employee',
      employmentType: 'Contract',
      status: 'Inactive',
      basicSalary: 4800,
      allowances: { hra: 1000, transport: 200, medical: 200, special: 150 },
      deductions: { tax: 720, providentFund: 320, insurance: 120, other: 0 },
    },
  ];

  const createdEmployees = [];
  for (const p of people) {
    const emp = await Employee.create({
      employeeCode: p.employeeCode,
      firstName: p.firstName,
      lastName: p.lastName,
      email: p.email,
      phone: p.phone,
      department: p.department,
      designation: p.designation,
      role: p.role,
      employmentType: p.employmentType,
      status: p.status,
      dateOfJoining: new Date(2024, 2, 15),
    });

    const user = await User.create({
      name: `${p.firstName} ${p.lastName}`,
      email: p.email,
      password: demoPassword,
      role: p.role,
      employee: emp._id,
      isActive: p.status === 'Active',
    });

    emp.user = user._id;
    await emp.save();

    await SalaryStructure.create({
      employee: emp._id,
      basicSalary: p.basicSalary,
      allowances: p.allowances,
      deductions: p.deductions,
      currency: 'USD',
    });

    createdEmployees.push({ emp, user, profile: p });
  }

  // Assign department managers and reporting managers
  const byCode = Object.fromEntries(createdEmployees.map((c) => [c.emp.employeeCode, c]));
  await Department.findByIdAndUpdate(engDept._id, { manager: byCode['EMP-1003'].emp._id });
  await Department.findByIdAndUpdate(hrDept._id, { manager: byCode['EMP-1002'].emp._id });
  await Department.findByIdAndUpdate(prdDept._id, { manager: byCode['EMP-1006'].emp._id });
  await Department.findByIdAndUpdate(finDept._id, { manager: byCode['EMP-1007'].emp._id });

  await Employee.findByIdAndUpdate(byCode['EMP-1004'].emp._id, { reportingManager: byCode['EMP-1003'].emp._id });
  await Employee.findByIdAndUpdate(byCode['EMP-1005'].emp._id, { reportingManager: byCode['EMP-1003'].emp._id });

  // 3. Seed Attendance for last 6 days + today (skipping EMP-1004 today so Sofia can test Check-In live!)
  const now = new Date();
  const activeEmps = createdEmployees.filter((c) => c.emp.status === 'Active');

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    const dk = toDateKey(d);

    for (let idx = 0; idx < activeEmps.length; idx += 1) {
      const { emp } = activeEmps[idx];
      // Leave EMP-1004 (demo employee) and EMP-1005 un-checked-in today so live check-in & absent metrics show clearly
      if (offset === 0 && (emp.employeeCode === 'EMP-1004' || emp.employeeCode === 'EMP-1005')) {
        continue;
      }

      const checkIn = new Date(d);
      const isLate = idx % 4 === 2 && offset % 2 === 0;
      checkIn.setHours(isLate ? 9 : 8, isLate ? 48 : 55, 0, 0);

      const checkOut = new Date(d);
      if (offset === 0) {
        // Still working today for some
        if (idx % 2 === 0) {
          await Attendance.create({
            employee: emp._id,
            dateKey: dk,
            date: new Date(dk + 'T00:00:00.000Z'),
            checkInTime: checkIn,
            status: isLate ? 'Late' : 'Present',
          });
        }
      } else {
        checkOut.setHours(17, 30 + (idx % 3) * 15, 0, 0);
        const workingHours = Math.round(((checkOut - checkIn) / (1000 * 60 * 60)) * 100) / 100;
        const overtimeHours = workingHours > 8 ? Math.round((workingHours - 8) * 100) / 100 : 0;

        await Attendance.create({
          employee: emp._id,
          dateKey: dk,
          date: new Date(dk + 'T00:00:00.000Z'),
          checkInTime: checkIn,
          checkOutTime: checkOut,
          workingHours,
          overtimeHours,
          status: isLate ? 'Late' : 'Present',
        });
      }
    }
  }

  // 4. Seed Sample Leaves
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 2);
  const tomorrowEnd = new Date(now);
  tomorrowEnd.setDate(now.getDate() + 3);

  const nextWeek = new Date(now);
  nextWeek.setDate(now.getDate() + 7);
  const nextWeekEnd = new Date(now);
  nextWeekEnd.setDate(now.getDate() + 9);

  const lastWeek = new Date(now);
  lastWeek.setDate(now.getDate() - 10);
  const lastWeekEnd = new Date(now);
  lastWeekEnd.setDate(now.getDate() - 9);

  await Leave.create([
    {
      employee: byCode['EMP-1004'].emp._id,
      leaveType: 'Casual',
      startDate: tomorrow,
      endDate: tomorrowEnd,
      totalDays: 2,
      reason: 'Family function out of town.',
      status: 'Pending',
    },
    {
      employee: byCode['EMP-1005'].emp._id,
      leaveType: 'Earned',
      startDate: nextWeek,
      endDate: nextWeekEnd,
      totalDays: 3,
      reason: 'Planned annual vacation.',
      status: 'Pending',
    },
    {
      employee: byCode['EMP-1004'].emp._id,
      leaveType: 'Sick',
      startDate: lastWeek,
      endDate: lastWeekEnd,
      totalDays: 2,
      reason: 'Seasonal flu recovery.',
      status: 'Approved',
      reviewedBy: byCode['EMP-1003'].user._id,
      reviewedAt: lastWeek,
      reviewerRemarks: 'Approved. Take care!',
    },
    {
      employee: byCode['EMP-1006'].emp._id,
      leaveType: 'Casual',
      startDate: lastWeek,
      endDate: lastWeek,
      totalDays: 1,
      reason: 'Personal errand.',
      status: 'Rejected',
      reviewedBy: byCode['EMP-1001'].user._id,
      reviewedAt: lastWeek,
      reviewerRemarks: 'Design sprint demo scheduled on that day.',
    },
  ]);

  // 5. Seed Monthly Payroll Slips (Current & Previous Month)
  const currMonth = now.getMonth() + 1;
  const currYear = now.getFullYear();
  const prevDate = new Date(currYear, currMonth - 2, 1);
  const prevMonth = prevDate.getMonth() + 1;
  const prevYear = prevDate.getFullYear();

  for (const { emp, profile } of activeEmps) {
    const prevTotals = calculateSalaryTotals({
      basicSalary: profile.basicSalary,
      allowances: profile.allowances,
      deductions: profile.deductions,
      bonus: 250,
      unpaidLeaveDays: 0,
      workingDays: 22,
    });

    await Payroll.create({
      employee: emp._id,
      month: prevMonth,
      year: prevYear,
      slipNumber: `PAY-${prevYear}${String(prevMonth).padStart(2, '0')}-${emp.employeeCode}`,
      ...prevTotals,
      workingDays: 22,
      presentDays: 22,
      unpaidLeaveDays: 0,
      status: 'Paid',
      paidAt: new Date(prevYear, prevMonth - 1, 28),
      generatedBy: byCode['EMP-1001'].user._id,
    });

    const currTotals = calculateSalaryTotals({
      basicSalary: profile.basicSalary,
      allowances: profile.allowances,
      deductions: profile.deductions,
      bonus: 0,
      unpaidLeaveDays: 0,
      workingDays: 22,
    });

    await Payroll.create({
      employee: emp._id,
      month: currMonth,
      year: currYear,
      slipNumber: `PAY-${currYear}${String(currMonth).padStart(2, '0')}-${emp.employeeCode}`,
      ...currTotals,
      workingDays: 22,
      presentDays: 18,
      unpaidLeaveDays: 0,
      status: emp.employeeCode === 'EMP-1001' || emp.employeeCode === 'EMP-1002' ? 'Paid' : 'Generated',
      paidAt: emp.employeeCode === 'EMP-1001' || emp.employeeCode === 'EMP-1002' ? now : null,
      generatedBy: byCode['EMP-1001'].user._id,
    });
  }

  console.log('Seeded demo WorkPulse HRMS database (demo password: Password@123).');
  return true;
}
