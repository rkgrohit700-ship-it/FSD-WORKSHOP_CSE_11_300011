import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Calendar, Edit2, Mail, Phone, Shield } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { formatCurrency, formatDate, formatHours, formatTime } from '../utils/format';

export default function EmployeeProfilePage() {
  const { id } = useParams();
  const { user, isAdminOrHR } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({
    phone: '',
    address: '',
    gender: 'Prefer not to say',
    emergencyName: '',
    emergencyRelation: '',
    emergencyPhone: '',
  });

  const loadProfile = useCallback(async () => {
    try {
      const res = await api.get(`/employees/${id}`);
      setData(res.data);
      const e = res.data.employee;
      setForm({
        phone: e.phone || '',
        address: e.address || '',
        gender: e.gender || 'Prefer not to say',
        emergencyName: e.emergencyContact?.name || '',
        emergencyRelation: e.emergencyContact?.relation || '',
        emergencyPhone: e.emergencyContact?.phone || '',
      });
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSaveProfile(e) {
    e.preventDefault();
    try {
      await api.put(`/employees/${id}`, {
        phone: form.phone,
        address: form.address,
        gender: form.gender,
        emergencyContact: {
          name: form.emergencyName,
          relation: form.emergencyRelation,
          phone: form.emergencyPhone,
        },
      });
      setBanner({ type: 'success', text: 'Profile updated successfully.' });
      setEditOpen(false);
      await loadProfile();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }

  if (loading) return <div className="card card-body">Loading employee profile...</div>;
  if (!data?.employee) return <div className="alert alert-error">Employee profile not found.</div>;

  const { employee: emp, salaryStructure, recentAttendance, leaves } = data;
  const isSelf = String(user?.employee?._id || user?.employee) === String(emp._id);
  const canEdit = isAdminOrHR || isSelf;

  const totalAllowances = salaryStructure
    ? (salaryStructure.allowances?.hra || 0) +
      (salaryStructure.allowances?.transport || 0) +
      (salaryStructure.allowances?.medical || 0) +
      (salaryStructure.allowances?.special || 0)
    : 0;
  const totalDeductions = salaryStructure
    ? (salaryStructure.deductions?.tax || 0) +
      (salaryStructure.deductions?.providentFund || 0) +
      (salaryStructure.deductions?.insurance || 0) +
      (salaryStructure.deductions?.other || 0)
    : 0;

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Link to="/employees" className="btn btn-secondary btn-sm">
            <ArrowLeft size={16} /> Directory
          </Link>
          <div>
            <h1 className="page-title">
              {emp.firstName} {emp.lastName}
            </h1>
            <p className="page-subtitle">
              {emp.employeeCode} · {emp.designation}
            </p>
          </div>
        </div>
        {canEdit && (
          <button type="button" className="btn btn-primary" onClick={() => setEditOpen(true)}>
            <Edit2 size={16} /> Edit Contact Info
          </button>
        )}
      </div>

      {banner && (
        <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {banner.text}
        </div>
      )}

      <div className="grid-3" style={{ marginBottom: 22 }}>
        <div className="card card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 className="card-title">Employment Overview</h3>
            <StatusBadge status={emp.status} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13.5 }}>
            <InfoRow icon={Building2} label="Department" value={emp.department?.name || 'Unassigned'} />
            <InfoRow icon={Shield} label="Role" value={emp.role} />
            <InfoRow icon={Calendar} label="Joined" value={formatDate(emp.dateOfJoining)} />
            <InfoRow icon={Mail} label="Email" value={emp.email} />
            <InfoRow icon={Phone} label="Phone" value={emp.phone || 'Not provided'} />
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              <strong>Type:</strong> {emp.employmentType} · <strong>Manager:</strong>{' '}
              {emp.reportingManager
                ? `${emp.reportingManager.firstName} ${emp.reportingManager.lastName}`
                : 'None'}
            </div>
          </div>
        </div>

        <div className="card card-body">
          <h3 className="card-title" style={{ marginBottom: 14 }}>
            Leave Balance
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <BalanceBar label="Casual Leave" remaining={emp.leaveBalance?.casual ?? 0} total={12} color="#4f46e5" />
            <BalanceBar label="Sick Leave" remaining={emp.leaveBalance?.sick ?? 0} total={10} color="#10b981" />
            <BalanceBar label="Earned Leave" remaining={emp.leaveBalance?.earned ?? 0} total={15} color="#0ea5e9" />
          </div>
        </div>

        <div className="card card-body">
          <h3 className="card-title" style={{ marginBottom: 14 }}>
            Compensation & Emergency
          </h3>
          {salaryStructure ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Basic Salary</span>
                <strong>{formatCurrency(salaryStructure.basicSalary)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Total Allowances</span>
                <strong style={{ color: '#059669' }}>+{formatCurrency(totalAllowances)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Total Deductions</span>
                <strong style={{ color: '#dc2626' }}>-{formatCurrency(totalDeductions)}</strong>
              </div>
              <div
                style={{
                  borderTop: '1px solid var(--border-color)',
                  paddingTop: 8,
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontWeight: 600 }}>Est. Net Monthly</span>
                <strong style={{ color: 'var(--primary)' }}>
                  {formatCurrency(salaryStructure.basicSalary + totalAllowances - totalDeductions)}
                </strong>
              </div>
            </div>
          ) : (
            <p style={{ fontSize: 13.5, color: 'var(--text-muted)', marginTop: 0 }}>
              Salary structure not configured yet.
            </p>
          )}

          <div style={{ borderTop: '1px solid var(--border-color)', marginTop: 14, paddingTop: 12, fontSize: 13 }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>Emergency Contact</div>
            <div style={{ color: 'var(--text-secondary)' }}>
              {emp.emergencyContact?.name
                ? `${emp.emergencyContact.name} (${emp.emergencyContact.relation || 'Contact'}) · ${emp.emergencyContact.phone}`
                : 'Not specified'}
            </div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Attendance</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Hours</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentAttendance.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      No attendance history.
                    </td>
                  </tr>
                ) : (
                  recentAttendance.map((a) => (
                    <tr key={a._id}>
                      <td>{a.dateKey}</td>
                      <td>{formatTime(a.checkInTime)}</td>
                      <td>{formatTime(a.checkOutTime)}</td>
                      <td>{formatHours(a.workingHours)}</td>
                      <td>
                        <StatusBadge status={a.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Leave History</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Days</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {leaves.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      No leave requests found.
                    </td>
                  </tr>
                ) : (
                  leaves.map((l) => (
                    <tr key={l._id}>
                      <td>{l.leaveType}</td>
                      <td style={{ fontSize: 12.5 }}>
                        {formatDate(l.startDate)} – {formatDate(l.endDate)}
                      </td>
                      <td>{l.totalDays}</td>
                      <td>
                        <StatusBadge status={l.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Update Contact & Emergency Details"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setEditOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="self-profile-form" className="btn btn-primary">
              Save Changes
            </button>
          </>
        }
      >
        <form id="self-profile-form" onSubmit={handleSaveProfile} className="form-grid">
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input
              type="text"
              className="form-control"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Gender</label>
            <select
              className="form-control"
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
            >
              <option value="Prefer not to say">Prefer not to say</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="form-group full">
            <label className="form-label">Residential Address</label>
            <input
              type="text"
              className="form-control"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Emergency Contact Name</label>
            <input
              type="text"
              className="form-control"
              value={form.emergencyName}
              onChange={(e) => setForm({ ...form, emergencyName: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Relationship</label>
            <input
              type="text"
              className="form-control"
              value={form.emergencyRelation}
              onChange={(e) => setForm({ ...form, emergencyRelation: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label className="form-label">Emergency Phone</label>
            <input
              type="text"
              className="form-control"
              value={form.emergencyPhone}
              onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <Icon size={15} color="#64748b" />
      <span style={{ color: 'var(--text-muted)', minWidth: 85 }}>{label}:</span>
      <span style={{ fontWeight: 500 }}>{value}</span>
    </div>
  );
}

function BalanceBar({ label, remaining, total, color }) {
  const pct = Math.min(100, Math.round((remaining / total) * 100));
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 5 }}>
        <span style={{ fontWeight: 500 }}>{label}</span>
        <span style={{ fontWeight: 700 }}>{remaining} / {total} days</span>
      </div>
      <div style={{ height: 8, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 999 }} />
      </div>
    </div>
  );
}
