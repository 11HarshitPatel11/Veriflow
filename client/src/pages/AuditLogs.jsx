import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { Clock, ShieldAlert, User, Activity } from 'lucide-react';
import useAuthStore from '../store/authStore';

const AuditLogs = () => {
    const { user } = useAuthStore();
    
    // Safety check - find role in current organization
    const orgId = localStorage.getItem('orgId');
    const currentOrg = user?.organizations?.find(o => {
        const id = (o.orgId?._id || o.orgId)?.toString();
        return id && orgId && id === orgId.toString();
    });
    const role = currentOrg ? currentOrg.role : 'EMPLOYEE';
    
    const canViewLogs = role === 'ADMIN' || role === 'HR';

    const { data: logs, isLoading } = useQuery({
        queryKey: ['audit-logs', orgId],
        queryFn: async () => {
            const { data } = await api.get('/audit');
            return data;
        },
        enabled: canViewLogs
    });

    if (!canViewLogs) {
        return (
            <div className="flex flex-col items-center justify-center h-[70vh] text-slate-500 animate-fade-in">
                <ShieldAlert className="w-20 h-20 mb-4 text-rose-500/50" />
                <h2 className="text-2xl font-bold text-white mb-2">Access Denied</h2>
                <p>Only ADMIN and HR roles can view organization audit logs.</p>
            </div>
        );
    }

    if (isLoading) return <div className="animate-pulse space-y-4">
        {[1, 2, 3, 4, 5].map(i => <div key={i} className="h-24 glass rounded-2xl"></div>)}
    </div>;

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <h1 className="text-3xl font-bold text-white">Audit Logs</h1>
                <p className="text-slate-400 mt-2">Immutable record of all system events and actions.</p>
            </div>

            <div className="glass-card">
                <div className="space-y-4">
                    {logs?.map((log) => (
                        <div key={log._id} className="flex items-start gap-4 p-4 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-colors">
                            <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center shrink-0">
                                <Activity className="w-5 h-5 text-primary-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-start gap-4">
                                    <h4 className="font-semibold text-white truncate break-all">{log.action.replace(/_/g, ' ')}</h4>
                                    <span className="text-xs text-slate-500 flex items-center gap-1 shrink-0">
                                        <Clock className="w-3 h-3" />
                                        {new Date(log.createdAt).toLocaleString()}
                                    </span>
                                </div>
                                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-4 text-sm text-slate-400">
                                    <div className="flex items-center gap-2 truncate break-all">
                                        <User className="w-4 h-4 shrink-0" />
                                        <span>{log.actorId?.name || 'System'}</span>
                                    </div>
                                    <div className="truncate break-all">
                                        <span className="font-semibold text-slate-300">Entity: </span>
                                        {log.entityType} ({log.entityId.substring(0,8)}...)
                                    </div>
                                </div>
                                {log.details && Object.keys(log.details).length > 0 && (
                                    <pre className="mt-3 p-3 rounded-lg bg-slate-950/50 text-xs text-slate-300 overflow-x-auto border border-white/5 max-w-full">
                                        {JSON.stringify(log.details, null, 2)}
                                    </pre>
                                )}
                            </div>
                        </div>
                    ))}
                    {(!logs || logs.length === 0) && (
                        <div className="text-center text-slate-400 py-10">
                            No logs found for this organization.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AuditLogs;
