import React, { useEffect, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Skeleton, Toast } from './components/ui';
import RouteErrorBoundary from './components/common/RouteErrorBoundary';

import useAuthStore from './store/authStore';

// Common guards
import ProtectedRoute from './components/common/ProtectedRoute';
import PublicOnlyRoute from './components/common/PublicOnlyRoute';
import VerifiedRoute from './components/common/VerifiedRoute';
import RoleRoute from './components/common/RoleRoute';

// Layout
import Layout from './components/layout/Layout';

// Lazy-loaded Pages (route splitting)
const Login = React.lazy(() => import('./pages/Login'));
const Register = React.lazy(() => import('./pages/Register'));
const VerifyEmail = React.lazy(() => import('./pages/VerifyEmail'));
const CheckYourEmail = React.lazy(() => import('./pages/CheckYourEmail'));
const ForgotPassword = React.lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = React.lazy(() => import('./pages/ResetPassword'));
const Onboarding = React.lazy(() => import('./pages/Onboarding'));
const Join = React.lazy(() => import('./pages/Join'));
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const Workflows = React.lazy(() => import('./pages/Workflows'));
const CreateWorkflow = React.lazy(() => import('./pages/CreateWorkflow'));
const WorkflowDetail = React.lazy(() => import('./pages/WorkflowDetail'));
const AuditLogs = React.lazy(() => import('./pages/AuditLogs'));
const Settings = React.lazy(() => import('./pages/Settings'));
const Roles = React.lazy(() => import('./pages/Roles'));
const Communication = React.lazy(() => import('./pages/Communication'));
const CalendarModule = React.lazy(() => import('./pages/Calendar'));
const Members = React.lazy(() => import('./pages/Members'));
const Projects = React.lazy(() => import('./pages/Projects'));
const ProjectDetail = React.lazy(() => import('./pages/ProjectDetail'));
const Decisions = React.lazy(() => import('./pages/Decisions'));
const NotFound = React.lazy(() => import('./pages/NotFound'));

// Dev-only design playground routes (excluded from production build)
const DesignPlayground = import.meta.env.DEV
    ? React.lazy(() => import('./pages/dev/DesignPlayground'))
    : null;
const DesignOverviewReplica = import.meta.env.DEV
    ? React.lazy(() => import('./pages/dev/DesignOverviewReplica'))
    : null;

function RouteFallback() {
    return (
        <div
            className="max-w-5xl mx-auto py-6 px-4 space-y-4"
            role="status"
            aria-label="Loading view"
        >
            <Skeleton variant="text" width={180} />
            <Skeleton variant="card" height={220} />
            <Skeleton variant="card" height={160} />
        </div>
    );
}

function LazyGuard({ children }) {
    return (
        <RouteErrorBoundary>
            <Suspense fallback={<RouteFallback />}>{children}</Suspense>
        </RouteErrorBoundary>
    );
}

function App() {
    const { checkAuth } = useAuthStore();

    useEffect(() => {
        checkAuth();
    }, [checkAuth]);

    return (
        <BrowserRouter>
            <Toast />
            <LazyGuard>
                <Routes>
                    {/* Dev-only Routes: Component Playground & Design Overview Replica */}
                    {import.meta.env.DEV && DesignPlayground && (
                        <Route path="/dev/design" element={<DesignPlayground />} />
                    )}
                    {import.meta.env.DEV && DesignOverviewReplica && (
                        <Route path="/dev/design/overview" element={<DesignOverviewReplica />} />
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
                        <Route path="decisions" element={<Decisions />} />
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
                        <Route path="projects" element={<Projects />} />
                        <Route path="projects/new" element={<Projects openNewOnMount />} />
                        <Route path="projects/:id" element={<ProjectDetail />} />
                    </Route>

                    {/* Catch-all 404 */}
                    <Route path="*" element={<NotFound />} />
                </Routes>
            </LazyGuard>
        </BrowserRouter>
    );
}

export default App;
