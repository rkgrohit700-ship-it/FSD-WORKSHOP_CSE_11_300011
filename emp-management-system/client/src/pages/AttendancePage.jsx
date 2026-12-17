import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Download, LogIn, LogOut, PlusCircle } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { formatHours, formatTime, MONTH_NAMES } from '../utils/format';

export default function AttendancePage() {
  const { isAdminOrHR, isManagerOrAbove } = useAuth();
  const now = new Date();

  const [tab, setTab] = useState('history');
  const [todayAtt, setTodayAtt] = useState(null);
  const [history, setHistory] = useState([]);
  const [report, setReport] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [banner, setBanner] = useState(null);
  const [busy, setBusy] = useState(false);

  // Filters
  const [empFilter, setEmpFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Monthly report filters
  const [reportMonth, setReportMonth] = useState(now.getMonth() + 1);
  const [reportYear, setReportYear] = useState(now.getFullYear());
  const [reportDept, setReportDept] = useState('');

  // Manual attendance modal (Admin/HR)
  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    employeeId: '',
    dateKey: now.toISOString().slice(0, 10),
    checkInTime: '09:00',
    checkOutTime: '17:30',
    status: 'Present',
    notes: '',
  });

  const loadMeta = useCallback(async () => {
    try {
      const [todayRes, deptRes] = await Promise.all([
        api.get('/attendance/today'),
        api.get('/departments'),
      ]);
      setTodayAtt(todayRes.data.attendance);
      setDepartments(deptRes.data.departments);
      if (isManagerOrAbove) {
        const empRes = await api.get('/employees');
        setEmployees(empRes.data.employees);
      }
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }, [isManagerOrAbove]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.get('/attendance/history', {
        params: {
          ...(empFilter ? { employeeId: empFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
        },
      });
      setHistory(res.data.records);
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }, [empFilter, statusFilter, startDate, endDate]);

  const loadReport = useCallback(async () => {
    try {
      const res = await api.get('/attendance/report/monthly', {
        params: {
          month: reportMonth,
          year: reportYear,
          ...(reportDept ? { departmentId: reportDept } : {}),
        },
      });
      setReport(res.data.report);
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }, [reportMonth, reportYear, reportDept]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    if (tab === 'history') loadHistory();
    else loadReport();
  }, [tab, loadHistory, loadReport]);

  async function handleCheckIn() {
    setBusy(true);
    setBanner(null);
    try {
      const res = await api.post('/attendance/check-in');
      setTodayAtt(res.data.attendance);
      setBanner({ type: 'success', text: 'Checked in! Date and time recorded.' });
      await loadHistory();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckOut() {
    setBusy(true);
    setBanner(null);
    try {
      const res = await api.post('/attendance/check-out');
      setTodayAtt(res.data.attendance);
      setBanner({
        type: 'success',
        text: `Checked out! Working hours: ${formatHours(res.data.attendance.workingHours)}`,
      });
      await loadHistory();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleManualSave(e) {
    e.preventDefault();
    try {
      const checkInIso = manualForm.checkInTime
        ? `${manualForm.dateKey}T${manualForm.checkInTime}:00`
        : null;
      const checkOutIso = manualForm.checkOutTime
        ? `${manualForm.dateKey}T${manualForm.checkOutTime}:00`
        : null;

      await api.post('/attendance/manual', {
        employeeId: manualForm.employeeId,
        dateKey: manualForm.dateKey,
        checkInTime: checkInIso,
        checkOutTime: checkOutIso,
        status: manualForm.status,
        notes: manualForm.notes,
      });
      setManualOpen(false);
      setBanner({ type: 'success', text: 'Attendance record saved.' });
      await loadHistory();
      if (tab === 'report') await loadReport();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }

  function exportReportCsv() {
    const headers = [
      'Employee Code',
      'Name',
      'Department',
      'Present',
      'Late',
      'Half-Day',
      'Absent',
      'On Leave',
      'Total Hours',
      'Overtime Hours',
      'Avg Hours/Day',
    ];
    const rows = report.map((r) => [
      r.employee.employeeCode,
      `"${r.employee.fullName}"`,
      `"${r.employee.department?.name || 'Unassigned'}"`,
      r.present,
      r.late,
      r.halfDay,
      r.absent,
      r.onLeave,
      r.totalHours,
      r.overtimeHours,
      r.avgHoursPerDay,
    ]);
    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-report-${reportYear}-${String(reportMonth).padStart(2, '0')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Attendance Management</h1>
          <p className="page-subtitle">
            Daily check-in/check-out, working hours calculation, and monthly attendance reports.
          </p>
        </div>
        {isAdminOrHR && (
          <button type="button" className="btn btn-secondary" onClick={() => setManualOpen(true)}>
            <PlusCircle size={16} /> Record Manual Attendance
          </button>
        )}
      </div>

      {banner && (
        <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {banner.text}
        </div>
      )}

      {/* Check-in / Check-out Panel */}
      <div className="card" style={{ marginBottom: 22 }}>
        <div
          className="card-body"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
              <Clock size={22} />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)' }}>
                TODAY · {now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
              </div>
              <div style={{ fontSize: 17, fontWeight: 700, marginTop: 3 }}>
                {!todayAtt && 'Ready to start your workday'}
                {todayAtt && !todayAtt.checkOutTime && `Checked In at ${formatTime(todayAtt.checkInTime)}`}
                {todayAtt &&
                  todayAtt.checkOutTime &&
                  `Shift Completed · ${formatHours(todayAtt.workingHours)} worked`}
              </div>
              {todayAtt && (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                  Check-In: {formatTime(todayAtt.checkInTime)} · Check-Out: {formatTime(todayAtt.checkOutTime)} ·{' '}
                  <StatusBadge status={todayAtt.status} />
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn btn-success"
              onClick={handleCheckIn}
              disabled={busy || Boolean(todayAtt?.checkInTime)}
            >
              <LogIn size={16} /> Check In
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleCheckOut}
              disabled={busy || !todayAtt?.checkInTime || Boolean(todayAtt?.checkOutTime)}
            >
              <LogOut size={16} /> Check Out
            </button>
          </div>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === 'history' ? 'active' : ''}`}
          onClick={() => setTab('history')}
        >
          Attendance History
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'report' ? 'active' : ''}`}
          onClick={() => setTab('report')}
        >
          Monthly Attendance Report
        </button>
      </div>

      {tab === 'history' ? (
        <>
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="card-body filter-bar">
              {isManagerOrAbove && (
                <select
                  className="form-control"
                  style={{ width: 220 }}
                  value={empFilter}
                  onChange={(e) => setEmpFilter(e.target.value)}
                >
                  <option value="">All Employees</option>
                  {employees.map((e) => (
                    <option key={e._id} value={e._id}>
                      {e.firstName} {e.lastName} ({e.employeeCode})
                    </option>
                  ))}
                </select>
              )}

              <select
                className="form-control"
                style={{ width: 160 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Half-Day">Half-Day</option>
                <option value="On Leave">On Leave</option>
                <option value="Absent">Absent</option>
              </select>

              <input
                type="date"
                className="form-control"
                style={{ width: 165 }}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                title="From Date"
              />
              <input
                type="date"
                className="form-control"
                style={{ width: 165 }}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                title="To Date"
              />
            </div>
          </div>

          <div className="card">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Employee</th>
                    <th>Department</th>
                    <th>Check In</th>
                    <th>Check Out</th>
                    <th>Working Hours</th>
                    <th>Overtime</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                        No attendance records match your filters.
                      </td>
                    </tr>
                  ) : (
                    history.map((rec) => (
                      <tr key={rec._id}>
                        <td style={{ fontWeight: 600 }}>{rec.dateKey}</td>
                        <td>
                          {rec.employee?.firstName} {rec.employee?.lastName}
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {rec.employee?.employeeCode}
                          </div>
                        </td>
                        <td>{rec.employee?.department?.name || '—'}</td>
                        <td>{formatTime(rec.checkInTime)}</td>
                        <td>{formatTime(rec.checkOutTime)}</td>
                        <td style={{ fontWeight: 600 }}>{formatHours(rec.workingHours)}</td>
                        <td>{rec.overtimeHours > 0 ? formatHours(rec.overtimeHours) : '—'}</td>
                        <td>
                          <StatusBadge status={rec.status} />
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
        <>
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="card-body filter-bar" style={{ justifyContent: 'space-between' }}>
              <div className="filter-bar">
                <select
                  className="form-control"
                  style={{ width: 160 }}
                  value={reportMonth}
                  onChange={(e) => setReportMonth(Number(e.target.value))}
                >
                  {MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  className="form-control"
                  style={{ width: 120 }}
                  value={reportYear}
                  onChange={(e) => setReportYear(Number(e.target.value))}
                >
                  {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                {isManagerOrAbove && (
                  <select
                    className="form-control"
                    style={{ width: 200 }}
                    value={reportDept}
                    onChange={(e) => setReportDept(e.target.value)}
                  >
                    <option value="">All Departments</option>
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <button type="button" className="btn btn-secondary" onClick={exportReportCsv}>
                <Download size={16} /> Export CSV
              </button>
            </div>
          </div>

          <div className="card">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Department</th>
                    <th>Present</th>
                    <th>Late</th>
                    <th>Half-Day</th>
                    <th>On Leave</th>
                    <th>Absent</th>
                    <th>Total Hours</th>
                    <th>Avg / Day</th>
                  </tr>
                </thead>
                <tbody>
                  {report.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                        No monthly report data available.
                      </td>
                    </tr>
                  ) : (
                    report.map((row) => (
                      <tr key={row.employee._id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{row.employee.fullName}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {row.employee.employeeCode} · {row.employee.designation}
                          </div>
                        </td>
                        <td>{row.employee.department?.name || 'Unassigned'}</td>
                        <td style={{ color: '#059669', fontWeight: 600 }}>{row.present}</td>
                        <td style={{ color: '#b45309', fontWeight: 600 }}>{row.late}</td>
                        <td>{row.halfDay}</td>
                        <td style={{ color: '#4f46e5', fontWeight: 600 }}>{row.onLeave}</td>
                        <td style={{ color: '#dc2626', fontWeight: 600 }}>{row.absent}</td>
                        <td style={{ fontWeight: 700 }}>{formatHours(row.totalHours)}</td>
                        <td>{formatHours(row.avgHoursPerDay)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <Modal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Record / Update Manual Attendance"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setManualOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="manual-att-form" className="btn btn-primary">
              Save Record
            </button>
          </>
        }
      >
        <form id="manual-att-form" onSubmit={handleManualSave} className="form-grid">
          <div className="form-group full">
            <label className="form-label">Employee *</label>
            <select
              className="form-control"
              value={manualForm.employeeId}
              onChange={(e) => setManualForm({ ...manualForm, employeeId: e.target.value })}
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
          <div className="form-group">
            <label className="form-label">Date *</label>
            <input
              type="date"
              className="form-control"
              value={manualForm.dateKey}
              onChange={(e) => setManualForm({ ...manualForm, dateKey: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select
              className="form-control"
              value={manualForm.status}
              onChange={(e) => setManualForm({ ...manualForm, status: e.target.value })}
            >
              <option value="Present">Present</option>
              <option value="Late">Late</option>
              <option value="Half-Day">Half-Day</option>
              <option value="Absent">Absent</option>
              <option value="On Leave">On Leave</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Check-In Time</label>
            <input
              type="time"
              className="form-control"
              value={manualForm.checkInTime}
              onChange={(e) => setManualForm({ ...manualForm, checkInTime: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Check-Out Time</label>
            <input
              type="time"
              className="form-control"
              value={manualForm.checkOutTime}
              onChange={(e) => setManualForm({ ...manualForm, checkOutTime: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label className="form-label">Notes</label>
            <input
              type="text"
              className="form-control"
              value={manualForm.notes}
              onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
