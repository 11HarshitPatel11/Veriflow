import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import useAuthStore from './store/authStore';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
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
import Join from './pages/Join';
import Layout from './components/layout/Layout';
import RoleRoute from './components/common/RoleRoute';

const ProtectedRoute = ({ children }) => {
  const { token, isLoading } = useAuthStore();

  if (isLoading) return <div className="h-screen w-screen flex items-center justify-center bg-slate-950">
    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500"></div>
  </div>;

  if (!token) return <Navigate to="/login" />;

  return children;
};

function App() {
  const { checkAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <BrowserRouter>
      <Toaster position="top-right" />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/join" element={<Join />} />

        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="workflows" element={<Workflows />} />
          <Route path="workflows/create" element={<CreateWorkflow />} />
          <Route path="workflows/:id" element={<WorkflowDetail />} />
          <Route path="audit" element={<RoleRoute allowedRoles={['ADMIN', 'HR']}><AuditLogs /></RoleRoute>} />
          <Route path="settings" element={<Settings />} />
          <Route path="roles" element={<RoleRoute allowedRoles={['ADMIN']}><Roles /></RoleRoute>} />
          <Route path="members" element={<RoleRoute allowedRoles={['ADMIN', 'HR']}><Members /></RoleRoute>} />
          <Route path="communication" element={<Communication />} />
          <Route path="calendar" element={<CalendarModule />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
