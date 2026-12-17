import React from 'react';

const STATUS_CLASS = {
  Active: 'badge-success',
  Present: 'badge-success',
  Approved: 'badge-success',
  Paid: 'badge-success',
  Late: 'badge-warning',
  Pending: 'badge-warning',
  'Half-Day': 'badge-info',
  Generated: 'badge-info',
  'On Leave': 'badge-primary',
  Inactive: 'badge-neutral',
  Cancelled: 'badge-neutral',
  Absent: 'badge-danger',
  Rejected: 'badge-danger',
  Admin: 'badge-primary',
  HR: 'badge-info',
  Manager: 'badge-warning',
  Employee: 'badge-neutral',
};

export default function StatusBadge({ status }) {
  const cls = STATUS_CLASS[status] || 'badge-neutral';
  return <span className={`badge ${cls}`}>{status || '—'}</span>;
}
