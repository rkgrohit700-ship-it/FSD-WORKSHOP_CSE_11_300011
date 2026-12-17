import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  DollarSign,
  LogIn,
  LogOut,
  Users,
  XCircle,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import { formatCurrency, formatDate, formatHours, formatTime, MONTH_NAMES } from '../utils/format';

const DEPT_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

export default function DashboardPage() {
  const { user, isManagerOrAbove } = useAuth();
  const [stats, setStats] = useState(null);
  const [todayAtt, setTodayAtt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [attBusy, setAttBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  const loadDashboard = useCallback(async () => {
    try {
      const [statsRes, todayRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/attendance/today'),
      ]);
      setStats(statsRes.data);
      setTodayAtt(todayRes.data.attendance);
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleCheckIn() {
    setAttBusy(true);
    setBanner(null);
    try {
      await api.post('/attendance/check-in');
      setBanner({ type: 'success', text: 'Checked in successfully!' });
      await loadDashboard();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setAttBusy(false);
    }
  }

  async function handleCheckOut() {
    setAttBusy(true);
    setBanner(null);
    try {
      await api.post('/attendance/check-out');
      setBanner({ type: 'success', text: 'Checked out successfully! Working hours calculated.' });
      await loadDashboard();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setAttBusy(false);
    }
  }

  async function handleQuickReview(leaveId, status) {
    try {
      await api.patch(`/leaves/${leaveId}/review`, { status });
      setBanner({ type: 'success', text: `Leave request ${status.toLowerCase()}.` });
      await loadDashboard();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }

  if (loading) {
    return <div className="card card-body">Loading dashboard analytics...</div>;
  }

  const overview = stats?.overview || {};
  const today = stats?.todayAttendance || {};
  const payroll = stats?.monthlyPayrollSummary || {};
  const deptStats = stats?.departmentStats || [];
  const attendanceTrend = stats?.attendanceTrend || [];
  const pendingLeaves = stats?.pendingLeaves || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.name?.split(' ')[0]}</h1>
          <p className="page-subtitle">
            Workforce overview, today&apos;s attendance, leave approvals, and payroll insights.
          </p>
        </div>

        {/* Live Check-In / Check-Out Widget */}
        <div
          className="card"
          style={{
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              TODAY&apos;S ATTENDANCE
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
              {!todayAtt && 'Not checked in yet'}
              {todayAtt && !todayAtt.checkOutTime && `Checked in at ${formatTime(todayAtt.checkInTime)}`}
              {todayAtt && todayAtt.checkOutTime && `Completed (${formatHours(todayAtt.workingHours)})`}
            </div>
          </div>

          {!todayAtt && (
            <button type="button" className="btn btn-success btn-sm" onClick={handleCheckIn} disabled={attBusy}>
              <LogIn size={15} /> Check In
            </button>
          )}
          {todayAtt && !todayAtt.checkOutTime && (
            <button type="button" className="btn btn-danger btn-sm" onClick={handleCheckOut} disabled={attBusy}>
              <LogOut size={15} /> Check Out
            </button>
          )}
          {todayAtt && todayAtt.checkOutTime && <StatusBadge status={todayAtt.status} />}
        </div>
      </div>

      {banner && (
        <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {banner.text}
        </div>
      )}

      {/* Module 7: Top KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Employees</div>
            <div className="kpi-value">{overview.totalEmployees ?? 0}</div>
            <div className="kpi-meta">
              {overview.activeEmployees ?? 0} Active · {overview.inactiveEmployees ?? 0} Inactive
            </div>
          </div>
          <div className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
            <Users size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Present vs Absent Today</div>
            <div className="kpi-value">
              {today.present ?? 0}{' '}
              <span style={{ fontSize: 16, fontWeight: 500, color: 'var(--text-muted)' }}>
                / {today.absent ?? 0} Absent
              </span>
            </div>
            <div className="kpi-meta">
              {today.late ?? 0} Late · {today.onLeave ?? 0} On Leave
            </div>
          </div>
          <div className="kpi-icon" style={{ background: '#ecfdf5', color: '#10b981' }}>
            <CalendarCheck size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Leave Requests</div>
            <div className="kpi-value">{overview.pendingLeavesCount ?? 0}</div>
            <div className="kpi-meta">Across {overview.totalDepartments ?? 0} departments</div>
          </div>
          <div className="kpi-icon" style={{ background: '#fffbeb', color: '#f59e0b' }}>
            <CalendarClock size={22} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">
              Monthly Payroll ({MONTH_NAMES[(payroll.month || 1) - 1]})
            </div>
            <div className="kpi-value">{formatCurrency(payroll.totalNet || 0)}</div>
            <div className="kpi-meta">
              {payroll.paidCount || 0}/{payroll.slipCount || 0} slips paid · Gross{' '}
              {formatCurrency(payroll.totalGross || 0)}
            </div>
          </div>
          <div className="kpi-icon" style={{ background: '#f0f9ff', color: '#0284c7' }}>
            <DollarSign size={22} />
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">7-Day Attendance Overview</h2>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Daily Check-In Trends</span>
          </div>
          <div className="card-body" style={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attendanceTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="present" name="On Time" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                <Bar dataKey="late" name="Late" stackId="a" fill="#f59e0b" />
                <Bar dataKey="onLeave" name="On Leave" stackId="a" fill="#6366f1" />
                <Bar dataKey="absent" name="Absent" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Department-wise Employee Count</h2>
            <Link to="/departments" style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 500 }}>
              View Departments →
            </Link>
          </div>
          <div className="card-body" style={{ height: 300, display: 'flex', alignItems: 'center' }}>
            <div style={{ width: '55%', height: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deptStats}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {deptStats.map((entry, idx) => (
                      <Cell key={entry._id} fill={DEPT_COLORS[idx % DEPT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ width: '45%', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {deptStats.map((d, idx) => (
                <div
                  key={d._id}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: DEPT_COLORS[idx % DEPT_COLORS.length],
                      }}
                    />
                    <span style={{ fontWeight: 500 }}>{d.name}</span>
                  </div>
                  <span style={{ fontWeight: 700 }}>{d.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Pending Leave Queue + Leave Breakdown */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Pending Leave Requests</h2>
            <Link to="/leaves" style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 500 }}>
              Manage All →
            </Link>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Days</th>
                  {isManagerOrAbove && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {pendingLeaves.length === 0 ? (
                  <tr>
                    <td colSpan={isManagerOrAbove ? 5 : 4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      No pending leave requests.
                    </td>
                  </tr>
                ) : (
                  pendingLeaves.map((leave) => (
                    <tr key={leave._id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {leave.employee?.firstName} {leave.employee?.lastName}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {leave.employee?.department?.name || '—'}
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={leave.leaveType} />
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        {formatDate(leave.startDate)} – {formatDate(leave.endDate)}
                      </td>
                      <td>{leave.totalDays}d</td>
                      {isManagerOrAbove && (
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => handleQuickReview(leave._id, 'Approved')}
                              title="Approve"
                            >
                              <CheckCircle2 size={14} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleQuickReview(leave._id, 'Rejected')}
                              title="Reject"
                            >
                              <XCircle size={14} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Leave & Monthly Payroll Breakdown</h2>
            <Clock size={17} color="#64748b" />
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.leaveStats || []} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="type" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="approved" name="Approved" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div
              style={{
                background: '#f8fafc',
                border: '1px solid var(--border-color)',
                borderRadius: 10,
                padding: 14,
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Monthly Gross</div>
                <div style={{ fontSize: 17, fontWeight: 700, marginTop: 2 }}>
                  {formatCurrency(payroll.totalGross || 0)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Deductions</div>
                <div style={{ fontSize: 17, fontWeight: 700, marginTop: 2, color: '#dc2626' }}>
                  {formatCurrency(payroll.totalDeductions || 0)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Net Disbursed</div>
                <div style={{ fontSize: 17, fontWeight: 700, marginTop: 2, color: '#059669' }}>
                  {formatCurrency(payroll.totalNet || 0)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
