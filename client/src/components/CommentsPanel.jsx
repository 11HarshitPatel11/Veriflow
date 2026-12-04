import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Send, Edit2, Trash2, Clock, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import useAuthStore from '../store/authStore';
import useActiveOrg from '../hooks/useActiveOrg';
import {
    Avatar,
    Button,
    Card,
    EmptyState,
    ErrorState,
    Modal,
    PanelHeader,
    Skeleton,
} from './ui';

const CommentsPanel = ({ workflowId, taskId }) => {
    const { user } = useAuthStore();
    const { role: userRole } = useActiveOrg();
    const queryClient = useQueryClient();
    const [newMessage, setNewMessage] = useState('');
    const [editingCommentId, setEditingCommentId] = useState(null);
    const [editMessage, setEditMessage] = useState('');
    const [commentToDelete, setCommentToDelete] = useState(null);
    const [nowMs, setNowMs] = useState(() => Date.now());
    const commentsEndRef = useRef(null);

    const isTask = Boolean(taskId);
    const entityId = taskId || workflowId;
    const baseEndpoint = isTask ? `/tasks/${entityId}/comments` : `/workflows/${entityId}/comments`;
    const queryKey = isTask ? ['task-comments', entityId] : ['comments', entityId];

    const {
        data: comments = [],
        isLoading,
        isError,
        refetch,
    } = useQuery({
        queryKey,
        queryFn: async () => {
            const { data } = await api.get(baseEndpoint);
            return data;
        },
        enabled: Boolean(entityId),
    });

    const createMutation = useMutation({
        mutationFn: async (message) => {
            await api.post(baseEndpoint, { message });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey });
            setNewMessage('');
            toast.success('Comment added');
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || 'Failed to add comment');
        },
    });

    const editMutation = useMutation({
        mutationFn: async ({ commentId, message, isDecision }) => {
            await api.put(`${baseEndpoint}/${commentId}`, {
                ...(message !== undefined ? { message } : {}),
                ...(isDecision !== undefined ? { isDecision } : {}),
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey });
            setEditingCommentId(null);
            setEditMessage('');
            toast.success('Comment updated');
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || 'Failed to update comment');
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async (commentId) => {
            await api.delete(`${baseEndpoint}/${commentId}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey });
            setCommentToDelete(null);
            toast.success('Comment deleted');
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || 'Failed to delete comment');
        },
    });

    useEffect(() => {
        commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [comments]);

    useEffect(() => {
        const timer = setInterval(() => setNowMs(Date.now()), 30000);
        return () => clearInterval(timer);
    }, []);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!newMessage.trim()) return;
        createMutation.mutate(newMessage.trim());
    };

    const handleEditSubmit = (commentId) => {
        if (!editMessage.trim()) return;
        editMutation.mutate({ commentId, message: editMessage.trim() });
    };

    const canEdit = (comment) => {
        if (comment.isDeleted) return false;
        if (comment.authorId?._id !== user?._id) return false;
        const tenMins = 10 * 60 * 1000;
        return nowMs - new Date(comment.createdAt).getTime() < tenMins;
    };

    const canDelete = (comment) => {
        if (comment.isDeleted) return false;
        return Boolean(comment.authorId?._id === user?._id || userRole === 'ADMIN');
    };

    if (isLoading) {
        return (
            <Card className="space-y-4">
                <PanelHeader title="Comments & collaboration" />
                <Skeleton variant="row" />
                <Skeleton variant="row" />
                <Skeleton variant="row" />
            </Card>
        );
    }

    if (isError) {
        return (
            <ErrorState
                title="Could not load comments"
                message="Unable to fetch discussion thread for this workflow."
                onRetry={refetch}
            />
        );
    }

    return (
        <>
            <Card className="flex flex-col h-[560px]">
                <PanelHeader
                    title="Comments & collaboration"
                    meta={`${comments.length} ${comments.length === 1 ? 'message' : 'messages'}`}
                />

                <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
                    {comments.length === 0 ? (
                        <div className="h-full flex items-center justify-center">
                            <EmptyState
                                variant="messages"
                                title="No comments yet"
                                description="Start the discussion with reviewers or teammates."
                                className="border-none bg-transparent"
                            />
                        </div>
                    ) : (
                        comments.map((comment) => {
                            const isSystem = comment.message.startsWith('System:');
                            const isMine = comment.authorId?._id === user?._id;
                            return (
                                <div
                                    key={comment._id}
                                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                                >
                                    <div className="flex items-center gap-2 mb-1 px-1">
                                        {!isMine && !isSystem && (
                                            <Avatar
                                                userId={comment.authorId?._id}
                                                name={comment.authorId?.name || 'User'}
                                                size="xs"
                                            />
                                        )}
                                        <span className="text-xs font-semibold text-ink">
                                            {isSystem ? 'System' : comment.authorId?.name || 'Unknown'}
                                        </span>
                                        <span className="text-[11px] text-muted flex items-center gap-1">
                                            <Clock className="w-3 h-3" aria-hidden="true" />
                                            {new Date(comment.createdAt).toLocaleTimeString([], {
                                                hour: '2-digit',
                                                minute: '2-digit',
                                            })}
                                        </span>
                                    </div>

                                    <div
                                        className={`relative max-w-[85%] rounded-card px-3.5 py-2.5 text-sm ${
                                            isSystem
                                                ? 'bg-pill-neutral-bg text-muted border border-line italic'
                                                : comment.isDeleted
                                                ? 'bg-hover/50 text-muted border border-dashed border-line italic'
                                                : isMine
                                                ? 'bg-brand text-white'
                                                : 'bg-hover text-ink border border-line'
                                        }`}
                                    >
                                        {editingCommentId === comment._id ? (
                                            <div className="flex flex-col gap-2 min-w-[220px]">
                                                <textarea
                                                    className="w-full bg-card text-ink border border-line rounded-row p-2 text-sm outline-none focus:border-brand resize-none"
                                                    value={editMessage}
                                                    onChange={(e) => setEditMessage(e.target.value)}
                                                />
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="secondary"
                                                        onClick={() => setEditingCommentId(null)}
                                                    >
                                                        Cancel
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="primary"
                                                        onClick={() => handleEditSubmit(comment._id)}
                                                    >
                                                        Save
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="whitespace-pre-wrap leading-relaxed break-words">
                                                {comment.message}
                                                {comment.isEdited && !comment.isDeleted && (
                                                    <span className="text-[11px] opacity-75 ml-2 italic">
                                                        (edited)
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        {!isSystem &&
                                            !comment.isDeleted &&
                                            !editingCommentId &&
                                            (canEdit(comment) || canDelete(comment) || isTask) && (
                                                <div
                                                    className={`flex gap-1.5 mt-2 ${
                                                        isMine ? 'justify-end' : 'justify-start'
                                                    }`}
                                                >
                                                    {isTask && (canEdit(comment) || userRole === 'ADMIN' || userRole === 'MANAGER') && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                editMutation.mutate({
                                                                    commentId: comment._id,
                                                                    isDecision: !comment.isDecision,
                                                                })
                                                            }
                                                            title={comment.isDecision ? 'Unpin decision' : 'Pin as decision'}
                                                            aria-label={comment.isDecision ? 'Unpin decision' : 'Pin as decision'}
                                                            className={`text-[11px] flex items-center gap-0.5 px-1.5 py-0.5 rounded hover:bg-black/15 ${
                                                                comment.isDecision ? 'font-bold underline' : ''
                                                            }`}
                                                        >
                                                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                                            {comment.isDecision ? 'Decision' : 'Pin'}
                                                        </button>
                                                    )}
                                                    {canEdit(comment) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditingCommentId(comment._id);
                                                                setEditMessage(comment.message);
                                                            }}
                                                            className="text-[11px] font-medium px-2 py-0.5 rounded bg-card/85 text-ink hover:bg-card border border-line flex items-center gap-1"
                                                        >
                                                            <Edit2 className="w-3 h-3" aria-hidden="true" /> Edit
                                                        </button>
                                                    )}
                                                    {canDelete(comment) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setCommentToDelete(comment)}
                                                            className="text-[11px] font-medium px-2 py-0.5 rounded bg-pill-coral-bg text-pill-coral-text border border-coral/25 flex items-center gap-1"
                                                        >
                                                            <Trash2 className="w-3 h-3" aria-hidden="true" /> Delete
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                    <div ref={commentsEndRef} />
                </div>

                <form onSubmit={handleSubmit} className="mt-3 pt-3 border-t border-line shrink-0 relative">
                    <label htmlFor="workflow-comment-input" className="sr-only">
                        Add a comment
                    </label>
                    <textarea
                        id="workflow-comment-input"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        placeholder="Write a comment... (Enter to send, Shift+Enter for new line)"
                        className="w-full bg-card border border-line rounded-row p-3 pr-12 text-ink placeholder:text-muted text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 min-h-[76px] resize-none transition-all"
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSubmit(e);
                            }
                        }}
                    />
                    <button
                        type="submit"
                        disabled={!newMessage.trim() || createMutation.isPending}
                        aria-label="Send comment"
                        className="absolute right-3 bottom-3 p-2 bg-brand hover:bg-brand-dark disabled:bg-hover disabled:text-muted text-white rounded-row transition-colors"
                    >
                        <Send className="w-4 h-4" aria-hidden="true" />
                    </button>
                </form>
            </Card>

            <Modal
                isOpen={Boolean(commentToDelete)}
                onClose={() => setCommentToDelete(null)}
                title="Delete comment?"
                description="This will replace the comment content with a deleted marker. This action cannot be undone."
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setCommentToDelete(null)}>
                            Cancel
                        </Button>
                        <Button
                            variant="danger"
                            loading={deleteMutation.isPending}
                            onClick={() => commentToDelete && deleteMutation.mutate(commentToDelete._id)}
                        >
                            Delete comment
                        </Button>
                    </>
                }
            >
                <p className="text-sm text-muted">
                    Are you sure you want to permanently remove this comment?
                </p>
            </Modal>
        </>
    );
};

export default CommentsPanel;
