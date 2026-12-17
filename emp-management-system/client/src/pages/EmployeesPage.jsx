import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit2, Eye, Plus, Search, Trash2, UserCheck, UserX } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { formatDate } from '../utils/format';

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  department: '',
  designation: '',
  role: 'Employee',
  reportingManager: '',
  employmentType: 'Full-Time',
  status: 'Active',
  dateOfJoining: new Date().toISOString().slice(0, 10),
  password: '',
};

export default function EmployeesPage() {
  const { isAdminOrHR } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [empRes, deptRes] = await Promise.all([
        api.get('/employees', {
          params: {
            ...(search ? { search } : {}),
            ...(deptFilter ? { department: deptFilter } : {}),
            ...(statusFilter ? { status: statusFilter } : {}),
          },
        }),
        api.get('/departments'),
      ]);
      setEmployees(empRes.data.employees);
      setDepartments(deptRes.data.departments);
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadData, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  function openAddModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(emp) {
    setEditingId(emp._id);
    setForm({
      firstName: emp.firstName || '',
      lastName: emp.lastName || '',
      email: emp.email || '',
      phone: emp.phone || '',
      department: emp.department?._id || '',
      designation: emp.designation || '',
      role: emp.role || 'Employee',
      reportingManager: emp.reportingManager?._id || '',
      employmentType: emp.employmentType || 'Full-Time',
      status: emp.status || 'Active',
      dateOfJoining: emp.dateOfJoining ? emp.dateOfJoining.slice(0, 10) : '',
      password: '',
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (editingId) {
        await api.put(`/employees/${editingId}`, form);
        setBanner({ type: 'success', text: 'Employee record updated.' });
      } else {
        await api.post('/employees', form);
        setBanner({ type: 'success', text: 'New employee added and portal account created.' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(emp) {
    const nextStatus = emp.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await api.patch(`/employees/${emp._id}/status`, { status: nextStatus });
      setBanner({ type: 'success', text: `${emp.firstName} ${emp.lastName} marked ${nextStatus}.` });
      await loadData();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }

  async function handleDelete(emp) {
    if (!window.confirm(`Delete employee record for ${emp.firstName} ${emp.lastName}?`)) return;
    try {
      await api.delete(`/employees/${emp._id}`);
      setBanner({ type: 'success', text: 'Employee record deleted.' });
      await loadData();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Employee Directory</h1>
          <p className="page-subtitle">
            Manage employee profiles, designations, departments, and active/inactive status.
          </p>
        </div>
        {isAdminOrHR && (
          <button type="button" className="btn btn-primary" onClick={openAddModal}>
            <Plus size={17} /> Add Employee
          </button>
        )}
      </div>

      {banner && (
        <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {banner.text}
        </div>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body filter-bar">
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="form-control"
              style={{ paddingLeft: 36 }}
              placeholder="Search by name, code, email, or designation..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-control"
            style={{ width: 200 }}
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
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
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Code</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Role</th>
                <th>Joined</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    Loading employees...
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No matching employee records found.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {emp.firstName} {emp.lastName}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{emp.email}</div>
                    </td>
                    <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{emp.employeeCode}</td>
                    <td>{emp.department?.name || 'Unassigned'}</td>
                    <td>{emp.designation}</td>
                    <td>
                      <StatusBadge status={emp.role} />
                    </td>
                    <td>{formatDate(emp.dateOfJoining)}</td>
                    <td>
                      <StatusBadge status={emp.status} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Link to={`/employees/${emp._id}`} className="btn btn-secondary btn-sm" title="View Profile">
                          <Eye size={14} />
                        </Link>
                        {isAdminOrHR && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openEditModal(emp)}
                              title="Edit"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleToggleStatus(emp)}
                              title={emp.status === 'Active' ? 'Deactivate' : 'Activate'}
                            >
                              {emp.status === 'Active' ? <UserX size={14} /> : <UserCheck size={14} />}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDelete(emp)}
                              title="Delete"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Employee Record' : 'Add New Employee'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="employee-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Employee'}
            </button>
          </>
        }
      >
        {formError && <div className="alert alert-error">{formError}</div>}
        <form id="employee-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">First Name *</label>
            <input
              type="text"
              className="form-control"
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Last Name *</label>
            <input
              type="text"
              className="form-control"
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email *</label>
            <input
              type="email"
              className="form-control"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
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
            <label className="form-label">Department</label>
            <select
              className="form-control"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
            >
              <option value="">Unassigned</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Designation *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g., Senior Developer"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Access Role</label>
            <select
              className="form-control"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="Employee">Employee</option>
              <option value="Manager">Manager</option>
              <option value="HR">HR</option>
              <option value="Admin">Admin</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Reporting Manager</label>
            <select
              className="form-control"
              value={form.reportingManager}
              onChange={(e) => setForm({ ...form, reportingManager: e.target.value })}
            >
              <option value="">None</option>
              {employees
                .filter((e) => e._id !== editingId)
                .map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.firstName} {e.lastName} ({e.designation})
                  </option>
                ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Employment Type</label>
            <select
              className="form-control"
              value={form.employmentType}
              onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
            >
              <option value="Full-Time">Full-Time</option>
              <option value="Part-Time">Part-Time</option>
              <option value="Contract">Contract</option>
              <option value="Intern">Intern</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select
              className="form-control"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Joining Date</label>
            <input
              type="date"
              className="form-control"
              value={form.dateOfJoining}
              onChange={(e) => setForm({ ...form, dateOfJoining: e.target.value })}
            />
          </div>
          {!editingId && (
            <div className="form-group">
              <label className="form-label">Initial Portal Password (optional)</label>
              <input
                type="password"
                className="form-control"
                placeholder="Defaults to Welcome@123"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
