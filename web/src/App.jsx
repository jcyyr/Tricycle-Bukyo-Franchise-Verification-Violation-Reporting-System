import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import RequireRole from "./RequireRole";
import Login from "./pages/auth/Login";
import AdminLayout from "./layouts/AdminLayout";
import AdminDashboard from "./pages/admin/Dashboard";
import UserManagement from "./pages/admin/UserManagement";
import SPLayout from "./layouts/SPLayout";
import TOPSLayout from "./layouts/TOPSLayout";
import TreasuryLayout from "./layouts/TreasuryLayout";
import FranchiseRecords from "./pages/sp/FranchiseRecords";
import SPDashboard from "./pages/sp/Dashboard";
import ViolationEvaluation from "./pages/sp/ViolationEvaluation";
import Reports from "./pages/sp/Reports";
import Home from "./pages/tops/Home";
import DriverFile from "./pages/tops/DriverFile";
import Verify from "./pages/tops/Verify";
import TreasuryDashboard from "./pages/treasury/Dashboard";
import ViolationAssessment from "./pages/treasury/ViolationAssessment";
import ViolationsHistory from "./pages/treasury/ViolationsHistory";
import PenaltyAssessment from "./pages/treasury/PenaltyAssessment";
import PaymentSettlement from "./pages/treasury/PaymentSettlement";

function ComingSoon({ title }) {
  return <h1>{title} (coming soon)</h1>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />

        <Route
          path="/admin"
          element={
            <RequireRole roles={["admin"]}>
              <AdminLayout />
            </RequireRole>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="users" element={<UserManagement />} />
          <Route path="accounts" element={<ComingSoon title="Account Management" />} />
          <Route path="activity" element={<ComingSoon title="Activity / History" />} />
          <Route path="audit-logs" element={<ComingSoon title="Audit Logs" />} />
          <Route path="system" element={<ComingSoon title="System Monitoring" />} />
          <Route path="violations" element={<ComingSoon title="Violation Monitoring" />} />
          <Route path="security" element={<ComingSoon title="Security / Configuration" />} />
          <Route path="account" element={<ComingSoon title="Account / Profile" />} />
          <Route path="password" element={<ComingSoon title="Change Password" />} />
          <Route path="about" element={<ComingSoon title="About" />} />
        </Route>

        <Route
          path="/sp"
          element={
            <RequireRole roles={["sp_personnel"]}>
              <SPLayout />
            </RequireRole>
          }
        >
          <Route index element={<Navigate to="/sp/dashboard" replace />} />
          <Route path="dashboard" element={<SPDashboard />} />
          <Route path="franchises" element={<FranchiseRecords />} />
          <Route path="evaluations" element={<ViolationEvaluation />} />
          <Route path="reports" element={<Reports />} />
        </Route>

        <Route
          path="/tops"
          element={
            <RequireRole roles={["tops_officer"]}>
              <TOPSLayout />
            </RequireRole>
          }
        >
          <Route index element={<Navigate to="/tops/home" replace />} />
          <Route path="home" element={<Home />} />
          <Route path="verify" element={<Verify />} />
          <Route path="verify/id/:id" element={<DriverFile />} />
          <Route path="verify/:token" element={<DriverFile />} />
          <Route
            path="report"
            element={<ComingSoon title="Report Violation" />}
          />
          <Route path="history" element={<ComingSoon title="History" />} />
          <Route path="account" element={<ComingSoon title="Account" />} />
        </Route>

        <Route
          path="/treasury"
          element={
            <RequireRole roles={["treasury"]}>
              <TreasuryLayout />
            </RequireRole>
          }
        >
          <Route index element={<Navigate to="/treasury/dashboard" replace />} />
          <Route path="dashboard" element={<TreasuryDashboard />} />
          <Route path="assessment" element={<ViolationAssessment />} />
          <Route path="violations" element={<ViolationsHistory />} />
          <Route path="penalty" element={<PenaltyAssessment />} />
          <Route path="payments" element={<PaymentSettlement />} />
          <Route path="account" element={<ComingSoon title="Account / Profile" />} />
          <Route path="password" element={<ComingSoon title="Change Password" />} />
          <Route path="about" element={<ComingSoon title="About" />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
