import React from 'react';
import { Printer } from 'lucide-react';
import Modal from './Modal';
import StatusBadge from './StatusBadge';
import { formatCurrency, formatDate, MONTH_NAMES } from '../utils/format';

export default function PayslipModal({ open, onClose, payroll }) {
  if (!payroll) return null;

  const emp = payroll.employee || {};
  const monthLabel = `${MONTH_NAMES[(payroll.month || 1) - 1]} ${payroll.year}`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Salary Slip · ${payroll.slipNumber}`}
      size="lg"
      footer={
        <div className="no-print" style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={16} /> Print / Save PDF
          </button>
        </div>
      }
    >
      <div id="printable-payslip" style={{ color: '#0f172a' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            borderBottom: '2px solid #e2e8f0',
            paddingBottom: 16,
            marginBottom: 18,
          }}
        >
          <div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#4f46e5' }}>WorkPulse HRMS</div>
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>
              Official Monthly Compensation Statement
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{monthLabel}</div>
            <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
              Slip #{payroll.slipNumber}
            </div>
            <div style={{ marginTop: 6 }}>
              <StatusBadge status={payroll.status} />
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 12,
            background: '#f8fafc',
            padding: 14,
            borderRadius: 10,
            border: '1px solid #e2e8f0',
            marginBottom: 20,
            fontSize: 13.5,
          }}
        >
          <div>
            <strong>Employee:</strong> {emp.firstName} {emp.lastName} ({emp.employeeCode})
          </div>
          <div>
            <strong>Department:</strong> {emp.department?.name || 'Unassigned'}
          </div>
          <div>
            <strong>Designation:</strong> {emp.designation || '—'}
          </div>
          <div>
            <strong>Attendance:</strong> {payroll.presentDays}/{payroll.workingDays} Working Days
          </div>
          <div>
            <strong>Unpaid Leave:</strong> {payroll.unpaidLeaveDays || 0} Day(s)
          </div>
          <div>
            <strong>Paid Date:</strong> {payroll.paidAt ? formatDate(payroll.paidAt) : 'Pending Disbursement'}
          </div>
        </div>

        <div className="grid-2" style={{ gap: 16, marginBottom: 20 }}>
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{ background: '#ecfdf5', padding: '10px 14px', fontWeight: 600, fontSize: 13.5, color: '#047857' }}>
              Earnings
            </div>
            <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
              <Row label="Basic Salary" value={formatCurrency(payroll.basicSalary)} />
              <Row label="House Rent Allowance (HRA)" value={formatCurrency(payroll.allowances?.hra)} />
              <Row label="Transport Allowance" value={formatCurrency(payroll.allowances?.transport)} />
              <Row label="Medical Allowance" value={formatCurrency(payroll.allowances?.medical)} />
              <Row label="Special Allowance" value={formatCurrency(payroll.allowances?.special)} />
              <Row label="Performance Bonus" value={formatCurrency(payroll.allowances?.bonus)} />
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 8, marginTop: 4 }}>
                <Row label="Gross Earnings" value={formatCurrency(payroll.grossSalary)} bold />
              </div>
            </div>
          </div>

          <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{ background: '#fef2f2', padding: '10px 14px', fontWeight: 600, fontSize: 13.5, color: '#b91c1c' }}>
              Deductions
            </div>
            <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
              <Row label="Income Tax" value={formatCurrency(payroll.deductions?.tax)} />
              <Row label="Provident Fund" value={formatCurrency(payroll.deductions?.providentFund)} />
              <Row label="Health Insurance" value={formatCurrency(payroll.deductions?.insurance)} />
              <Row label="Unpaid Leave Deduction" value={formatCurrency(payroll.deductions?.leaveDeduction)} />
              <Row label="Other Deductions" value={formatCurrency(payroll.deductions?.other)} />
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 8, marginTop: 4 }}>
                <Row label="Total Deductions" value={formatCurrency(payroll.totalDeductions)} bold />
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            background: '#eef2ff',
            border: '1px solid #c7d2fe',
            borderRadius: 12,
            padding: '16px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#4338ca', textTransform: 'uppercase' }}>
              Net Salary Payable
            </div>
            {payroll.notes && (
              <div style={{ fontSize: 12.5, color: '#475569', marginTop: 3 }}>Note: {payroll.notes}</div>
            )}
          </div>
          <div style={{ fontSize: 26, fontWeight: 700, color: '#312e81' }}>
            {formatCurrency(payroll.netSalary)}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Row({ label, value, bold = false }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: bold ? 700 : 400 }}>
      <span style={{ color: bold ? '#0f172a' : '#475569' }}>{label}</span>
      <span>{value}</span>
    </div>
  );
}
