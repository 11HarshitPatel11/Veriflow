import { useState, useEffect } from 'react';
import api from '../services/api';
import useAuthStore from '../store/authStore';
import { toast } from 'react-hot-toast';
import { User, Settings as SettingsIcon, Save, Users, Bell } from 'lucide-react';

const Settings = () => {
    const { user, checkAuth } = useAuthStore();
    const [loading, setLoading] = useState(false);
    
    // Profile & Delegation State
    const [name, setName] = useState(user?.name || '');
    const [delegationActive, setDelegationActive] = useState(user?.delegationActive || false);
    const [delegatedTo, setDelegatedTo] = useState(user?.delegatedTo?._id || '');
    
    const [orgUsers, setOrgUsers] = useState([]);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const { data } = await api.get('/auth/users');
                setOrgUsers(data.filter(u => u._id !== user._id)); // Exclude self
            } catch (error) {
                console.error("Failed to load users", error);
            }
        };
        fetchUsers();
    }, [user._id]);

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await api.patch('/auth/me', {
                name,
                delegationActive,
                delegatedTo: delegatedTo || null
            });
            await checkAuth(); // refresh user store
            toast.success('Profile settings updated successfully');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update settings');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto space-y-8 animate-slide-up">
            <div>
                <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                    <SettingsIcon className="w-8 h-8 text-primary-400" /> Settings
                </h1>
                <p className="text-slate-400 mt-2">Manage your profile and delegation preferences.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Profile Settings */}
                <div className="md:col-span-2 glass-card space-y-6">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <User className="w-5 h-5 text-primary-400" /> User Profile
                    </h3>
                    <form onSubmit={handleSaveProfile} className="space-y-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-400 mb-2">Full Name</label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-400 mb-2">Email Address</label>
                            <input
                                type="email"
                                value={user?.email}
                                disabled
                                className="w-full bg-slate-900/50 border border-white/5 rounded-xl py-3 px-4 text-slate-500 cursor-not-allowed"
                            />
                        </div>

                        <div className="pt-6 border-t border-white/10">
                            <h3 className="text-xl font-bold text-white flex items-center gap-2 mb-6">
                                <Users className="w-5 h-5 text-primary-400" /> Leave Delegation
                            </h3>
                            <p className="text-sm text-slate-400 mb-4">
                                If you are going on leave, you can temporarily delegate your approval powers to another team member to prevent workflow bottlenecks.
                            </p>
                            
                            <div className="flex items-center gap-4 mb-6">
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        className="sr-only peer"
                                        checked={delegationActive}
                                        onChange={(e) => setDelegationActive(e.target.checked)}
                                    />
                                    <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
                                    <span className="ml-3 text-sm font-medium text-slate-300">Enable Delegation</span>
                                </label>
                            </div>

                            {delegationActive && (
                                <div className="space-y-2 animate-slide-up">
                                    <label className="block text-sm font-medium text-slate-400">Delegate To</label>
                                    <select
                                        value={delegatedTo}
                                        onChange={(e) => setDelegatedTo(e.target.value)}
                                        required={delegationActive}
                                        className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                                    >
                                        <option value="">Select a user</option>
                                        {orgUsers.map(u => (
                                            <option key={u._id} value={u._id}>{u.name} ({u.email})</option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end pt-4">
                            <button
                                type="submit"
                                disabled={loading}
                                className="bg-primary-500 hover:bg-primary-600 text-white px-6 py-2.5 rounded-xl font-semibold transition-all shadow-lg shadow-primary-500/20 flex items-center gap-2 disabled:opacity-50"
                            >
                                {loading ? null : <Save className="w-4 h-4" />}
                                {loading ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </div>

                {/* Integrations Info Card */}
                <div className="glass-card h-fit space-y-6">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
                        <Bell className="w-5 h-5 text-rose-400" /> Notifications
                    </h3>
                    
                    <div className="space-y-4">
                        <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                            <h4 className="font-semibold text-white mb-2">Email Approvals</h4>
                            <p className="text-sm text-slate-400">
                                You will receive actionable emails with Approve/Reject buttons when your input is required.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Settings;
