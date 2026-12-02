import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toast } from './components/ui';

import useAuthStore from './store/authStore';

// Common guards
import ProtectedRoute from './components/common/ProtectedRoute';
import PublicOnlyRoute from './components/common/PublicOnlyRoute';
import VerifiedRoute from './components/common/VerifiedRoute';
import RoleRoute from './components/common/RoleRoute';

// Layout
import Layout from './components/layout/Layout';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';
import CheckYourEmail from './pages/CheckYourEmail';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Onboarding from './pages/Onboarding';
import Join from './pages/Join';
import Dashboard from './pages/Dashboard';
import Workflows from './pages/Workflows';
import CreateWorkflow from './pages/CreateWorkflow';
import WorkflowDetail from './pages/WorkflowDetail';
import AuditLogs from './pages/AuditLogs';
import Settings from './pages/Settings';
import Roles from './pages/Roles';
import Communication from './pages/Communication';
import CalendarModule from './pages/Calendar';
import Members from './pages/Members';

// Dev-only design playground routes (completely excluded from production build)
const DesignPlayground = import.meta.env.DEV
    ? React.lazy(() => import('./pages/dev/DesignPlayground'))
    : null;
const DesignOverviewReplica = import.meta.env.DEV
    ? React.lazy(() => import('./pages/dev/DesignOverviewReplica'))
    : null;

function App() {
    const { checkAuth } = useAuthStore();

    useEffect(() => {
        checkAuth();
    }, [checkAuth]);

    return (
        <BrowserRouter>
            <Toast />
            <Routes>
                {/* Dev-only Routes: Component Playground & Design Overview Replica */}
                {import.meta.env.DEV && DesignPlayground && (
                    <Route
                        path="/dev/design"
                        element={
                            <React.Suspense fallback={<div className="min-h-screen bg-frame" />}>
                                <DesignPlayground />
                            </React.Suspense>
                        }
                    />
                )}
                {import.meta.env.DEV && DesignOverviewReplica && (
                    <Route
                        path="/dev/design/overview"
                        element={
                            <React.Suspense fallback={<div className="min-h-screen bg-frame" />}>
                                <DesignOverviewReplica />
                            </React.Suspense>
                        }
                    />
                )}

                {/* Public Only Auth Routes */}
                <Route
                    path="/login"
                    element={
                        <PublicOnlyRoute>
                            <Login />
                        </PublicOnlyRoute>
                    }
                />
                <Route
                    path="/register"
                    element={
                        <PublicOnlyRoute>
                            <Register />
                        </PublicOnlyRoute>
                    }
                />
                <Route
                    path="/forgot-password"
                    element={
                        <PublicOnlyRoute>
                            <ForgotPassword />
                        </PublicOnlyRoute>
                    }
                />
                <Route
                    path="/reset-password"
                    element={
                        <PublicOnlyRoute>
                            <ResetPassword />
                        </PublicOnlyRoute>
                    }
                />
                <Route
                    path="/reset-password/:token"
                    element={
                        <PublicOnlyRoute>
                            <ResetPassword />
                        </PublicOnlyRoute>
                    }
                />

                {/* Email Verification & Join */}
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route
                    path="/check-your-email"
                    element={
                        <ProtectedRoute>
                            <CheckYourEmail />
                        </ProtectedRoute>
                    }
                />
                <Route path="/join" element={<Join />} />

                {/* Onboarding Wizard */}
                <Route
                    path="/onboarding"
                    element={
                        <ProtectedRoute>
                            <Onboarding />
                        </ProtectedRoute>
                    }
                />

                {/* Authenticated & Verified Workspace App */}
                <Route
                    path="/"
                    element={
                        <VerifiedRoute>
                            <Layout />
                        </VerifiedRoute>
                    }
                >
                    <Route index element={<Dashboard />} />
                    <Route path="workflows" element={<Workflows />} />
                    <Route path="workflows/create" element={<CreateWorkflow />} />
                    <Route path="workflows/:id" element={<WorkflowDetail />} />
                    <Route
                        path="audit"
                        element={
                            <RoleRoute allowedRoles={['ADMIN', 'HR']}>
                                <AuditLogs />
                            </RoleRoute>
                        }
                    />
                    <Route path="settings" element={<Settings />} />
                    <Route
                        path="roles"
                        element={
                            <RoleRoute allowedRoles={['ADMIN']}>
                                <Roles />
                            </RoleRoute>
                        }
                    />
                    <Route
                        path="members"
                        element={
                            <RoleRoute allowedRoles={['ADMIN', 'HR']}>
                                <Members />
                            </RoleRoute>
                        }
                    />
                    <Route path="communication" element={<Communication />} />
                    <Route path="calendar" element={<CalendarModule />} />
                </Route>

                {/* Catch-all */}
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
