import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuthStore from '../../store/authStore';

export const PublicOnlyRoute = ({ children }) => {
    const { token, user } = useAuthStore();
    const location = useLocation();

    if (token || user) {
        const from = location.state?.from?.pathname || '/';
        return <Navigate to={from} replace />;
    }

    return children;
};

export default PublicOnlyRoute;
