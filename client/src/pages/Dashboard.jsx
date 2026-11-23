import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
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
    User,
    Mail,
    Lock
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useState } from 'react';

const StatCard = ({ title, value, color, ...props }) => {
    const Icon = props.icon;
    return (
        <div className="glass-card flex items-center gap-5">
            <div className={`w-14 h-14 rounded-2xl ${color} flex items-center justify-center`}>
                <Icon className="text-white w-7 h-7" />
            </div>
            <div>
                <p className="text-slate-400 text-sm font-medium">{title}</p>
                <p className="text-3xl font-bold text-white mt-1">{value}</p>
            </div>
        </div>
    );
};

const Dashboard = () => {
    const [isInviteOpen, setIsInviteOpen] = useState(false);
    const [inviteLoading, setInviteLoading] = useState(false);
    const [inviteForm, setInviteForm] = useState({ name: '', email: '', role: 'EMPLOYEE', password: '' });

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
        try {
            await api.post('/auth/invite', inviteForm);
            toast.success('User successfully invited to the organization!');
            setIsInviteOpen(false);
            setInviteForm({ name: '', email: '', role: 'EMPLOYEE', password: '' });
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to invite user');
        } finally {
            setInviteLoading(false);
        }
    };

    if (isLoading) return <div className="animate-pulse space-y-8">
        <div className="h-40 glass rounded-3xl"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-32 glass rounded-2xl"></div>)}
        </div>
    </div>;

    const stats = {
        pending: workflows?.filter(w => w.status === 'SUBMITTED' || w.status === 'OPEN').length || 0,
        approved: workflows?.filter(w => w.status === 'APPROVED' || w.status === 'RESOLVED').length || 0,
        rejected: workflows?.filter(w => w.status === 'REJECTED').length || 0,
        total: workflows?.length || 0
    };

    return (
        <div className="space-y-8 animate-fade-in relative">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-white">Dashboard Overview</h1>
                    <p className="text-slate-400 mt-2">Track your organization's processes and approvals.</p>
                </div>
                <Link
                    to="/workflows/create"
                    className="w-full sm:w-auto text-center bg-primary-500 hover:bg-primary-600 text-white px-6 py-3 rounded-xl font-semibold transition-all shadow-lg shadow-primary-500/20"
                >
                    New Workflow
                </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Active Workflows" value={stats.pending} icon={Clock} color="bg-amber-500" />
                <StatCard title="Completed" value={stats.approved} icon={CheckCircle2} color="bg-emerald-500" />
                <StatCard title="Rejected" value={stats.rejected} icon={XCircle} color="bg-rose-500" />
                <StatCard title="Total" value={stats.total} icon={TrendingUp} color="bg-primary-500" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 glass-card h-[500px] flex flex-col">
                    <h3 className="text-xl font-bold text-white mb-6">Recent Activity</h3>
                    <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                        {workflows?.slice(0, 10).map((workflow) => (
                            <Link
                                key={workflow._id}
                                to={`/workflows/${workflow._id}`}
                                className="flex items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 hover:bg-white/10 transition-all group"
                            >
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${workflow.type === 'APPROVAL' ? 'bg-primary-500/20 text-primary-400' : 'bg-rose-500/20 text-rose-400'}`}>
                                    {workflow.type === 'APPROVAL' ? <FileCheck className="w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
                                </div>
                                <div className="flex-1">
                                    <h4 className="font-semibold text-white group-hover:text-primary-400 transition-colors">{workflow.title}</h4>
                                    <p className="text-xs text-slate-500 mt-1">Created by {workflow.createdBy.name} • {new Date(workflow.createdAt).toLocaleDateString()}</p>
                                </div>
                                <div className="text-right">
                                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${workflow.status === 'APPROVED' || workflow.status === 'RESOLVED' ? 'bg-emerald-500/10 text-emerald-400' : workflow.status === 'REJECTED' ? 'bg-rose-500/10 text-rose-400' : 'bg-amber-500/10 text-amber-400'}`}>
                                        {workflow.status}
                                    </span>
                                </div>
                            </Link>
                        ))}
                        {workflows?.length === 0 && (
                            <div className="h-full flex flex-col items-center justify-center text-slate-500">
                                <FileCheck className="w-16 h-16 mb-4 opacity-20" />
                                <p>No workflows found yet.</p>
                            </div>
                        )}
                    </div>
                </div>

                <div className="glass-card">
                    <h3 className="text-xl font-bold text-white mb-6">Quick Actions</h3>
                    <div className="space-y-4">
                        <button 
                            onClick={() => setIsInviteOpen(true)}
                            className="w-full flex items-center gap-4 p-4 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-primary-500/10 border border-white/10 hover:border-primary-500/30 transition-all text-left group"
                        >
                            <div className="w-10 h-10 rounded-xl bg-primary-500 flex items-center justify-center text-white">
                                <Users className="w-5 h-5" />
                            </div>
                            <div>
                                <span className="block font-bold text-white group-hover:text-primary-400 transition-colors">Invite Team</span>
                                <span className="text-xs text-slate-500">Add members to your org</span>
                            </div>
                        </button>

                        <div className="p-6 rounded-2xl bg-slate-900/50 border border-white/5 mt-8">
                            <h4 className="font-bold text-white mb-2 underline decoration-primary-500 underline-offset-4">Workflow Health</h4>
                            <p className="text-sm text-slate-400">Your organization has {stats.pending} pending requests requiring attention.</p>
                            <div className="w-full bg-slate-800 h-2 rounded-full mt-4 overflow-hidden">
                                <div
                                    className="bg-primary-500 h-full rounded-full shadow-[0_0_10px_rgba(14,165,233,0.5)]"
                                    style={{ width: `${workflows?.length ? (stats.approved / workflows.length) * 100 : 0}%` }}
                                ></div>
                            </div>
                            <p className="text-[10px] text-slate-500 mt-2 uppercase font-bold tracking-widest text-right">Success Rate</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Invite Modal */}
            {isInviteOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-slate-900 border border-white/10 rounded-3xl w-full max-w-md p-6 relative shadow-2xl">
                        <button 
                            onClick={() => setIsInviteOpen(false)}
                            className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
                        >
                            <X className="w-6 h-6" />
                        </button>
                        
                        <h2 className="text-2xl font-bold text-white mb-1">Invite Member</h2>
                        <p className="text-sm text-slate-400 mb-6">Add someone new to your organization.</p>
                        
                        <form onSubmit={handleInviteSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">Full Name</label>
                                <div className="relative">
                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                                    <input
                                        type="text" required
                                        value={inviteForm.name} onChange={(e) => setInviteForm({...inviteForm, name: e.target.value})}
                                        className="w-full bg-slate-950 border border-white/10 rounded-xl py-2.5 pl-11 pr-4 text-white outline-none focus:border-primary-500/50"
                                        placeholder="Jane Doe"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">Email</label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                                    <input
                                        type="email" required
                                        value={inviteForm.email} onChange={(e) => setInviteForm({...inviteForm, email: e.target.value})}
                                        className="w-full bg-slate-950 border border-white/10 rounded-xl py-2.5 pl-11 pr-4 text-white outline-none focus:border-primary-500/50"
                                        placeholder="jane@company.com"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">Role</label>
                                <div className="relative">
                                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                                    <select
                                        value={inviteForm.role} onChange={(e) => setInviteForm({...inviteForm, role: e.target.value})}
                                        className="w-full bg-slate-950 border border-white/10 rounded-xl py-2.5 pl-11 pr-4 text-white outline-none focus:border-primary-500/50 appearance-none"
                                    >
                                        <option value="EMPLOYEE">EMPLOYEE</option>
                                        <option value="MANAGER">MANAGER</option>
                                        <option value="ADMIN">ADMIN</option>
                                        <option value="HR">HR</option>
                                        <option value="FINANCE">FINANCE</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">Temporary Password</label>
                                <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                                    <input
                                        type="text" required
                                        value={inviteForm.password} onChange={(e) => setInviteForm({...inviteForm, password: e.target.value})}
                                        className="w-full bg-slate-950 border border-white/10 rounded-xl py-2.5 pl-11 pr-4 text-white outline-none focus:border-primary-500/50"
                                        placeholder="Welcome123!"
                                    />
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
