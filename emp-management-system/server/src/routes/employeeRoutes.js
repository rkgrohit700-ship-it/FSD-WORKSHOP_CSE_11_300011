import express from 'express';
import {
  createEmployee,
  deleteEmployee,
  getEmployeeById,
  getEmployees,
  toggleEmployeeStatus,
  updateEmployee,
} from '../controllers/employeeController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getEmployees);
router.get('/:id', getEmployeeById);
router.post('/', authorize('Admin', 'HR'), createEmployee);
router.put('/:id', updateEmployee);
router.patch('/:id/status', authorize('Admin', 'HR'), toggleEmployeeStatus);
router.delete('/:id', authorize('Admin', 'HR'), deleteEmployee);

export default router;
