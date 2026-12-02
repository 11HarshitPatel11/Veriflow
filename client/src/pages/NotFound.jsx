import React from 'react';
import { useNavigate } from 'react-router-dom';
import { EmptyState } from '../components/ui';

export function NotFound() {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-sheet text-ink flex items-center justify-center p-6">
            <div className="max-w-lg w-full">
                <EmptyState
                    variant="404"
                    title="Page not found"
                    description="The Veriflow route you requested does not exist or may have moved."
                    actionLabel="Return to overview"
                    onAction={() => navigate('/')}
                />
            </div>
        </div>
    );
}

export default NotFound;
