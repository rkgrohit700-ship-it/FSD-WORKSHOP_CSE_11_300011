import express from 'express';
import {
  generatePayroll,
  getPayrollById,
  getPayrolls,
  getSalaryStructures,
  markPayrollPaid,
  upsertSalaryStructure,
} from '../controllers/payrollController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/structures', authorize('Admin', 'HR'), getSalaryStructures);
router.put('/structures', authorize('Admin', 'HR'), upsertSalaryStructure);

router.get('/', getPayrolls);
router.post('/generate', authorize('Admin', 'HR'), generatePayroll);
router.get('/:id', getPayrollById);
router.patch('/:id/pay', authorize('Admin', 'HR'), markPayrollPaid);

export default router;
