import React, { useCallback, useEffect, useState } from 'react';
import { Check, DollarSign, FileText, Plus, Settings2 } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import PayslipModal from '../components/PayslipModal';
import { formatCurrency, MONTH_NAMES } from '../utils/format';

const EMPTY_SALARY = {
  employeeId: '',
  basicSalary: 5000,
  hra: 1200,
  transport: 250,
  medical: 200,
  special: 0,
  tax: 750,
  providentFund: 400,
  insurance: 150,
  other: 0,
};

export default function PayrollPage() {
  const { isAdminOrHR } = useAuth();
  const now = new Date();

  const [tab, setTab] = useState('slips');
  const [payrolls, setPayrolls] = useState([]);
  const [summary, setSummary] = useState({});
  const [structures, setStructures] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [banner, setBanner] = useState(null);

  // Filters
  const [monthFilter, setMonthFilter] = useState('');
  const [yearFilter, setYearFilter] = useState(String(now.getFullYear()));
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [selectedSlip, setSelectedSlip] = useState(null);
  const [salaryModalOpen, setSalaryModalOpen] = useState(false);
  const [salaryForm, setSalaryForm] = useState(EMPTY_SALARY);

  const [generateOpen, setGenerateOpen] = useState(false);
  const [genForm, setGenForm] = useState({
    generateAll: true,
    employeeId: '',
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    bonus: 0,
    workingDays: 22,
    notes: '',
  });
  const [genError, setGenError] = useState('');

  const loadPayrolls = useCallback(async () => {
    try {
      const res = await api.get('/payroll', {
        params: {
          ...(monthFilter ? { month: monthFilter } : {}),
          ...(yearFilter ? { year: yearFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        },
      });
      setPayrolls(res.data.payrolls);
      setSummary(res.data.summary || {});
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }, [monthFilter, yearFilter, statusFilter]);

  const loadAdminData = useCallback(async () => {
    if (!isAdminOrHR) return;
    try {
      const [structRes, empRes] = await Promise.all([
        api.get('/payroll/structures'),
        api.get('/employees'),
      ]);
      setStructures(structRes.data.salaryStructures);
      setEmployees(empRes.data.employees);
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }, [isAdminOrHR]);

  useEffect(() => {
    loadPayrolls();
    loadAdminData();
  }, [loadPayrolls, loadAdminData]);

  function openSalaryModal(empId = '', existing = null) {
    if (existing) {
      setSalaryForm({
        employeeId: existing.employee?._id || empId,
        basicSalary: existing.basicSalary || 0,
        hra: existing.allowances?.hra || 0,
        transport: existing.allowances?.transport || 0,
        medical: existing.allowances?.medical || 0,
        special: existing.allowances?.special || 0,
        tax: existing.deductions?.tax || 0,
        providentFund: existing.deductions?.providentFund || 0,
        insurance: existing.deductions?.insurance || 0,
        other: existing.deductions?.other || 0,
      });
    } else {
      setSalaryForm({ ...EMPTY_SALARY, employeeId: empId });
    }
    setSalaryModalOpen(true);
  }

  async function handleSaveSalary(e) {
    e.preventDefault();
    try {
      await api.put('/payroll/structures', {
        employeeId: salaryForm.employeeId,
        basicSalary: Number(salaryForm.basicSalary),
        allowances: {
          hra: Number(salaryForm.hra),
          transport: Number(salaryForm.transport),
          medical: Number(salaryForm.medical),
          special: Number(salaryForm.special),
        },
        deductions: {
          tax: Number(salaryForm.tax),
          providentFund: Number(salaryForm.providentFund),
          insurance: Number(salaryForm.insurance),
          other: Number(salaryForm.other),
        },
      });
      setSalaryModalOpen(false);
      setBanner({ type: 'success', text: 'Employee salary structure saved.' });
      await loadAdminData();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }

  async function handleGeneratePayroll(e) {
    e.preventDefault();
    setGenError('');
    try {
      const res = await api.post('/payroll/generate', {
        ...genForm,
        month: Number(genForm.month),
        year: Number(genForm.year),
        bonus: Number(genForm.bonus) || 0,
        workingDays: Number(genForm.workingDays) || 22,
      });
      setGenerateOpen(false);
      setBanner({
        type: 'success',
        text: res.data.message || 'Monthly salary slip generated successfully.',
      });
      await loadPayrolls();
    } catch (err) {
      setGenError(getErrorMessage(err));
    }
  }

  async function handleMarkPaid(id) {
    try {
      await api.patch(`/payroll/${id}/pay`);
      setBanner({ type: 'success', text: 'Salary slip marked as Paid.' });
      await loadPayrolls();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }

  const previewAllowances =
    Number(salaryForm.hra || 0) +
    Number(salaryForm.transport || 0) +
    Number(salaryForm.medical || 0) +
    Number(salaryForm.special || 0);
  const previewDeductions =
    Number(salaryForm.tax || 0) +
    Number(salaryForm.providentFund || 0) +
    Number(salaryForm.insurance || 0) +
    Number(salaryForm.other || 0);
  const previewNet = Math.max(0, Number(salaryForm.basicSalary || 0) + previewAllowances - previewDeductions);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Payroll & Salary Slips</h1>
          <p className="page-subtitle">
            Define employee salaries, calculate allowances & deductions, generate slips, and track history.
          </p>
        </div>

        {isAdminOrHR && (
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => openSalaryModal('')}>
              <Settings2 size={16} /> Configure Salary
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setGenerateOpen(true)}>
              <Plus size={16} /> Generate Payslips
            </button>
          </div>
        )}
      </div>

      {banner && (
        <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {banner.text}
        </div>
      )}

      {/* Summary Strip */}
      <div className="kpi-grid" style={{ marginBottom: 20 }}>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Slips Listed</div>
            <div className="kpi-value">{summary.count || 0}</div>
            <div className="kpi-meta">{summary.paidCount || 0} Paid</div>
          </div>
          <div className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
            <FileText size={20} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Gross Payroll</div>
            <div className="kpi-value">{formatCurrency(summary.totalGross || 0)}</div>
            <div className="kpi-meta">Basic + Allowances</div>
          </div>
          <div className="kpi-icon" style={{ background: '#f0f9ff', color: '#0284c7' }}>
            <DollarSign size={20} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Deductions</div>
            <div className="kpi-value">{formatCurrency(summary.totalDeductions || 0)}</div>
            <div className="kpi-meta">Tax, PF & Insurance</div>
          </div>
          <div className="kpi-icon" style={{ background: '#fef2f2', color: '#ef4444' }}>
            <DollarSign size={20} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Net Payable</div>
            <div className="kpi-value">{formatCurrency(summary.totalNet || 0)}</div>
            <div className="kpi-meta">After all deductions</div>
          </div>
          <div className="kpi-icon" style={{ background: '#ecfdf5', color: '#10b981' }}>
            <DollarSign size={20} />
          </div>
        </div>
      </div>

      {isAdminOrHR && (
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'slips' ? 'active' : ''}`}
            onClick={() => setTab('slips')}
          >
            Payroll History & Slips
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'structures' ? 'active' : ''}`}
            onClick={() => setTab('structures')}
          >
            Salary Structures
          </button>
        </div>
      )}

      {tab === 'slips' ? (
        <>
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="card-body filter-bar">
              <select
                className="form-control"
                style={{ width: 170 }}
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
              >
                <option value="">All Months</option>
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                className="form-control"
                style={{ width: 120 }}
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
              >
                <option value="">All Years</option>
                {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              <select
                className="form-control"
                style={{ width: 160 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="Generated">Generated</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
          </div>

          <div className="card">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Slip #</th>
                    <th>Employee</th>
                    <th>Period</th>
                    <th>Basic</th>
                    <th>Allowances</th>
                    <th>Deductions</th>
                    <th>Net Salary</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {payrolls.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                        No salary slips found for the selected filters.
                      </td>
                    </tr>
                  ) : (
                    payrolls.map((p) => (
                      <tr key={p._id}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{p.slipNumber}</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {p.employee?.firstName} {p.employee?.lastName}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {p.employee?.department?.name || '—'}
                          </div>
                        </td>
                        <td>
                          {MONTH_NAMES[(p.month || 1) - 1]} {p.year}
                        </td>
                        <td>{formatCurrency(p.basicSalary)}</td>
                        <td style={{ color: '#059669' }}>+{formatCurrency(p.totalAllowances)}</td>
                        <td style={{ color: '#dc2626' }}>-{formatCurrency(p.totalDeductions)}</td>
                        <td style={{ fontWeight: 700 }}>{formatCurrency(p.netSalary)}</td>
                        <td>
                          <StatusBadge status={p.status} />
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setSelectedSlip(p)}
                            >
                              View Slip
                            </button>
                            {isAdminOrHR && p.status !== 'Paid' && (
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                onClick={() => handleMarkPaid(p._id)}
                              >
                                <Check size={14} /> Mark Paid
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Basic Salary</th>
                  <th>Allowances</th>
                  <th>Deductions</th>
                  <th>Est. Net Salary</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => {
                  const st = structures.find((s) => s.employee?._id === emp._id);
                  const allow = st
                    ? (st.allowances?.hra || 0) +
                      (st.allowances?.transport || 0) +
                      (st.allowances?.medical || 0) +
                      (st.allowances?.special || 0)
                    : 0;
                  const ded = st
                    ? (st.deductions?.tax || 0) +
                      (st.deductions?.providentFund || 0) +
                      (st.deductions?.insurance || 0) +
                      (st.deductions?.other || 0)
                    : 0;
                  const net = st ? st.basicSalary + allow - ded : 0;

                  return (
                    <tr key={emp._id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {emp.firstName} {emp.lastName}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {emp.employeeCode} · {emp.designation}
                        </div>
                      </td>
                      <td>{emp.department?.name || 'Unassigned'}</td>
                      <td>{st ? formatCurrency(st.basicSalary) : 'Not set'}</td>
                      <td style={{ color: '#059669' }}>{st ? formatCurrency(allow) : '—'}</td>
                      <td style={{ color: '#dc2626' }}>{st ? formatCurrency(ded) : '—'}</td>
                      <td style={{ fontWeight: 700 }}>{st ? formatCurrency(net) : '—'}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openSalaryModal(emp._id, st)}
                        >
                          {st ? 'Edit Salary' : 'Define Salary'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Salary Structure Modal */}
      <Modal
        open={salaryModalOpen}
        onClose={() => setSalaryModalOpen(false)}
        title="Define Employee Salary Structure"
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setSalaryModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="salary-form" className="btn btn-primary">
              Save Salary Structure
            </button>
          </>
        }
      >
        <form id="salary-form" onSubmit={handleSaveSalary} className="form-grid">
          <div className="form-group full">
            <label className="form-label">Employee *</label>
            <select
              className="form-control"
              value={salaryForm.employeeId}
              onChange={(e) => setSalaryForm({ ...salaryForm, employeeId: e.target.value })}
              required
            >
              <option value="">Select Employee...</option>
              {employees.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.firstName} {e.lastName} ({e.employeeCode})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group full">
            <label className="form-label">Basic Salary (Monthly USD) *</label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={salaryForm.basicSalary}
              onChange={(e) => setSalaryForm({ ...salaryForm, basicSalary: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">HRA Allowance</label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={salaryForm.hra}
              onChange={(e) => setSalaryForm({ ...salaryForm, hra: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Transport Allowance</label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={salaryForm.transport}
              onChange={(e) => setSalaryForm({ ...salaryForm, transport: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Medical Allowance</label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={salaryForm.medical}
              onChange={(e) => setSalaryForm({ ...salaryForm, medical: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Special Allowance</label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={salaryForm.special}
              onChange={(e) => setSalaryForm({ ...salaryForm, special: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Income Tax Deduction</label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={salaryForm.tax}
              onChange={(e) => setSalaryForm({ ...salaryForm, tax: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Provident Fund Deduction</label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={salaryForm.providentFund}
              onChange={(e) => setSalaryForm({ ...salaryForm, providentFund: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Insurance Deduction</label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={salaryForm.insurance}
              onChange={(e) => setSalaryForm({ ...salaryForm, insurance: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Other Deductions</label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={salaryForm.other}
              onChange={(e) => setSalaryForm({ ...salaryForm, other: e.target.value })}
            />
          </div>

          <div
            className="form-group full"
            style={{
              background: '#eef2ff',
              padding: '12px 16px',
              borderRadius: 10,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ fontSize: 13.5, fontWeight: 600, color: '#312e81' }}>
              Estimated Net Salary (Allowances +{formatCurrency(previewAllowances)} / Deductions -
              {formatCurrency(previewDeductions)})
            </span>
            <strong style={{ fontSize: 18, color: '#4f46e5' }}>{formatCurrency(previewNet)}</strong>
          </div>
        </form>
      </Modal>

      {/* Generate Payroll Modal */}
      <Modal
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        title="Generate Monthly Salary Slips"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setGenerateOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="gen-payroll-form" className="btn btn-primary">
              Generate
            </button>
          </>
        }
      >
        {genError && <div className="alert alert-error">{genError}</div>}
        <form id="gen-payroll-form" onSubmit={handleGeneratePayroll} className="form-grid">
          <div className="form-group full">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={genForm.generateAll}
                onChange={(e) => setGenForm({ ...genForm, generateAll: e.target.checked })}
              />
              Generate for all active employees with a salary structure
            </label>
          </div>

          {!genForm.generateAll && (
            <div className="form-group full">
              <label className="form-label">Employee *</label>
              <select
                className="form-control"
                value={genForm.employeeId}
                onChange={(e) => setGenForm({ ...genForm, employeeId: e.target.value })}
                required
              >
                <option value="">Select Employee...</option>
                {employees
                  .filter((e) => e.status === 'Active')
                  .map((e) => (
                    <option key={e._id} value={e._id}>
                      {e.firstName} {e.lastName} ({e.employeeCode})
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Month *</label>
            <select
              className="form-control"
              value={genForm.month}
              onChange={(e) => setGenForm({ ...genForm, month: e.target.value })}
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Year *</label>
            <input
              type="number"
              className="form-control"
              value={genForm.year}
              onChange={(e) => setGenForm({ ...genForm, year: e.target.value })}
              required
            />
          </div>

          {!genForm.generateAll && (
            <div className="form-group">
              <label className="form-label">Bonus (USD)</label>
              <input
                type="number"
                min="0"
                className="form-control"
                value={genForm.bonus}
                onChange={(e) => setGenForm({ ...genForm, bonus: e.target.value })}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Working Days in Month</label>
            <input
              type="number"
              min="1"
              max="31"
              className="form-control"
              value={genForm.workingDays}
              onChange={(e) => setGenForm({ ...genForm, workingDays: e.target.value })}
            />
          </div>

          <div className="form-group full">
            <label className="form-label">Notes</label>
            <input
              type="text"
              className="form-control"
              placeholder="Optional payroll note..."
              value={genForm.notes}
              onChange={(e) => setGenForm({ ...genForm, notes: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      <PayslipModal
        open={Boolean(selectedSlip)}
        onClose={() => setSelectedSlip(null)}
        payroll={selectedSlip}
      />
    </div>
  );
}
