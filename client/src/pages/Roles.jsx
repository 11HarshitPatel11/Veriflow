import { useState, useEffect } from 'react';
import api from '../services/api';
import useAuthStore from '../store/authStore';
import { toast } from 'react-hot-toast';
import { Shield, Plus, Trash2, ShieldCheck, Tag } from 'lucide-react';

const Roles = () => {
    const { user, orgId } = useAuthStore();
    const activeOrgId = orgId || localStorage.getItem('orgId');
    const currentOrg = user?.organizations?.find(o => {
        const id = (o.orgId?._id || o.orgId)?.toString();
        return id && activeOrgId && id === activeOrgId.toString();
    });
    const isAdmin = currentOrg?.role === 'ADMIN' || user?.role === 'ADMIN';

    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(false);
    
    // New Role Form State
    const [showForm, setShowForm] = useState(false);
    const [newRoleName, setNewRoleName] = useState('');
    const [newRoleDescription, setNewRoleDescription] = useState('');

    useEffect(() => {
        if (isAdmin) fetchRoles();
    }, [isAdmin]);

    const fetchRoles = async () => {
        try {
            const { data } = await api.get('/roles');
            setRoles(data);
        } catch {
            toast.error('Failed to load roles');
        }
    };

    const handleCreateRole = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await api.post('/roles', {
                name: newRoleName.toUpperCase(),
                description: newRoleDescription,
                permissions: [] // default empty for now
            });
            toast.success('Role created successfully');
            setShowForm(false);
            setNewRoleName('');
            setNewRoleDescription('');
            fetchRoles();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to create role');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this role?')) return;
        try {
            await api.delete(`/roles/${id}`);
            toast.success('Role deleted');
            fetchRoles();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete role');
        }
    };

    if (!isAdmin) {
        return (
            <div className="flex flex-col items-center justify-center p-20 text-center animate-slide-up">
                <ShieldCheck className="w-16 h-16 text-slate-700 mb-4" />
                <h2 className="text-2xl font-bold text-white mb-2">Access Resticted</h2>
                <p className="text-slate-400">Only organization administrators can manage roles.</p>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto space-y-8 animate-slide-up">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                        <Shield className="w-8 h-8 text-primary-400" /> Roles Matrix
                    </h1>
                    <p className="text-slate-400 mt-2">Manage dynamic roles and access controls for your organization.</p>
                </div>
                {!showForm && (
                    <button
                        onClick={() => setShowForm(true)}
                        className="bg-primary-500 hover:bg-primary-600 text-white px-5 py-2.5 rounded-xl font-semibold transition-all shadow-lg shadow-primary-500/20 flex items-center gap-2"
                    >
                        <Plus className="w-5 h-5" /> Create Role
                    </button>
                )}
            </div>

            {showForm && (
                <div className="glass-card mb-8">
                    <h3 className="text-xl font-bold text-white mb-6">New Custom Role</h3>
                    <form onSubmit={handleCreateRole} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-2">Role Name</label>
                                <input
                                    type="text"
                                    required
                                    value={newRoleName}
                                    placeholder="e.g., MARKETING_LEAD"
                                    onChange={(e) => setNewRoleName(e.target.value)}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 text-white outline-none focus:border-primary-500/50 transition-colors uppercase"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-2">Description</label>
                                <input
                                    type="text"
                                    required
                                    value={newRoleDescription}
                                    placeholder="Brief description of this role"
                                    onChange={(e) => setNewRoleDescription(e.target.value)}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                                />
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="px-5 py-2 rounded-xl text-slate-400 hover:bg-white/5 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="bg-primary-500 hover:bg-primary-600 text-white px-6 py-2 rounded-xl font-semibold transition-all disabled:opacity-50"
                            >
                                {loading ? 'Saving...' : 'Save Role'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Always show default roles for demo purposes if backend list doesn't include them natively yet or list them from backend */}
                {roles.length === 0 && !loading && (
                    <div className="col-span-full py-12 text-center border border-dashed border-white/10 rounded-2xl">
                        <p className="text-slate-400">No custom roles created yet.</p>
                    </div>
                )}
                
                {roles.map((role) => (
                    <div key={role._id} className="glass border border-white/10 p-6 rounded-2xl flex flex-col group hover:border-primary-500/30 transition-all">
                        <div className="flex items-start justify-between mb-4">
                            <div className="w-12 h-12 rounded-xl bg-primary-500/10 flex items-center justify-center border border-primary-500/20">
                                <Tag className="w-6 h-6 text-primary-400" />
                            </div>
                        </div>
                        
                        <h3 className="text-xl font-bold text-white mb-2">{role.name}</h3>
                        <p className="text-slate-400 text-sm mb-6 flex-1">{role.description || 'No description provided.'}</p>
                        
                        <div className="flex items-center justify-between pt-4 border-t border-white/10 mt-auto">
                            <span className="text-xs font-medium text-slate-500 bg-slate-900 px-3 py-1 rounded-full">
                                {role.isSystem ? 'System Role' : 'Custom Role'}
                            </span>
                            {!role.isSystem && (
                                <button 
                                    onClick={() => handleDelete(role._id)}
                                    className="p-2 text-slate-500 hover:text-rose-400 transition-colors opacity-0 group-hover:opacity-100"
                                    title="Delete Role"
                                >
                                    <Trash2 className="w-5 h-5" />
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Roles;
