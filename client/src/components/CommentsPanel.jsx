import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Send, Edit2, Trash2, MessageCircle, AlertCircle, Clock } from 'lucide-react';
import api from '../services/api';
import useAuthStore from '../store/authStore';

const CommentsPanel = ({ workflowId }) => {
    const { user, orgId } = useAuthStore();
    const queryClient = useQueryClient();
    const [newMessage, setNewMessage] = useState('');
    const [editingCommentId, setEditingCommentId] = useState(null);
    const [editMessage, setEditMessage] = useState('');
    const commentsEndRef = useRef(null);

    const activeOrgId = orgId || localStorage.getItem('orgId');
    const currentOrg = user?.organizations?.find(o => {
        const id = (o.orgId?._id || o.orgId)?.toString();
        return id && activeOrgId && id === activeOrgId.toString();
    });
    const userRole = currentOrg?.role;

    const { data: comments = [], isLoading } = useQuery({
        queryKey: ['comments', workflowId],
        queryFn: async () => {
            const { data } = await api.get(`/workflows/${workflowId}/comments`);
            return data;
        }
    });

    const createMutation = useMutation({
        mutationFn: async (message) => {
            await api.post(`/workflows/${workflowId}/comments`, { message });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['comments', workflowId] });
            setNewMessage('');
            toast.success('Comment added');
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || 'Failed to add comment');
        }
    });

    const editMutation = useMutation({
        mutationFn: async ({ commentId, message }) => {
            await api.put(`/workflows/${workflowId}/comments/${commentId}`, { message });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['comments', workflowId] });
            setEditingCommentId(null);
            setEditMessage('');
            toast.success('Comment updated');
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || 'Failed to update comment');
        }
    });

    const deleteMutation = useMutation({
        mutationFn: async (commentId) => {
            await api.delete(`/workflows/${workflowId}/comments/${commentId}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['comments', workflowId] });
            toast.success('Comment deleted');
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || 'Failed to delete comment');
        }
    });

    // Auto-scroll to bottom
    useEffect(() => {
        commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [comments]);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!newMessage.trim()) return;
        createMutation.mutate(newMessage);
    };

    const handleEditSubmit = (commentId) => {
        if (!editMessage.trim()) return;
        editMutation.mutate({ commentId, message: editMessage });
    };

    const handleDelete = (commentId) => {
        if (window.confirm('Are you sure you want to delete this comment?')) {
            deleteMutation.mutate(commentId);
        }
    };

    const canEdit = (comment) => {
        if (comment.isDeleted) return false;
        if (comment.authorId?._id !== user?._id) return false;
        // Check 10 min window
        const tenMins = 10 * 60 * 1000;
        return (new Date() - new Date(comment.createdAt)) < tenMins;
    };

    const canDelete = (comment) => {
        if (comment.isDeleted) return false;
        return Boolean(comment.authorId?._id === user?._id || userRole === 'ADMIN');
    };

    if (isLoading) {
        return <div className="glass-card animate-pulse h-64 flex items-center justify-center">Loading comments...</div>;
    }

    return (
        <div className="glass-card flex flex-col h-[600px]">
            <h3 className="text-lg font-bold text-white flex items-center gap-2 pb-4 border-b border-white/10 shrink-0">
                <MessageCircle className="w-5 h-5 text-primary-400" />
                Comments & Collaboration
            </h3>

            {/* Comments List */}
            <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-2">
                {comments.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-3">
                        <AlertCircle className="w-8 h-8 opacity-50" />
                        <p>No comments yet. Start the conversation!</p>
                    </div>
                ) : (
                    comments.map(comment => {
                        const isSystem = comment.message.startsWith('System:');
                        return (
                            <div key={comment._id} className={`flex flex-col ${comment.authorId?._id === user?._id ? 'items-end' : 'items-start'}`}>
                                <div className="flex items-center gap-2 mb-1 px-1">
                                    <span className="text-xs font-bold text-slate-300">
                                        {isSystem ? 'System' : comment.authorId?.name}
                                    </span>
                                    <span className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
                                        <Clock className="w-3 h-3" />
                                        {new Date(comment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </div>
                                
                                <div className={`relative max-w-[85%] rounded-2xl p-3 text-sm ${
                                    isSystem 
                                        ? 'bg-amber-500/10 text-amber-200 border border-amber-500/20 italic'
                                    : comment.isDeleted
                                        ? 'bg-slate-900/50 text-slate-500 border border-dashed border-white/10 italic'
                                    : comment.authorId?._id === user?._id
                                        ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/20'
                                        : 'bg-white/10 text-slate-200 border border-white/5'
                                }`}>
                                    {editingCommentId === comment._id ? (
                                        <div className="flex flex-col gap-2 min-w-[200px]">
                                            <textarea
                                                className="w-full bg-black/20 rounded p-2 text-white text-sm outline-none resize-none"
                                                value={editMessage}
                                                onChange={(e) => setEditMessage(e.target.value)}
                                            />
                                            <div className="flex justify-end gap-2">
                                                <button onClick={() => setEditingCommentId(null)} className="text-xs text-slate-300 hover:text-white">Cancel</button>
                                                <button onClick={() => handleEditSubmit(comment._id)} className="text-xs font-bold text-white bg-primary-500 px-2 py-1 rounded">Save</button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="whitespace-pre-wrap leading-relaxed break-words">
                                            {comment.message}
                                            {comment.isEdited && !comment.isDeleted && (
                                                <span className="text-[10px] text-white/50 ml-2 italic">(edited)</span>
                                            )}
                                        </div>
                                    )}

                                    {/* Action Buttons */}
                                    {!isSystem && !comment.isDeleted && !editingCommentId && (canEdit(comment) || canDelete(comment)) && (
                                        <div className={`absolute -bottom-6 flex gap-2 opacity-0 hover:opacity-100 transition-opacity ${
                                            comment.authorId?._id === user?._id ? 'right-0' : 'left-0'
                                        }`}>
                                            {canEdit(comment) && (
                                                <button onClick={() => {
                                                    setEditingCommentId(comment._id);
                                                    setEditMessage(comment.message);
                                                }} className="text-xs text-primary-400 hover:text-primary-300 flex items-center gap-1 bg-slate-900/80 px-2 py-1 rounded-md">
                                                    <Edit2 className="w-3 h-3" /> Edit
                                                </button>
                                            )}
                                            {canDelete(comment) && (
                                                <button onClick={() => handleDelete(comment._id)} className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 bg-slate-900/80 px-2 py-1 rounded-md">
                                                    <Trash2 className="w-3 h-3" /> Delete
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                                <div className="h-6"></div> {/* Spacing for hover actions */}
                            </div>
                        );
                    })
                )}
                <div ref={commentsEndRef} />
            </div>

            {/* Input Form */}
            <form onSubmit={handleSubmit} className="mt-4 pt-4 border-t border-white/10 shrink-0 relative">
                <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Type your comment... (@mentions coming soon)"
                    className="w-full bg-slate-900 border border-white/10 rounded-xl p-3 pr-12 text-white text-sm outline-none focus:border-primary-500/50 min-h-[80px] resize-none"
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSubmit(e);
                        }
                    }}
                />
                <button
                    type="submit"
                    disabled={!newMessage.trim() || createMutation.isLoading}
                    className="absolute right-3 bottom-4 p-2 bg-primary-500 hover:bg-primary-600 disabled:bg-slate-700 disabled:text-slate-400 text-white rounded-lg transition-colors"
                >
                    <Send className="w-4 h-4" />
                </button>
            </form>
        </div>
    );
};

export default CommentsPanel;
