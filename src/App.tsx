/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { RoleGuard } from "./components/auth/RoleGuard";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";

// Pages
import LoginPage from "./pages/auth/LoginPage";
import SignupPage from "./pages/auth/SignupPage";
import RoleSelectionPage from "./pages/auth/RoleSelectionPage";
import DashboardLayout from "./components/layout/DashboardLayout";
import CandidateLayout from "./components/layout/CandidateLayout";

// Dashboards
import AdminDashboard from "./pages/dashboards/AdminDashboard";
import RecruiterDashboard from "./pages/dashboards/RecruiterDashboard";
import CandidateDashboard from "./pages/dashboards/CandidateDashboard";
import InterviewerDashboard from "./pages/dashboards/InterviewerDashboard";
import HiringBoardDashboard from "./pages/dashboards/HiringBoardDashboard";
import JobsPage from "./pages/JobsPage";
import CandidatesPage from "./pages/CandidatesPage";
import SettingsPage from "./pages/SettingsPage";
import HomePage from "./pages/HomePage";

// Candidate Specific Pages
import CandidateApplicationsPage from "./pages/candidate/ApplicationsPage";
import CandidateInterviewsPage from "./pages/candidate/InterviewsPage";
import CandidateDocumentsPage from "./pages/candidate/DocumentsPage";
import CandidateMessagesPage from "./pages/candidate/MessagesPage";
import CandidateProgressTrackerPage from "./pages/candidate/ProgressTrackerPage";
import CandidateSettingsPage from "./pages/candidate/SettingsPage";
import CandidateHelpPage from "./pages/candidate/HelpPage";

const DashboardRedirect = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  switch (user.role) {
    case "admin":
      return <Navigate to="/dashboard/admin" replace />;
    case "recruiter":
      return <Navigate to="/dashboard/recruiter" replace />;
    case "candidate":
      return <Navigate to="/dashboard/candidate" replace />;
    case "interviewer":
      return <Navigate to="/dashboard/interviewer" replace />;
    case "board":
      return <Navigate to="/dashboard/hiring-board" replace />;
    default:
      return <Navigate to="/login" replace />;
  }
};

const DashboardLayoutWrapper = () => {
  const { user } = useAuth();
  if (user?.role === "candidate") {
    return <CandidateLayout />;
  }
  return <DashboardLayout />;
};

const SettingsRedirect = () => {
  const { user } = useAuth();
  if (user?.role === "candidate") {
    return <CandidateSettingsPage />;
  }
  return <SettingsPage />;
};

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <AuthProvider>
        <Router>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/auth/select" element={<RoleSelectionPage />} />

            {/* Protected Routes */}
            <Route
              path="/dashboard"
              element={
                <RoleGuard>
                  <DashboardLayoutWrapper />
                </RoleGuard>
              }
            >
              <Route index element={<DashboardRedirect />} />
              <Route
                path="admin"
                element={
                  <RoleGuard allowedRoles={["admin"]}>
                    <AdminDashboard />
                  </RoleGuard>
                }
              />
              <Route
                path="recruiter"
                element={
                  <RoleGuard allowedRoles={["recruiter"]}>
                    <RecruiterDashboard />
                  </RoleGuard>
                }
              />
              <Route
                path="candidate"
                element={
                  <RoleGuard allowedRoles={["candidate"]}>
                    <CandidateDashboard />
                  </RoleGuard>
                }
              />
              <Route
                path="interviewer"
                element={
                  <RoleGuard allowedRoles={["interviewer"]}>
                    <InterviewerDashboard />
                  </RoleGuard>
                }
              />
              <Route
                path="hiring-board"
                element={
                  <RoleGuard allowedRoles={["board"]}>
                    <HiringBoardDashboard />
                  </RoleGuard>
                }
              />
              <Route path="jobs" element={<JobsPage />} />
              <Route path="candidates" element={<CandidatesPage />} />
              
              {/* Candidate Specific Routes */}
              <Route path="applications" element={<CandidateApplicationsPage />} />
              <Route path="interviews" element={<CandidateInterviewsPage />} />
              <Route path="documents" element={<CandidateDocumentsPage />} />
              <Route path="messages" element={<CandidateMessagesPage />} />
              <Route path="progress" element={<CandidateProgressTrackerPage />} />
              <Route path="help" element={<CandidateHelpPage />} />

              <Route 
                path="settings" 
                element={
                  <RoleGuard>
                    {/* We can use a wrapper or conditional here too if we want different settings for different roles */}
                    <SettingsRedirect />
                  </RoleGuard>
                } 
              />
            </Route>

            {/* Fallback */}
            <Route path="/" element={<HomePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
        <Toaster position="top-right" richColors />
      </AuthProvider>
    </ThemeProvider>
  );
}

