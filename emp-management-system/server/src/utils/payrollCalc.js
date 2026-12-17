/**
 * Computes gross salary, total allowances, total deductions, and net salary cleanly.
 */
export function calculateSalaryTotals({
  basicSalary = 0,
  allowances = {},
  deductions = {},
  bonus = 0,
  unpaidLeaveDays = 0,
  workingDays = 22,
}) {
  const basic = Number(basicSalary) || 0;
  const normalizedAllowances = {
    hra: Number(allowances.hra) || 0,
    transport: Number(allowances.transport) || 0,
    medical: Number(allowances.medical) || 0,
    special: Number(allowances.special) || 0,
    bonus: Number(bonus) || 0,
  };

  const perDayRate = workingDays > 0 ? basic / workingDays : 0;
  const autoLeaveDeduction =
    deductions.leaveDeduction !== undefined
      ? Number(deductions.leaveDeduction) || 0
      : Math.round(perDayRate * (Number(unpaidLeaveDays) || 0) * 100) / 100;

  const normalizedDeductions = {
    tax: Number(deductions.tax) || 0,
    providentFund: Number(deductions.providentFund) || 0,
    insurance: Number(deductions.insurance) || 0,
    leaveDeduction: autoLeaveDeduction,
    other: Number(deductions.other) || 0,
  };

  const totalAllowances = round2(
    normalizedAllowances.hra +
      normalizedAllowances.transport +
      normalizedAllowances.medical +
      normalizedAllowances.special +
      normalizedAllowances.bonus
  );

  const totalDeductions = round2(
    normalizedDeductions.tax +
      normalizedDeductions.providentFund +
      normalizedDeductions.insurance +
      normalizedDeductions.leaveDeduction +
      normalizedDeductions.other
  );

  const grossSalary = round2(basic + totalAllowances);
  const netSalary = Math.max(0, round2(grossSalary - totalDeductions));

  return {
    basicSalary: round2(basic),
    allowances: normalizedAllowances,
    deductions: normalizedDeductions,
    totalAllowances,
    totalDeductions,
    grossSalary,
    netSalary,
  };
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
