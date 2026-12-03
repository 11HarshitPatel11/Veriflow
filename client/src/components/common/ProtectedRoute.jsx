import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuthStore from '../../store/authStore';

export const ProtectedRoute = ({ children }) => {
    const { token, user, isLoading } = useAuthStore();
    const location = useLocation();

    if (isLoading) {
        return (
            <div className="h-screen w-screen flex items-center justify-center bg-frame" role="status" aria-label="Loading workspace">
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-brand/30 border-t-brand" />
            </div>
        );
    }

    if (!token && !user) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return children;
};

export default ProtectedRoute;
