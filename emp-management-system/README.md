# WorkPulse HRMS · Centralized Employee Management System

A full-stack MERN (MongoDB, Express/Node.js, React) web application to centrally manage employees, departments, attendance, leave requests, payroll, and workforce analytics.

## Modules & Features

1. **Authentication & Authorization**
   - User registration, JWT login, and role-based access control (`Admin`, `HR`, `Manager`, `Employee`)
   - Forgot password & token-based password reset flow
   - Account activation synced with employee Active/Inactive status
2. **Employee Management**
   - Create, view, edit, and delete employee records
   - Search by name, code, email, or designation and filter by department/status
   - Full employee profile view with leave balances, compensation summary, recent attendance, and self-service contact updates
   - Department, designation, reporting manager, and Active/Inactive status management
3. **Department Management**
   - Create and update departments
   - Assign department managers
   - Department-wise team roster inspection
4. **Attendance Management**
   - One-click daily Check-In and Check-Out with automatic timestamping
   - Server-side working hours & overtime calculation
   - Filterable attendance history + Admin/HR manual attendance entry
   - Monthly attendance summary report with CSV export
5. **Leave Management**
   - Apply for `Casual`, `Sick`, or `Earned` leave with live day calculation & balance validation
   - View leave balances and request history
   - Approve/reject requests with reviewer remarks (Admin/HR/Manager) or cancel pending requests
6. **Payroll Management**
   - Configure employee salary structures (Basic, HRA/Transport/Medical/Special allowances, Tax/PF/Insurance deductions)
   - Generate single or batch monthly salary slips with automatic attendance/unpaid leave calculation
   - Printable / PDF-ready Salary Slip modal (`window.print()`)
   - Payroll history tracking & Mark as Paid workflow
7. **Dashboard & Reports**
   - Total & active/inactive employee counts
   - Department-wise headcount distribution chart
   - Today's Present vs Absent vs On Leave breakdown
   - Pending leave requests queue with quick actions
   - Monthly payroll summary & 7-day attendance trend bar chart

## Project Structure

- `server/` — Express API, Mongoose schemas, RBAC middleware, embedded MongoDB fallback (`mongodb-memory-server`), demo seeder, and integration tests
- `client/` — React + Vite SPA, Recharts analytics, Lucide icons, and responsive UI

## Running Locally

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment (optional)
Copy `server/.env.example` to `server/.env` and set `MONGO_URI` if using an external MongoDB instance. By default in development, if no local MongoDB server is running on `127.0.0.1:27017`, the backend automatically boots an embedded `mongodb-memory-server` and seeds demo accounts.

### 3. Run Backend & Frontend
```bash
# Terminal 1 (Backend on http://localhost:5000)
npm run dev:server

# Terminal 2 (Frontend on http://localhost:5173)
npm run dev:client
```

### 4. Demo Accounts (Password: `Password@123`)
- **Admin:** `admin@workpulse.io`
- **HR:** `hr@workpulse.io`
- **Manager:** `manager@workpulse.io`
- **Employee:** `employee@workpulse.io`

## Testing & Building
```bash
npm run test:server
npm run build:client
```
