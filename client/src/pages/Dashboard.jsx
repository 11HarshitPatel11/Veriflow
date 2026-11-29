import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import useAuthStore from '../store/authStore';
import { toast } from 'react-hot-toast';
import {
    Clock,
    CheckCircle2,
    XCircle,
    AlertCircle,
    TrendingUp,
    Users,
    FileCheck,
    X,
    Mail
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useState } from 'react';

const StatCard = ({ title, value, color, ...props }) => {
    const Icon = props.icon;
    return (
        <div className="bg-card border border-line rounded-card p-5 flex items-center gap-5 shadow-sm">
            <div className={`w-14 h-14 rounded-2xl ${color} flex items-center justify-center shrink-0`}>
                <Icon className="text-white w-7 h-7" />
            </div>
            <div>
                <p className="text-muted text-sm font-medium">{title}</p>
                <p className="text-3xl font-bold text-ink mt-1">{value}</p>
            </div>
        </div>
    );
};

const Dashboard = () => {
    const { orgId } = useAuthStore();
    const [isInviteOpen, setIsInviteOpen] = useState(false);
    const [inviteLoading, setInviteLoading] = useState(false);
    const [inviteForm, setInviteForm] = useState({ email: '', role: 'EMPLOYEE' });

    const { data: workflows, isLoading } = useQuery({
        queryKey: ['workflows'],
        queryFn: async () => {
            const { data } = await api.get('/workflows');
            return data;
        }
    });

    const handleInviteSubmit = async (e) => {
        e.preventDefault();
        setInviteLoading(true);
        const activeOrgId = orgId || localStorage.getItem('orgId');
        if (!activeOrgId) {
            toast.error('No active organization selected');
            setInviteLoading(false);
            return;
        }
        try {
            await api.post(`/orgs/${activeOrgId}/invite`, {
                email: inviteForm.email,
                role: inviteForm.role
            });
            toast.success('Invitation sent successfully!');
            setIsInviteOpen(false);
            setInviteForm({ email: '', role: 'EMPLOYEE' });
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to invite user');
        } finally {
            setInviteLoading(false);
        }
    };

    if (isLoading) {
        return (
            <div className="space-y-8 animate-fade-in">
                <div className="flex justify-between items-center">
                    <div className="space-y-2">
                        <div className="h-9 w-64 bg-hover rounded-controls animate-pulse" />
                        <div className="h-4 w-96 bg-hover rounded-controls animate-pulse" />
                    </div>
                    <div className="h-11 w-36 bg-hover rounded-controls animate-pulse" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="h-28 bg-card border border-line rounded-card animate-pulse" />
                    ))}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 h-[450px] bg-card border border-line rounded-card animate-pulse" />
                    <div className="h-[450px] bg-card border border-line rounded-card animate-pulse" />
                </div>
            </div>
        );
    }

    const stats = {
        pending: workflows?.filter(w => w.status === 'SUBMITTED' || w.status === 'OPEN').length || 0,
        approved: workflows?.filter(w => w.status === 'APPROVED' || w.status === 'RESOLVED').length || 0,
        rejected: workflows?.filter(w => w.status === 'REJECTED').length || 0,
        total: workflows?.length || 0
    };

    return (
        <div className="space-y-8 animate-fade-in relative text-ink">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-ink">Dashboard Overview</h1>
                    <p className="text-muted mt-2">Track your organization's processes and approvals.</p>
                </div>
                <Link
                    to="/workflows/create"
                    className="w-full sm:w-auto text-center bg-brand hover:bg-brand-dark text-white px-6 py-3 rounded-controls font-semibold transition-all shadow-sm"
                >
                    New Workflow
                </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Active Workflows" value={stats.pending} icon={Clock} color="bg-brand" />
                <StatCard title="Completed" value={stats.approved} icon={CheckCircle2} color="bg-brand" />
                <StatCard title="Rejected" value={stats.rejected} icon={XCircle} color="bg-coral" />
                <StatCard title="Total" value={stats.total} icon={TrendingUp} color="bg-brand-dark" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 bg-card border border-line rounded-card p-6 h-[500px] flex flex-col shadow-sm">
                    <h3 className="text-xl font-bold text-ink mb-6">Recent Activity</h3>
                    <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                        {workflows?.slice(0, 10).map((workflow) => (
                            <Link
                                key={workflow._id}
                                to={`/workflows/${workflow._id}`}
                                className="flex items-center gap-4 p-4 rounded-row bg-sheet border border-line hover:border-brand/40 transition-all group"
                            >
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${workflow.type === 'APPROVAL' ? 'bg-pill-blue-bg text-pill-blue-text' : 'bg-pill-coral-bg text-pill-coral-text'}`}>
                                    {workflow.type === 'APPROVAL' ? <FileCheck className="w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
                                </div>
                                <div className="flex-1">
                                    <h4 className="font-semibold text-ink group-hover:text-brand transition-colors">{workflow.title}</h4>
                                    <p className="text-xs text-muted mt-1">Created by {workflow.createdBy?.name || 'User'} • {new Date(workflow.createdAt).toLocaleDateString()}</p>
                                </div>
                                <div className="text-right">
                                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${workflow.status === 'APPROVED' || workflow.status === 'RESOLVED' ? 'bg-pill-blue-bg text-pill-blue-text' : workflow.status === 'REJECTED' ? 'bg-pill-coral-bg text-pill-coral-text' : 'bg-pill-neutral-bg text-pill-neutral-text'}`}>
                                        {workflow.status}
                                    </span>
                                </div>
                            </Link>
                        ))}
                        {workflows?.length === 0 && (
                            <div className="h-full flex flex-col items-center justify-center text-muted">
                                <FileCheck className="w-16 h-16 mb-4 opacity-20" />
                                <p>No workflows found yet.</p>
                            </div>
                        )}
                    </div>
                </div>

                <div className="bg-card border border-line rounded-card p-6 shadow-sm">
                    <h3 className="text-xl font-bold text-ink mb-6">Quick Actions</h3>
                    <div className="space-y-4">
                        <button 
                            onClick={() => setIsInviteOpen(true)}
                            className="w-full flex items-center gap-4 p-4 rounded-row bg-sheet border border-line hover:border-brand/40 transition-all text-left group"
                        >
                            <div className="w-10 h-10 rounded-controls bg-brand flex items-center justify-center text-white">
                                <Users className="w-5 h-5" />
                            </div>
                            <div>
                                <span className="block font-bold text-ink group-hover:text-brand transition-colors">Invite Team</span>
                                <span className="text-xs text-muted">Add members to your org</span>
                            </div>
                        </button>

                        <div className="p-6 rounded-card bg-hover/40 border border-line mt-8">
                            <h4 className="font-bold text-ink mb-2">Workflow Health</h4>
                            <p className="text-sm text-muted">Your organization has {stats.pending} pending requests requiring attention.</p>
                            <div className="w-full bg-card h-2 rounded-full mt-4 overflow-hidden border border-line">
                                <div
                                    className="bg-brand h-full rounded-full"
                                    style={{ width: `${workflows?.length ? (stats.approved / workflows.length) * 100 : 0}%` }}
                                ></div>
                            </div>
                            <p className="text-[10px] text-muted mt-2 uppercase font-bold tracking-widest text-right">Success Rate</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Invite Modal */}
            {isInviteOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-frame/80 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-card border border-white/10 rounded-3xl w-full max-w-md p-6 relative shadow-2xl">
                        <button 
                            onClick={() => setIsInviteOpen(false)}
                            className="absolute top-4 right-4 text-muted hover:text-white transition-colors"
                        >
                            <X className="w-6 h-6" />
                        </button>
                        
                        <h2 className="text-2xl font-bold text-white mb-1">Invite Member</h2>
                        <p className="text-sm text-muted mb-6">Add someone new to your organization.</p>
                        
                        <form onSubmit={handleInviteSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-muted mb-1">Email</label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
                                    <input
                                        type="email" required
                                        value={inviteForm.email} onChange={(e) => setInviteForm({...inviteForm, email: e.target.value})}
                                        className="w-full bg-frame border border-white/10 rounded-xl py-2.5 pl-11 pr-4 text-white outline-none focus:border-primary-500/50"
                                        placeholder="jane@company.com"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-muted mb-1">Role</label>
                                <div className="relative">
                                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
                                    <select
                                        value={inviteForm.role} onChange={(e) => setInviteForm({...inviteForm, role: e.target.value})}
                                        className="w-full bg-frame border border-white/10 rounded-xl py-2.5 pl-11 pr-4 text-white outline-none focus:border-primary-500/50 appearance-none"
                                    >
                                        <option value="EMPLOYEE">EMPLOYEE</option>
                                        <option value="MANAGER">MANAGER</option>
                                        <option value="ADMIN">ADMIN</option>
                                        <option value="HR">HR</option>
                                        <option value="FINANCE">FINANCE</option>
                                    </select>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={inviteLoading}
                                className="w-full mt-4 bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-all disabled:opacity-50"
                            >
                                {inviteLoading ? 'Inviting...' : 'Send Invitation'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Dashboard;
