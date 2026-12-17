import Department from '../models/Department.js';
import Employee from '../models/Employee.js';

export async function getDepartments(req, res, next) {
  try {
    const departments = await Department.find()
      .populate('manager', 'firstName lastName employeeCode designation email')
      .sort({ name: 1 })
      .lean();

    const employees = await Employee.find()
      .select('firstName lastName employeeCode designation email status department role')
      .lean();

    const employeesByDept = new Map();
    for (const emp of employees) {
      if (!emp.department) continue;
      const key = String(emp.department);
      if (!employeesByDept.has(key)) employeesByDept.set(key, []);
      employeesByDept.get(key).push(emp);
    }

    const enriched = departments.map((dept) => {
      const deptEmployees = employeesByDept.get(String(dept._id)) || [];
      return {
        ...dept,
        employeeCount: deptEmployees.length,
        activeCount: deptEmployees.filter((e) => e.status === 'Active').length,
        employees: deptEmployees,
      };
    });

    res.json({ departments: enriched });
  } catch (err) {
    next(err);
  }
}

export async function getDepartmentEmployees(req, res, next) {
  try {
    const department = await Department.findById(req.params.id).populate(
      'manager',
      'firstName lastName employeeCode designation email'
    );
    if (!department) {
      return res.status(404).json({ message: 'Department not found.' });
    }

    const employees = await Employee.find({ department: department._id })
      .populate('department', 'name code')
      .sort({ firstName: 1 });

    res.json({ department, employees });
  } catch (err) {
    next(err);
  }
}

export async function createDepartment(req, res, next) {
  try {
    const { name, code, description, manager, location } = req.body;
    if (!name || !code) {
      return res.status(400).json({ message: 'Department name and code are required.' });
    }

    if (manager) {
      const mgr = await Employee.findById(manager);
      if (!mgr) return res.status(404).json({ message: 'Selected manager employee not found.' });
    }

    const dept = await Department.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description || '',
      manager: manager || null,
      location: location || 'HQ',
    });

    if (manager) {
      await Employee.findByIdAndUpdate(manager, { department: dept._id });
    }

    const populated = await Department.findById(dept._id).populate(
      'manager',
      'firstName lastName employeeCode designation email'
    );
    res.status(201).json({ department: populated });
  } catch (err) {
    next(err);
  }
}

export async function updateDepartment(req, res, next) {
  try {
    const { name, code, description, manager, location, isActive } = req.body;
    const dept = await Department.findById(req.params.id);
    if (!dept) {
      return res.status(404).json({ message: 'Department not found.' });
    }

    if (manager) {
      const mgr = await Employee.findById(manager);
      if (!mgr) return res.status(404).json({ message: 'Selected manager employee not found.' });
    }

    if (name !== undefined) dept.name = name.trim();
    if (code !== undefined) dept.code = code.trim().toUpperCase();
    if (description !== undefined) dept.description = description;
    if (manager !== undefined) dept.manager = manager || null;
    if (location !== undefined) dept.location = location;
    if (isActive !== undefined) dept.isActive = isActive;

    await dept.save();

    if (manager) {
      await Employee.findByIdAndUpdate(manager, { department: dept._id });
    }

    const populated = await Department.findById(dept._id).populate(
      'manager',
      'firstName lastName employeeCode designation email'
    );
    res.json({ department: populated });
  } catch (err) {
    next(err);
  }
}

export async function assignDepartmentManager(req, res, next) {
  try {
    const { managerId } = req.body;
    const dept = await Department.findById(req.params.id);
    if (!dept) {
      return res.status(404).json({ message: 'Department not found.' });
    }

    if (managerId) {
      const emp = await Employee.findById(managerId);
      if (!emp) return res.status(404).json({ message: 'Employee not found.' });
      dept.manager = emp._id;
      if (!emp.department) {
        emp.department = dept._id;
        await emp.save();
      }
    } else {
      dept.manager = null;
    }

    await dept.save();
    const populated = await Department.findById(dept._id).populate(
      'manager',
      'firstName lastName employeeCode designation email'
    );
    res.json({ department: populated });
  } catch (err) {
    next(err);
  }
}

export async function deleteDepartment(req, res, next) {
  try {
    const dept = await Department.findById(req.params.id);
    if (!dept) {
      return res.status(404).json({ message: 'Department not found.' });
    }

    await Employee.updateMany({ department: dept._id }, { $set: { department: null } });
    await dept.deleteOne();
    res.json({ message: 'Department deleted successfully.' });
  } catch (err) {
    next(err);
  }
}
