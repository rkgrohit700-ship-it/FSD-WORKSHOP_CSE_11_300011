import Employee from '../models/Employee.js';

/**
 * Normalizes a Date or date string into a YYYY-MM-DD key in UTC/local-consistent format.
 */
export function toDateKey(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Generates the next sequential employee code (e.g., EMP-1001).
 */
export async function generateEmployeeCode() {
  const latest = await Employee.findOne({ employeeCode: /^EMP-\d+$/ })
    .sort({ employeeCode: -1 })
    .select('employeeCode')
    .lean();

  if (!latest) return 'EMP-1001';
  const num = parseInt(latest.employeeCode.split('-')[1], 10);
  const nextNum = Number.isNaN(num) ? 1001 : num + 1;
  return `EMP-${nextNum}`;
}

/**
 * Computes inclusive calendar days between two dates.
 */
export function countDaysInclusive(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  const diffMs = end.getTime() - start.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

/**
 * Ensures an Employee record exists for the authenticated user.
 */
export async function resolveEmployeeForUser(user) {
  if (user.employee) return user.employee;
  return Employee.findOne({ $or: [{ user: user._id }, { email: user.email }] });
}
