import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import useActiveOrg from '../../hooks/useActiveOrg';

const RoleRoute = ({ allowedRoles = [], children }) => {
    const { hasRole } = useActiveOrg();

    const isAllowed = allowedRoles.length === 0 || hasRole(...allowedRoles);

    if (!isAllowed) {
        return (
            <div className="flex flex-col items-center justify-center p-20 text-center animate-slide-up">
                <div className="w-16 h-16 rounded-2xl bg-rose-500/10 flex items-center justify-center border border-rose-500/20 mb-4">
                    <ShieldAlert className="w-8 h-8 text-rose-500" />
                </div>
                <h2 className="text-2xl font-bold text-white mb-2">Access Restricted</h2>
                <p className="text-slate-400 max-w-md mb-6">
                    You do not have permission to view this page. This section requires {allowedRoles.join(' or ')} privileges.
                </p>
                <Link
                    to="/"
                    className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl border border-white/10 text-sm font-semibold transition-colors"
                >
                    <ArrowLeft className="w-4 h-4" /> Back to Dashboard
                </Link>
            </div>
        );
    }

    return children;
};

export default RoleRoute;
