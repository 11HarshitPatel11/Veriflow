import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import useAuthStore from '../store/authStore';
import { toast } from 'react-hot-toast';
import { Users, Mail, RefreshCw, XCircle, CheckCircle, Clock } from 'lucide-react';

const Members = () => {
    const { user, orgId: activeOrgId } = useAuthStore();
    const [invites, setInvites] = useState([]);
    const [loading, setLoading] = useState(true);
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviteRole, setInviteRole] = useState('EMPLOYEE');
    const [inviting, setInviting] = useState(false);

    const orgId = activeOrgId || localStorage.getItem('orgId') || (user?.organizations?.[0]?.orgId?._id || user?.organizations?.[0]?.orgId)?.toString();

    const fetchInvites = useCallback(async () => {
        try {
            if (!orgId) return;
            const { data } = await api.get(`/orgs/${orgId}/invites`);
            setInvites(data.data);
        } catch {
            toast.error('Failed to load invites');
        } finally {
            setLoading(false);
        }
    }, [orgId]);

    useEffect(() => {
        fetchInvites();
    }, [fetchInvites]);

    const handleInvite = async (e) => {
        e.preventDefault();
        setInviting(true);
        try {
            await api.post(`/orgs/${orgId}/invite`, {
                email: inviteEmail,
                role: inviteRole
            });
            toast.success('Invitation sent successfully');
            setInviteEmail('');
            fetchInvites();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to send invite');
        } finally {
            setInviting(false);
        }
    };

    const handleResend = async (id) => {
        try {
            await api.post(`/invites/${id}/resend`);
            toast.success('Invitation resent successfully');
            fetchInvites();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to resend invite');
        }
    };

    const handleRevoke = async (id) => {
        try {
            await api.patch(`/invites/${id}/revoke`);
            toast.success('Invitation revoked');
            fetchInvites();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to revoke invite');
        }
    };

    const getStatusColor = (status) => {
        switch(status) {
            case 'accepted': return 'text-green-400 bg-green-400/10 border-green-400/20';
            case 'pending': return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20';
            case 'expired': return 'text-red-400 bg-red-400/10 border-red-400/20';
            case 'revoked': return 'text-gray-400 bg-gray-400/10 border-gray-400/20';
            default: return 'text-slate-400 bg-slate-400/10 border-slate-400/20';
        }
    };

    return (
        <div className="max-w-6xl mx-auto space-y-8 animate-slide-up">
            <div>
                <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                    <Users className="w-8 h-8 text-primary-400" /> Members & Invitations
                </h1>
                <p className="text-slate-400 mt-2">Manage team members and pending invitations securely.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Invite Form */}
                <div className="glass-card space-y-6 h-fit">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <Mail className="w-5 h-5 text-primary-400" /> Invite Member
                    </h3>
                    <form onSubmit={handleInvite} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-400 mb-2">Email Address</label>
                            <input
                                type="email"
                                required
                                value={inviteEmail}
                                onChange={(e) => setInviteEmail(e.target.value)}
                                placeholder="colleague@company.com"
                                className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-400 mb-2">Role</label>
                            <select
                                value={inviteRole}
                                onChange={(e) => setInviteRole(e.target.value)}
                                className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                            >
                                <option value="EMPLOYEE">Employee</option>
                                <option value="MANAGER">Manager</option>
                                <option value="HR">HR</option>
                                <option value="ADMIN">Admin</option>
                            </select>
                        </div>
                        <button
                            type="submit"
                            disabled={inviting || !inviteEmail}
                            className="w-full bg-primary-500 hover:bg-primary-600 text-white py-3 rounded-xl font-bold transition-all disabled:opacity-50 mt-2"
                        >
                            {inviting ? 'Sending...' : 'Send Invitation'}
                        </button>
                    </form>
                </div>

                {/* Invites List */}
                <div className="lg:col-span-2 glass-card space-y-6">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
                        <Clock className="w-5 h-5 text-primary-400" /> Invitation History
                    </h3>
                    
                    {loading ? (
                        <div className="flex justify-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary-500"></div>
                        </div>
                    ) : invites.length === 0 ? (
                        <div className="text-center py-12 text-slate-400">
                            <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                            <p>No invitations found.</p>
                        </div>
                    ) : (
                        <div className="space-y-4 max-h-[600px] overflow-y-auto custom-scrollbar pr-2">
                            {invites.map(invite => (
                                <div key={invite._id} className="p-4 bg-slate-900/50 border border-white/5 rounded-xl flex items-center justify-between group">
                                    <div>
                                        <h4 className="text-white font-medium">{invite.email}</h4>
                                        <div className="flex items-center gap-3 mt-1 text-sm">
                                            <span className="text-slate-400">Role: <span className="text-white">{invite.role}</span></span>
                                            <span className="text-slate-600">•</span>
                                            <span className="text-slate-400">Invited: {new Date(invite.createdAt).toLocaleDateString()}</span>
                                        </div>
                                    </div>
                                    
                                    <div className="flex items-center gap-4">
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(invite.status)} uppercase tracking-wider`}>
                                            {invite.status}
                                        </span>
                                        
                                        {invite.status === 'pending' && (
                                            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button
                                                    onClick={() => handleResend(invite._id)}
                                                    className="p-2 text-primary-400 hover:bg-primary-400/10 rounded-lg transition-colors"
                                                    title="Resend Invite"
                                                >
                                                    <RefreshCw className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleRevoke(invite._id)}
                                                    className="p-2 text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                                                    title="Revoke Invite"
                                                >
                                                    <XCircle className="w-4 h-4" />
                                                </button>
                                            </div>
                                        )}
                                        {invite.status === 'accepted' && (
                                            <CheckCircle className="w-5 h-5 text-green-400" />
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Members;
