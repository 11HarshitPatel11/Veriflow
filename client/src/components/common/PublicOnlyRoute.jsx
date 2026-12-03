import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuthStore from '../../store/authStore';

export const PublicOnlyRoute = ({ children }) => {
    const { token, user, isLoading } = useAuthStore();
    const location = useLocation();

    if (isLoading) {
        return (
            <div className="h-screen w-screen flex items-center justify-center bg-frame" role="status" aria-label="Loading">
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-brand/30 border-t-brand" />
            </div>
        );
    }

    if (token || user) {
        const from = location.state?.from?.pathname || '/';
        return <Navigate to={from} replace />;
    }

    return children;
};

export default PublicOnlyRoute;
