import React, { useCallback, useEffect, useState } from 'react';
import { CalendarOff, CheckCircle2, Plus, XCircle } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { formatDate } from '../utils/format';

export default function LeavesPage() {
  const { user, isManagerOrAbove } = useAuth();
  const [leaves, setLeaves] = useState([]);
  const [balance, setBalance] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [scope, setScope] = useState('all');
  const [banner, setBanner] = useState(null);

  const [applyOpen, setApplyOpen] = useState(false);
  const [form, setForm] = useState({
    leaveType: 'Casual',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: '',
  });
  const [formError, setFormError] = useState('');

  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewRemarks, setReviewRemarks] = useState('');

  const loadLeaves = useCallback(async () => {
    try {
      const res = await api.get('/leaves', {
        params: {
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(typeFilter ? { leaveType: typeFilter } : {}),
          ...(scope === 'mine' ? { scope: 'mine' } : {}),
        },
      });
      setLeaves(res.data.leaves);
      setBalance(res.data.leaveBalance);
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }, [statusFilter, typeFilter, scope]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const computedDays = (() => {
    if (!form.startDate || !form.endDate) return 0;
    const s = new Date(form.startDate);
    const e = new Date(form.endDate);
    if (e < s) return 0;
    return Math.floor((e - s) / (1000 * 60 * 60 * 24)) + 1;
  })();

  async function handleApply(e) {
    e.preventDefault();
    setFormError('');
    try {
      await api.post('/leaves', form);
      setApplyOpen(false);
      setForm({
        leaveType: 'Casual',
        startDate: new Date().toISOString().slice(0, 10),
        endDate: new Date().toISOString().slice(0, 10),
        reason: '',
      });
      setBanner({ type: 'success', text: 'Leave request submitted for review.' });
      await loadLeaves();
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  }

  async function handleReview(status) {
    if (!reviewTarget) return;
    try {
      await api.patch(`/leaves/${reviewTarget._id}/review`, {
        status,
        reviewerRemarks: reviewRemarks,
      });
      setReviewTarget(null);
      setReviewRemarks('');
      setBanner({ type: 'success', text: `Leave request ${status.toLowerCase()}.` });
      await loadLeaves();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }

  async function handleCancel(leaveId) {
    try {
      await api.patch(`/leaves/${leaveId}/cancel`);
      setBanner({ type: 'success', text: 'Leave request cancelled.' });
      await loadLeaves();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }

  const currentEmpId = String(user?.employee?._id || user?.employee || '');

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Leave Management</h1>
          <p className="page-subtitle">
            Apply for Casual, Sick, or Earned leave, track balances, and review team requests.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setApplyOpen(true)}>
          <Plus size={17} /> Apply for Leave
        </button>
      </div>

      {banner && (
        <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {banner.text}
        </div>
      )}

      {/* Leave Balance Cards */}
      <div className="grid-3" style={{ marginBottom: 22 }}>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Casual Leave Balance</div>
            <div className="kpi-value">{balance?.casual ?? 0} days</div>
            <div className="kpi-meta">Annual allocation: 12 days</div>
          </div>
          <div className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
            <CalendarOff size={20} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Sick Leave Balance</div>
            <div className="kpi-value">{balance?.sick ?? 0} days</div>
            <div className="kpi-meta">Annual allocation: 10 days</div>
          </div>
          <div className="kpi-icon" style={{ background: '#ecfdf5', color: '#10b981' }}>
            <CalendarOff size={20} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Earned Leave Balance</div>
            <div className="kpi-value">{balance?.earned ?? 0} days</div>
            <div className="kpi-meta">Annual allocation: 15 days</div>
          </div>
          <div className="kpi-icon" style={{ background: '#f0f9ff', color: '#0284c7' }}>
            <CalendarOff size={20} />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-body filter-bar">
          {isManagerOrAbove && (
            <div className="tabs" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={`tab-btn ${scope === 'all' ? 'active' : ''}`}
                onClick={() => setScope('all')}
              >
                Team & All Requests
              </button>
              <button
                type="button"
                className={`tab-btn ${scope === 'mine' ? 'active' : ''}`}
                onClick={() => setScope('mine')}
              >
                My Requests
              </button>
            </div>
          )}

          <select
            className="form-control"
            style={{ width: 170 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <select
            className="form-control"
            style={{ width: 170 }}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All Leave Types</option>
            <option value="Casual">Casual</option>
            <option value="Sick">Sick</option>
            <option value="Earned">Earned</option>
          </select>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Leave Type</th>
                <th>Duration</th>
                <th>Days</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Reviewer Remarks</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {leaves.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No leave requests found.
                  </td>
                </tr>
              ) : (
                leaves.map((l) => {
                  const isOwn = String(l.employee?._id || '') === currentEmpId;
                  const canReview =
                    isManagerOrAbove && l.status === 'Pending' && (user.role !== 'Manager' || !isOwn);

                  return (
                    <tr key={l._id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {l.employee?.firstName} {l.employee?.lastName}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {l.employee?.department?.name || '—'}
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={l.leaveType} />
                      </td>
                      <td style={{ fontSize: 13 }}>
                        {formatDate(l.startDate)} – {formatDate(l.endDate)}
                      </td>
                      <td style={{ fontWeight: 600 }}>{l.totalDays}d</td>
                      <td style={{ maxWidth: 240 }}>{l.reason}</td>
                      <td>
                        <StatusBadge status={l.status} />
                      </td>
                      <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {l.reviewerRemarks || (l.reviewedBy ? `Reviewed by ${l.reviewedBy.name}` : '—')}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {canReview && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                setReviewTarget(l);
                                setReviewRemarks('');
                              }}
                            >
                              Review
                            </button>
                          )}
                          {isOwn && l.status === 'Pending' && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleCancel(l._id)}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Apply Leave Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply for Leave"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setApplyOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="apply-leave-form" className="btn btn-primary">
              Submit Request
            </button>
          </>
        }
      >
        {formError && <div className="alert alert-error">{formError}</div>}
        <form id="apply-leave-form" onSubmit={handleApply} className="form-grid">
          <div className="form-group">
            <label className="form-label">Leave Type *</label>
            <select
              className="form-control"
              value={form.leaveType}
              onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
            >
              <option value="Casual">Casual ({balance?.casual ?? 0} available)</option>
              <option value="Sick">Sick ({balance?.sick ?? 0} available)</option>
              <option value="Earned">Earned ({balance?.earned ?? 0} available)</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Calculated Days</label>
            <input type="text" className="form-control" value={`${computedDays} day(s)`} disabled />
          </div>
          <div className="form-group">
            <label className="form-label">Start Date *</label>
            <input
              type="date"
              className="form-control"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">End Date *</label>
            <input
              type="date"
              className="form-control"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              required
            />
          </div>
          <div className="form-group full">
            <label className="form-label">Reason *</label>
            <textarea
              className="form-control"
              rows={3}
              placeholder="Briefly describe the reason for leave..."
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              required
            />
          </div>
        </form>
      </Modal>

      {/* Review Leave Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title="Review Leave Request"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setReviewTarget(null)}>
              Close
            </button>
            <button type="button" className="btn btn-danger" onClick={() => handleReview('Rejected')}>
              <XCircle size={16} /> Reject
            </button>
            <button type="button" className="btn btn-success" onClick={() => handleReview('Approved')}>
              <CheckCircle2 size={16} /> Approve
            </button>
          </>
        }
      >
        {reviewTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ background: '#f8fafc', padding: 14, borderRadius: 10, fontSize: 13.5 }}>
              <div>
                <strong>Employee:</strong> {reviewTarget.employee?.firstName}{' '}
                {reviewTarget.employee?.lastName}
              </div>
              <div style={{ marginTop: 4 }}>
                <strong>Leave:</strong> {reviewTarget.leaveType} ({reviewTarget.totalDays} days ·{' '}
                {formatDate(reviewTarget.startDate)} – {formatDate(reviewTarget.endDate)})
              </div>
              <div style={{ marginTop: 4 }}>
                <strong>Reason:</strong> {reviewTarget.reason}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Reviewer Remarks (optional)</label>
              <textarea
                className="form-control"
                rows={3}
                placeholder="Add approval note or reason for rejection..."
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
