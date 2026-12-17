import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { seedDatabaseIfEmpty } from '../src/utils/seedData.js';

let adminToken;
let employeeToken;
let createdDeptId;
let createdEmployeeId;

test.before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.USE_IN_MEMORY_DB = 'true';
  await connectDB();
  await seedDatabaseIfEmpty();
});

test.after(async () => {
  await disconnectDB();
});

test('Module 1: Auth login, RBAC, registration, and forgot/reset password', async () => {
  const adminRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@workpulse.io', password: 'Password@123' });
  assert.equal(adminRes.status, 200);
  assert.ok(adminRes.body.token);
  assert.equal(adminRes.body.user.role, 'Admin');
  adminToken = adminRes.body.token;

  const empRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'employee@workpulse.io', password: 'Password@123' });
  assert.equal(empRes.status, 200);
  assert.equal(empRes.body.user.role, 'Employee');
  employeeToken = empRes.body.token;

  // Register a new user
  const regRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Taylor Reed',
      email: 'taylor.reed@workpulse.io',
      password: 'Secret@123',
      designation: 'QA Analyst',
    });
  assert.equal(regRes.status, 201);
  assert.equal(regRes.body.user.role, 'Employee');
  assert.ok(regRes.body.user.employee);

  // Forgot & Reset Password
  const forgotRes = await request(app)
    .post('/api/auth/forgot-password')
    .send({ email: 'taylor.reed@workpulse.io' });
  assert.equal(forgotRes.status, 200);
  assert.ok(forgotRes.body.resetToken);

  const resetRes = await request(app)
    .post(`/api/auth/reset-password/${forgotRes.body.resetToken}`)
    .send({ password: 'NewSecret@123' });
  assert.equal(resetRes.status, 200);

  const loginNew = await request(app)
    .post('/api/auth/login')
    .send({ email: 'taylor.reed@workpulse.io', password: 'NewSecret@123' });
  assert.equal(loginNew.status, 200);

  // RBAC: Employee cannot create department
  const forbiddenDept = await request(app)
    .post('/api/departments')
    .set('Authorization', `Bearer ${employeeToken}`)
    .send({ name: 'Security', code: 'SEC' });
  assert.equal(forbiddenDept.status, 403);
});

test('Module 2 & 3: Departments, Managers, and Employee CRUD/Filter/Status', async () => {
  const deptRes = await request(app)
    .post('/api/departments')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Data Science', code: 'DATA', description: 'ML and Analytics', location: 'Floor 5' });
  assert.equal(deptRes.status, 201);
  createdDeptId = deptRes.body.department._id;

  const empCreate = await request(app)
    .post('/api/employees')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      firstName: 'Maya',
      lastName: 'Lin',
      email: 'maya.lin@workpulse.io',
      designation: 'ML Engineer',
      department: createdDeptId,
      role: 'Manager',
    });
  assert.equal(empCreate.status, 201);
  createdEmployeeId = empCreate.body.employee._id;

  // Assign manager to department
  const mgrRes = await request(app)
    .patch(`/api/departments/${createdDeptId}/manager`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ managerId: createdEmployeeId });
  assert.equal(mgrRes.status, 200);
  assert.equal(mgrRes.body.department.manager._id, createdEmployeeId);

  // View department-wise employees
  const deptEmps = await request(app)
    .get(`/api/departments/${createdDeptId}/employees`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(deptEmps.status, 200);
  assert.equal(deptEmps.body.employees.length, 1);

  // Search and toggle status
  const searchRes = await request(app)
    .get('/api/employees?search=Maya')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.body.employees[0].firstName, 'Maya');

  const statusRes = await request(app)
    .patch(`/api/employees/${createdEmployeeId}/status`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'Inactive' });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.body.employee.status, 'Inactive');
});

test('Module 4: Attendance Check-in, Check-out, Working Hours, and Monthly Report', async () => {
  const checkInRes = await request(app)
    .post('/api/attendance/check-in')
    .set('Authorization', `Bearer ${employeeToken}`)
    .send({ notes: 'Starting shift' });
  assert.equal(checkInRes.status, 201);
  assert.ok(checkInRes.body.attendance.checkInTime);

  const checkOutRes = await request(app)
    .post('/api/attendance/check-out')
    .set('Authorization', `Bearer ${employeeToken}`)
    .send({ notes: 'Ending shift' });
  assert.equal(checkOutRes.status, 200);
  assert.ok(checkOutRes.body.attendance.checkOutTime);
  assert.ok(typeof checkOutRes.body.attendance.workingHours === 'number');

  const now = new Date();
  const reportRes = await request(app)
    .get(`/api/attendance/report/monthly?month=${now.getMonth() + 1}&year=${now.getFullYear()}`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(reportRes.status, 200);
  assert.ok(Array.isArray(reportRes.body.report));
  assert.ok(reportRes.body.report.length > 0);
});

test('Module 5: Leave Application, Balance Check, Approval & Tracking', async () => {
  const start = new Date();
  start.setDate(start.getDate() + 20);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const applyRes = await request(app)
    .post('/api/leaves')
    .set('Authorization', `Bearer ${employeeToken}`)
    .send({
      leaveType: 'Earned',
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      reason: 'Short family trip',
    });
  assert.equal(applyRes.status, 201);
  const leaveId = applyRes.body.leave._id;
  assert.equal(applyRes.body.leave.totalDays, 2);
  assert.equal(applyRes.body.leave.status, 'Pending');

  const approveRes = await request(app)
    .patch(`/api/leaves/${leaveId}/review`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'Approved', reviewerRemarks: 'Approved for 2 days' });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.body.leave.status, 'Approved');
  assert.equal(approveRes.body.leave.employee.leaveBalance.earned, 13);
});

test('Module 6 & 7: Salary Structure, Payroll Slip Generation, Payment & Dashboard Stats', async () => {
  // Reactivate Maya so we can define salary & generate payroll for an unused month
  await request(app)
    .patch(`/api/employees/${createdEmployeeId}/status`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'Active' });

  const salRes = await request(app)
    .put('/api/payroll/structures')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      employeeId: createdEmployeeId,
      basicSalary: 7000,
      allowances: { hra: 1500, transport: 300, medical: 200, special: 0 },
      deductions: { tax: 1000, providentFund: 500, insurance: 100, other: 0 },
    });
  assert.equal(salRes.status, 200);

  const genRes = await request(app)
    .post('/api/payroll/generate')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      employeeId: createdEmployeeId,
      month: 1,
      year: 2027,
      bonus: 500,
      unpaidLeaveDays: 0,
    });
  assert.equal(genRes.status, 201);
  assert.equal(genRes.body.payroll.grossSalary, 9500);
  assert.equal(genRes.body.payroll.totalDeductions, 1600);
  assert.equal(genRes.body.payroll.netSalary, 7900);

  const payRes = await request(app)
    .patch(`/api/payroll/${genRes.body.payroll._id}/pay`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(payRes.status, 200);
  assert.equal(payRes.body.payroll.status, 'Paid');

  const dashRes = await request(app)
    .get('/api/dashboard/stats')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(dashRes.status, 200);
  assert.ok(dashRes.body.overview.totalEmployees >= 8);
  assert.ok(dashRes.body.departmentStats.length >= 4);
  assert.ok(Array.isArray(dashRes.body.attendanceTrend));
});
