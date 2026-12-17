import mongoose from 'mongoose';

const salaryStructureSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      unique: true,
    },
    basicSalary: {
      type: Number,
      required: true,
      min: 0,
    },
    allowances: {
      hra: { type: Number, default: 0, min: 0 },
      transport: { type: Number, default: 0, min: 0 },
      medical: { type: Number, default: 0, min: 0 },
      special: { type: Number, default: 0, min: 0 },
    },
    deductions: {
      tax: { type: Number, default: 0, min: 0 },
      providentFund: { type: Number, default: 0, min: 0 },
      insurance: { type: Number, default: 0, min: 0 },
      other: { type: Number, default: 0, min: 0 },
    },
    currency: {
      type: String,
      default: 'USD',
    },
    effectiveFrom: {
      type: Date,
      default: Date.now,
    },
    bankAccount: {
      bankName: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

export default mongoose.model('SalaryStructure', salaryStructureSchema);
