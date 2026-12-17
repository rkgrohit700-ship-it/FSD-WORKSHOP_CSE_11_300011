import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Edit2, MapPin, Plus, Trash2, UserCog, Users } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function DepartmentsPage() {
  const { isAdminOrHR } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedDept, setSelectedDept] = useState(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    code: '',
    location: 'HQ',
    description: '',
    manager: '',
  });
  const [formError, setFormError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [deptRes, empRes] = await Promise.all([api.get('/departments'), api.get('/employees')]);
      const depts = deptRes.data.departments;
      setDepartments(depts);
      setEmployees(empRes.data.employees);
      setSelectedDept((prev) => {
        if (!prev) return depts[0] || null;
        return depts.find((d) => d._id === prev._id) || depts[0] || null;
      });
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openCreate() {
    setEditingId(null);
    setForm({ name: '', code: '', location: 'HQ', description: '', manager: '' });
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(dept) {
    setEditingId(dept._id);
    setForm({
      name: dept.name || '',
      code: dept.code || '',
      location: dept.location || 'HQ',
      description: dept.description || '',
      manager: dept.manager?._id || '',
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError('');
    try {
      if (editingId) {
        await api.put(`/departments/${editingId}`, form);
        setBanner({ type: 'success', text: 'Department updated successfully.' });
      } else {
        await api.post('/departments', form);
        setBanner({ type: 'success', text: 'Department created successfully.' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  }

  async function handleAssignManager(deptId, managerId) {
    try {
      await api.patch(`/departments/${deptId}/manager`, { managerId: managerId || null });
      setBanner({ type: 'success', text: 'Department manager updated.' });
      await loadData();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }

  async function handleDelete(dept) {
    if (!window.confirm(`Delete department "${dept.name}"? Employees will be marked unassigned.`)) return;
    try {
      await api.delete(`/departments/${dept._id}`);
      setBanner({ type: 'success', text: 'Department deleted.' });
      await loadData();
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) });
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Departments</h1>
          <p className="page-subtitle">
            Create departments, assign department managers, and inspect teams department-wise.
          </p>
        </div>
        {isAdminOrHR && (
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={17} /> Create Department
          </button>
        )}
      </div>

      {banner && (
        <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {banner.text}
        </div>
      )}

      {loading ? (
        <div className="card card-body">Loading departments...</div>
      ) : (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          {/* Department Cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {departments.map((dept) => {
              const isSelected = selectedDept?._id === dept._id;
              return (
                <div
                  key={dept._id}
                  className="card"
                  style={{
                    cursor: 'pointer',
                    borderColor: isSelected ? 'var(--primary)' : 'var(--border-color)',
                    boxShadow: isSelected ? '0 0 0 2px rgba(79,70,229,0.16)' : undefined,
                  }}
                  onClick={() => setSelectedDept(dept)}
                >
                  <div className="card-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Building2 size={18} color="#4f46e5" />
                          <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 700 }}>{dept.name}</h3>
                          <span className="badge badge-primary">{dept.code}</span>
                        </div>
                        <p style={{ margin: '6px 0 10px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                          {dept.description || 'No description provided.'}
                        </p>
                      </div>

                      {isAdminOrHR && (
                        <div style={{ display: 'flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEdit(dept)}
                            title="Edit Department"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(dept)}
                            title="Delete Department"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10,
                        paddingTop: 10,
                        borderTop: '1px solid var(--border-color)',
                        fontSize: 13,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14, color: 'var(--text-secondary)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Users size={14} /> {dept.employeeCount} Employees ({dept.activeCount} Active)
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <MapPin size={14} /> {dept.location}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <UserCog size={14} color="#4f46e5" />
                        <span style={{ fontWeight: 600 }}>
                          {dept.manager
                            ? `${dept.manager.firstName} ${dept.manager.lastName}`
                            : 'No Manager Assigned'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Department-wise Employee Roster */}
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  {selectedDept ? `${selectedDept.name} Team` : 'Select a Department'}
                </h2>
                {selectedDept && (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    Manager:{' '}
                    {selectedDept.manager
                      ? `${selectedDept.manager.firstName} ${selectedDept.manager.lastName}`
                      : 'Unassigned'}
                  </div>
                )}
              </div>

              {selectedDept && isAdminOrHR && (
                <select
                  className="form-control"
                  style={{ width: 220 }}
                  value={selectedDept.manager?._id || ''}
                  onChange={(e) => handleAssignManager(selectedDept._id, e.target.value)}
                >
                  <option value="">Assign Department Manager...</option>
                  {employees
                    .filter((e) => e.status === 'Active')
                    .map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.firstName} {emp.lastName} ({emp.designation})
                      </option>
                    ))}
                </select>
              )}
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Designation</th>
                    <th>Role</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {!selectedDept || selectedDept.employees?.length === 0 ? (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                        No employees assigned to this department.
                      </td>
                    </tr>
                  ) : (
                    selectedDept.employees.map((emp) => (
                      <tr key={emp._id}>
                        <td>
                          <Link
                            to={`/employees/${emp._id}`}
                            style={{ fontWeight: 600, color: 'var(--primary)' }}
                          >
                            {emp.firstName} {emp.lastName}
                          </Link>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {emp.employeeCode} · {emp.email}
                          </div>
                        </td>
                        <td>{emp.designation}</td>
                        <td>
                          <StatusBadge status={emp.role} />
                        </td>
                        <td>
                          <StatusBadge status={emp.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Update Department' : 'Create Department'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="dept-form" className="btn btn-primary">
              {editingId ? 'Save Department' : 'Create Department'}
            </button>
          </>
        }
      >
        {formError && <div className="alert alert-error">{formError}</div>}
        <form id="dept-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Department Name *</label>
            <input
              type="text"
              className="form-control"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Code *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g., ENG"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Location</label>
            <input
              type="text"
              className="form-control"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Department Manager</label>
            <select
              className="form-control"
              value={form.manager}
              onChange={(e) => setForm({ ...form, manager: e.target.value })}
            >
              <option value="">Unassigned</option>
              {employees
                .filter((e) => e.status === 'Active')
                .map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.firstName} {e.lastName} ({e.designation})
                  </option>
                ))}
            </select>
          </div>
          <div className="form-group full">
            <label className="form-label">Description</label>
            <textarea
              className="form-control"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
