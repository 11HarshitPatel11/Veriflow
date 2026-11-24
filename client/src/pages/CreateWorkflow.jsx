import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import {
    Plus,
    Trash2,
    ChevronRight,
    FileCheck,
    AlertCircle,
    Save,
    PlusCircle
} from 'lucide-react';

const CreateWorkflow = () => {
    const navigate = useNavigate();
    const [type, setType] = useState('APPROVAL');
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        metadata: {},
        approvalSteps: [
            { level: 1, role: 'MANAGER', status: 'PENDING' }
        ]
    });
    const [loading, setLoading] = useState(false);

    const addStep = () => {
        setFormData({
            ...formData,
            approvalSteps: [
                ...formData.approvalSteps,
                { level: formData.approvalSteps.length + 1, role: 'MANAGER', status: 'PENDING' }
            ]
        });
    };

    const removeStep = (index) => {
        const newSteps = formData.approvalSteps.filter((_, i) => i !== index)
            .map((step, i) => ({ ...step, level: i + 1 }));
        setFormData({ ...formData, approvalSteps: newSteps });
    };

    const updateStep = (index, role) => {
        const newSteps = [...formData.approvalSteps];
        newSteps[index].role = role;
        setFormData({ ...formData, approvalSteps: newSteps });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const payload = {
                title: formData.title,
                description: formData.description,
                type,
                metadata: formData.metadata,
                ...(type === 'APPROVAL' && formData.approvalSteps?.length > 0 ? {
                    approvalSteps: formData.approvalSteps.map(step => ({
                        level: Number(step.level),
                        role: step.role
                    }))
                } : {})
            };
            await api.post('/workflows', payload);
            toast.success('Workflow created successfully');
            navigate('/workflows');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to create workflow');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto animate-slide-up">
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-white">New Workflow</h1>
                <p className="text-slate-400 mt-2">Define your process and approval hierarchy.</p>
            </div>

            <div className="flex gap-4 mb-8">
                <button
                    onClick={() => setType('APPROVAL')}
                    className={`flex-1 p-6 rounded-2xl border transition-all flex flex-col items-center gap-3 ${type === 'APPROVAL'
                            ? 'bg-primary-500/10 border-primary-500 text-primary-400'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                        }`}
                >
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${type === 'APPROVAL' ? 'bg-primary-500 text-white' : 'bg-slate-800'}`}>
                        <FileCheck className="w-6 h-6" />
                    </div>
                    <div className="text-center">
                        <span className="block font-bold">Approval Flow</span>
                        <span className="text-xs opacity-60">Multi-level decision making</span>
                    </div>
                </button>

                <button
                    onClick={() => setType('INCIDENT')}
                    className={`flex-1 p-6 rounded-2xl border transition-all flex flex-col items-center gap-3 ${type === 'INCIDENT'
                            ? 'bg-rose-500/10 border-rose-500 text-rose-400'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                        }`}
                >
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${type === 'INCIDENT' ? 'bg-rose-500 text-white' : 'bg-slate-800'}`}>
                        <AlertCircle className="w-6 h-6" />
                    </div>
                    <div className="text-center">
                        <span className="block font-bold">Incident Ticket</span>
                        <span className="text-xs opacity-60">Track and resolve issues</span>
                    </div>
                </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8 pb-12">
                <div className="glass-card">
                    <h3 className="text-xl font-bold text-white mb-6">General Information</h3>
                    <div className="space-y-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-400 mb-2">Title</label>
                            <input
                                type="text"
                                required
                                value={formData.title}
                                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                                placeholder="e.g., Leave Request - John Doe"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-400 mb-2">Description</label>
                            <textarea
                                required
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                rows={4}
                                className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                                placeholder="Provide detailed context for this workflow..."
                            />
                        </div>
                    </div>
                </div>

                {type === 'APPROVAL' && (
                    <div className="glass-card">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold text-white">Approval Hierarchy</h3>
                            <button
                                type="button"
                                onClick={addStep}
                                className="text-primary-400 hover:text-primary-300 flex items-center gap-2 text-sm font-bold bg-primary-500/10 px-3 py-1.5 rounded-lg border border-primary-500/20"
                            >
                                <Plus className="w-4 h-4" /> Add Level
                            </button>
                        </div>

                        <div className="space-y-4">
                            {formData.approvalSteps.map((step, index) => (
                                <div key={index} className="flex items-center gap-4 bg-white/5 p-4 rounded-xl border border-white/5 group">
                                    <div className="w-8 h-8 shrink-0 rounded-full bg-slate-800 flex items-center justify-center text-sm font-bold text-slate-400">
                                        {step.level}
                                    </div>
                                    <div className="flex-1 w-full">
                                        <div>
                                            <select
                                                value={step.role}
                                                onChange={(e) => updateStep(index, e.target.value)}
                                                className="w-full bg-slate-900 border border-white/10 rounded-lg py-2 px-3 text-white outline-none focus:border-primary-500/50 text-sm"
                                            >
                                                <option value="MANAGER">Manager</option>
                                                <option value="HR">HR</option>
                                                <option value="FINANCE">Finance</option>
                                                <option value="ADMIN">Admin</option>
                                            </select>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => removeStep(index)}
                                        disabled={formData.approvalSteps.length === 1}
                                        className="p-2 text-slate-500 hover:text-rose-400 transition-colors disabled:opacity-30"
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        <p className="text-xs text-slate-500 mt-6 flex items-center gap-2">
                            <ChevronRight className="w-3 h-3 text-primary-400" />
                            Approval flows sequentially from level 1 to {formData.approvalSteps.length}.
                        </p>
                    </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row justify-end gap-4 mt-8">
                    <button
                        type="button"
                        onClick={() => navigate('/workflows')}
                        className="w-full sm:w-auto px-6 py-3 rounded-xl font-semibold text-slate-400 hover:text-white transition-colors text-center"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full sm:w-auto bg-primary-500 hover:bg-primary-600 text-white px-8 py-3 rounded-xl font-semibold transition-all shadow-lg shadow-primary-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        {loading ? (
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        ) : (
                            <>
                                <Save className="w-5 h-5" />
                                Create Workflow
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default CreateWorkflow;
