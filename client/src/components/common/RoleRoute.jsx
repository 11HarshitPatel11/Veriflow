import { useNavigate } from 'react-router-dom';
import useActiveOrg from '../../hooks/useActiveOrg';
import { EmptyState } from '../ui';

const RoleRoute = ({ allowedRoles = [], children }) => {
    const navigate = useNavigate();
    const { hasRole } = useActiveOrg();

    const isAllowed = allowedRoles.length === 0 || hasRole(...allowedRoles);

    if (!isAllowed) {
        return (
            <div className="max-w-3xl mx-auto py-12 animate-fade-in">
                <EmptyState
                    variant="403"
                    title="Access restricted"
                    description={`You do not have permission to view this page. Required role: ${allowedRoles.join(' or ')}.`}
                    actionLabel="Back to overview"
                    onAction={() => navigate('/')}
                />
            </div>
        );
    }

    return children;
};

export default RoleRoute;
