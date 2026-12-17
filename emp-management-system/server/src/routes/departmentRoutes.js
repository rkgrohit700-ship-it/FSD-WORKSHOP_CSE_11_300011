import express from 'express';
import {
  assignDepartmentManager,
  createDepartment,
  deleteDepartment,
  getDepartmentEmployees,
  getDepartments,
  updateDepartment,
} from '../controllers/departmentController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getDepartments);
router.get('/:id/employees', getDepartmentEmployees);
router.post('/', authorize('Admin', 'HR'), createDepartment);
router.put('/:id', authorize('Admin', 'HR'), updateDepartment);
router.patch('/:id/manager', authorize('Admin', 'HR'), assignDepartmentManager);
router.delete('/:id', authorize('Admin', 'HR'), deleteDepartment);

export default router;
