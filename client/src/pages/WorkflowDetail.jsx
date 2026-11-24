import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import useAuthStore from '../store/authStore';
import { toast } from 'react-hot-toast';
import {
    Clock,
    CheckCircle2,
    XCircle,
    History,
    MessageSquare,
    ArrowBigRight,
    User,
    ShieldCheck,
    Send,
    AlertTriangle
} from 'lucide-react';
import CommentsPanel from '../components/CommentsPanel';

const WorkflowDetail = () => {
    const { id } = useParams();
    const queryClient = useQueryClient();
    const { user, orgId } = useAuthStore();
    const [comment, setComment] = useState('');

    const { data: workflow, isLoading } = useQuery({
        queryKey: ['workflow', id],
        queryFn: async () => {
            const { data } = await api.get(`/workflows/${id}`);
            return data;
        }
    });

    const approveMutation = useMutation({
        mutationFn: async ({ level, action }) => {
            await api.post(`/workflows/${id}/approve`, { level, action, comment });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['workflow', id] });
            toast.success('Action submitted successfully');
            setComment('');
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || 'Action failed');
        }
    });

    const statusMutation = useMutation({
        mutationFn: async (status) => {
            await api.patch(`/workflows/${id}/status`, { status, comment });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['workflow', id] });
            toast.success('Status updated');
            setComment('');
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || 'Status update failed');
        }
    });

    if (isLoading) return <div className="animate-pulse space-y-8 max-w-5xl mx-auto">
        <div className="h-40 glass rounded-3xl"></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-2 h-96 glass rounded-2xl"></div>
            <div className="h-96 glass rounded-2xl"></div>
        </div>
    </div>;

    const activeOrgId = orgId || localStorage.getItem('orgId');
    const currentOrg = user?.organizations?.find(o => {
        const id = (o.orgId?._id || o.orgId)?.toString();
        return id && activeOrgId && id === activeOrgId.toString();
    });
    const userRole = currentOrg?.role;

    // Determine if user can approve
    const currentPendingStep = workflow?.approvalSteps?.find(s => s.status === 'PENDING');
    const canApprove = workflow?.status === 'SUBMITTED' &&
        currentPendingStep &&
        (userRole === currentPendingStep.role || userRole === 'ADMIN');

    // Check if previous steps are finished (sequential enforcement)
    const previousFinished = !currentPendingStep || workflow?.approvalSteps?.filter(s => s.level < currentPendingStep?.level)
        .every(s => s.status === 'APPROVED');

    const finalCanApprove = canApprove && previousFinished;

    const getStatusColor = (status) => {
        switch (status) {
            case 'APPROVED':
            case 'RESOLVED': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
            case 'REJECTED': return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
            case 'SUBMITTED':
            case 'OPEN': return 'text-primary-400 bg-primary-500/10 border-primary-500/20';
            case 'IN_PROGRESS': return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
            default: return 'text-slate-400 bg-white/5 border-white/10';
        }
    };

    return (
        <div className="max-w-5xl mx-auto space-y-8 animate-fade-in pb-12">
            {/* Header */}
            <div className="glass-card flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${workflow.type === 'APPROVAL' ? 'text-primary-400 border-primary-500/30' : 'text-rose-400 border-rose-500/30'
                            }`}>
                            {workflow.type}
                        </span>
                        <span className="text-slate-500 text-xs uppercase font-bold tracking-widest">ID: {workflow._id.slice(-8)}</span>
                    </div>
                    <h1 className="text-3xl font-bold text-white">{workflow.title}</h1>
                    <div className="flex items-center gap-4 mt-3">
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                            <User className="w-4 h-4" />
                            <span>Requested by <span className="text-slate-200">{workflow.createdBy.name}</span></span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                            <Clock className="w-4 h-4" />
                            <span>{new Date(workflow.createdAt).toLocaleString()}</span>
                        </div>
                    </div>
                </div>
                <div className={`px-5 py-2 rounded-xl border-2 font-bold flex items-center gap-2 ${getStatusColor(workflow.status)}`}>
                    {workflow.status === 'APPROVED' ? <CheckCircle2 className="w-5 h-5" /> : workflow.status === 'REJECTED' ? <XCircle className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                    {workflow.status}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Content */}
                <div className="lg:col-span-2 space-y-8">
                    <div className="glass-card">
                        <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                            <History className="w-5 h-5 text-primary-400" /> Details
                        </h3>
                        <p className="text-slate-300 whitespace-pre-wrap leading-relaxed">{workflow.description}</p>
                    </div>

                    {/* Activity / Timeline */}
                    <div className="glass-card">
                        <h3 className="text-xl font-bold text-white mb-8 flex items-center gap-2">
                            <MessageSquare className="w-5 h-5 text-primary-400" /> Timeline
                        </h3>
                        <div className="space-y-8 relative before:absolute before:left-6 before:top-2 before:bottom-2 before:w-0.5 before:bg-white/5">
                            {workflow.history.map((event, index) => (
                                <div key={index} className="relative pl-12">
                                    <div className={`absolute left-4 top-1 w-4 h-4 rounded-full border-2 bg-slate-900 z-10 ${event.action === 'APPROVED' ? 'border-emerald-500' : event.action === 'REJECTED' ? 'border-rose-500' : 'border-primary-500'
                                        }`}></div>
                                    <div className="flex justify-between items-start mb-2">
                                        <span className="font-bold text-white text-sm">{event.action}</span>
                                        <span className="text-[10px] text-slate-500 uppercase font-bold">{new Date(event.timestamp).toLocaleString()}</span>
                                    </div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className="w-5 h-5 rounded-full bg-slate-800 text-[10px] flex items-center justify-center text-white">{event.actorId?.name?.charAt(0)}</div>
                                        <span className="text-xs text-slate-400">{event.actorId?.name}</span>
                                    </div>
                                    {event.comment && (
                                        <div className="bg-white/5 p-3 rounded-lg text-sm text-slate-300 border border-white/5">
                                            {event.comment}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Comments Section */}
                    <CommentsPanel workflowId={workflow._id} />
                </div>

                {/* Sidebar / Actions */}
                <div className="space-y-8">
                    {/* Approval Steps */}
                    {workflow.type === 'APPROVAL' && (
                        <div className="glass-card">
                            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                                <ShieldCheck className="w-5 h-5 text-primary-400" /> Approval Steps
                            </h3>
                            <div className="space-y-4">
                                {workflow.approvalSteps.map((step) => (
                                    <div key={step.level} className={`p-4 rounded-2xl border transition-all ${step.status === 'APPROVED' ? 'bg-emerald-500/5 border-emerald-500/20' :
                                            step.status === 'REJECTED' ? 'bg-rose-500/5 border-rose-500/20' :
                                                'bg-white/5 border-white/10'
                                        }`}>
                                        <div className="flex justify-between items-center mb-2">
                                            <span className="text-xs font-bold text-slate-500">LEVEL {step.level}</span>
                                            <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded ${step.status === 'APPROVED' ? 'bg-emerald-500/20 text-emerald-400' :
                                                    step.status === 'REJECTED' ? 'bg-rose-500/20 text-rose-400' :
                                                        'bg-slate-800 text-slate-400'
                                                }`}>
                                                {step.status}
                                            </span>
                                        </div>
                                        <span className="block font-bold text-white mb-1">{step.role}</span>
                                        {step.approvedBy && (
                                            <p className="text-[10px] text-slate-500 flex items-center gap-1 mt-2">
                                                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                                By {step.approvedBy.name} at {new Date(step.approvedAt).toLocaleDateString()}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Action Box */}
                    <div className="glass-card bg-primary-900/10 border-primary-500/20">
                        <h3 className="text-lg font-bold text-white mb-4">Actions</h3>

                        {workflow.status === 'DRAFT' && workflow.createdBy?._id === user?._id && (
                            <button
                                onClick={() => statusMutation.mutate('SUBMITTED')}
                                disabled={statusMutation.isLoading}
                                className="w-full bg-primary-500 hover:bg-primary-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-primary-500/20 mb-4"
                            >
                                <Send className="w-5 h-5" /> Submit Workflow
                            </button>
                        )}

                        {finalCanApprove ? (
                            <div className="space-y-4">
                                <p className="text-sm text-slate-400 mb-2 font-medium">Add a comment and choose an action:</p>
                                <textarea
                                    value={comment}
                                    onChange={(e) => setComment(e.target.value)}
                                    placeholder="Approver comments..."
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl p-3 text-white text-sm outline-none focus:border-primary-500/50 min-h-[100px]"
                                />
                                <div className="flex gap-3">
                                    <button
                                        onClick={() => approveMutation.mutate({ level: currentPendingStep.level, action: 'REJECT' })}
                                        disabled={approveMutation.isLoading}
                                        className="flex-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                                    >
                                        <XCircle className="w-5 h-5" /> Reject
                                    </button>
                                    <button
                                        onClick={() => approveMutation.mutate({ level: currentPendingStep.level, action: 'APPROVE' })}
                                        disabled={approveMutation.isLoading}
                                        className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-3 rounded-xl font-bold transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
                                    >
                                        <CheckCircle2 className="w-5 h-5" /> Approve
                                    </button>
                                </div>
                            </div>
                        ) : (workflow.status === 'SUBMITTED' || workflow.status === 'OPEN' || workflow.status === 'IN_PROGRESS') ? (
                            <div className="bg-slate-900/50 p-4 rounded-xl border border-white/5 flex gap-3 italic text-xs text-slate-500">
                                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                                <span>
                                    {workflow.type === 'APPROVAL'
                                        ? `Waiting for level ${currentPendingStep?.level} (${currentPendingStep?.role}) to take action.`
                                        : 'Workflow is being processed.'
                                    }
                                </span>
                            </div>
                        ) : (
                            <p className="text-sm text-slate-500 text-center py-4 bg-slate-900/30 rounded-xl border border-dashed border-white/10 italic">
                                This workflow is in its final state.
                            </p>
                        )}

                        {workflow.type === 'INCIDENT' && workflow.status === 'OPEN' && (userRole === 'ADMIN' || userRole === 'MANAGER') && (
                            <button
                                onClick={() => statusMutation.mutate('IN_PROGRESS')}
                                className="w-full bg-primary-500/20 text-primary-400 py-3 rounded-xl font-bold mb-3 border border-primary-500/30 mt-4"
                            >
                                Mark In Progress
                            </button>
                        )}

                        {workflow.type === 'INCIDENT' && workflow.status === 'IN_PROGRESS' && (userRole === 'ADMIN' || userRole === 'MANAGER') && (
                            <button
                                onClick={() => statusMutation.mutate('RESOLVED')}
                                className="w-full bg-emerald-500 text-white py-3 rounded-xl font-bold shadow-lg shadow-emerald-500/20 mt-4"
                            >
                                Resolve Incident
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default WorkflowDetail;
