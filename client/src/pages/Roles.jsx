import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../services/api';
import useActiveOrg from '../hooks/useActiveOrg';
import { toast } from 'react-hot-toast';
import { Plus, Trash2, Tag, AlertCircle } from 'lucide-react';
import {
    Button,
    Card,
    EmptyState,
    ErrorState,
    Input,
    Modal,
    PanelHeader,
    Pill,
    Skeleton,
} from '../components/ui';

const Roles = () => {
    const { isAdmin } = useActiveOrg();

    const [roles, setRoles] = useState([]);
    const [loadingList, setLoadingList] = useState(true);
    const [fetchError, setFetchError] = useState('');
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [showForm, setShowForm] = useState(false);
    const [newRoleName, setNewRoleName] = useState('');
    const [newRoleDescription, setNewRoleDescription] = useState('');
    const [formErrors, setFormErrors] = useState({});
    const [serverError, setServerError] = useState('');
    const [roleToDelete, setRoleToDelete] = useState(null);

    const roleNameRef = useRef(null);
    const errorBannerRef = useRef(null);

    const fetchRoles = useCallback(async () => {
        setLoadingList(true);
        setFetchError('');
        try {
            const { data } = await api.get('/roles');
            setRoles(data || []);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load roles';
            setFetchError(msg);
            toast.error(msg);
        } finally {
            setLoadingList(false);
        }
    }, []);

    useEffect(() => {
        if (isAdmin) {
            fetchRoles();
        } else {
            setLoadingList(false);
        }
    }, [isAdmin, fetchRoles]);

    useEffect(() => {
        if (serverError && errorBannerRef.current) {
            errorBannerRef.current.focus();
        }
    }, [serverError]);

    const handleCreateRole = async (e) => {
        e.preventDefault();
        setServerError('');
        const nextErrors = {};
        if (!newRoleName.trim()) {
            nextErrors.name = 'Role name is required';
        }
        setFormErrors(nextErrors);
        if (nextErrors.name) {
            roleNameRef.current?.focus();
            return;
        }

        setSaving(true);
        try {
            await api.post('/roles', {
                name: newRoleName.trim().toUpperCase(),
                description: newRoleDescription.trim(),
                permissions: [],
            });
            toast.success('Role created successfully');
            setShowForm(false);
            setNewRoleName('');
            setNewRoleDescription('');
            fetchRoles();
        } catch (error) {
            const msg = error.response?.data?.message || 'Failed to create role';
            setServerError(msg);
            toast.error(msg);
        } finally {
            setSaving(false);
        }
    };

    const confirmDeleteRole = async () => {
        if (!roleToDelete) return;
        setDeleting(true);
        try {
            await api.delete(`/roles/${roleToDelete._id}`);
            toast.success('Role deleted');
            setRoleToDelete(null);
            fetchRoles();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete role');
        } finally {
            setDeleting(false);
        }
    };

    if (!isAdmin) {
        return (
            <div className="max-w-3xl mx-auto py-12 animate-fade-in">
                <EmptyState
                    variant="403"
                    title="Access restricted"
                    description="Only organization administrators can manage roles."
                />
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto space-y-6 animate-fade-in pb-12">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] text-ink leading-tight">
                        Roles matrix
                    </h1>
                    <p className="text-body text-muted mt-1">
                        Manage custom roles and workflow approval gates for your organization.
                    </p>
                </div>
                {!showForm && (
                    <Button
                        variant="primary"
                        leftIcon={<Plus className="w-4 h-4" strokeWidth={2} />}
                        onClick={() => {
                            setShowForm(true);
                            setServerError('');
                            setFormErrors({});
                        }}
                    >
                        Create role
                    </Button>
                )}
            </div>

            {showForm && (
                <Card className="space-y-5">
                    <PanelHeader title="New custom role" />

                    {serverError && (
                        <div
                            ref={errorBannerRef}
                            tabIndex={-1}
                            role="alert"
                            aria-live="polite"
                            className="p-3 rounded-row bg-pill-coral-bg border border-coral/30 text-pill-coral-text flex items-start gap-2 text-xs outline-none"
                        >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-coral" aria-hidden="true" />
                            <span>{serverError}</span>
                        </div>
                    )}

                    <form onSubmit={handleCreateRole} className="space-y-4" noValidate>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input
                                ref={roleNameRef}
                                id="role-name"
                                label="Role name"
                                placeholder="e.g., MARKETING_LEAD"
                                value={newRoleName}
                                error={formErrors.name}
                                onChange={(e) => {
                                    setNewRoleName(e.target.value);
                                    if (formErrors.name) setFormErrors({});
                                }}
                            />
                            <Input
                                id="role-description"
                                label="Description"
                                placeholder="Brief description of responsibilities"
                                value={newRoleDescription}
                                onChange={(e) => setNewRoleDescription(e.target.value)}
                            />
                        </div>

                        <div className="flex justify-end gap-2.5 pt-3 border-t border-line">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setShowForm(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" variant="primary" loading={saving}>
                                Save role
                            </Button>
                        </div>
                    </form>
                </Card>
            )}

            {loadingList ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <Skeleton variant="card" height="160px" />
                    <Skeleton variant="card" height="160px" />
                    <Skeleton variant="card" height="160px" />
                </div>
            ) : fetchError ? (
                <ErrorState
                    title="Could not load roles"
                    message={fetchError}
                    onRetry={fetchRoles}
                />
            ) : roles.length === 0 ? (
                <EmptyState
                    variant="results"
                    title="No custom roles yet"
                    description="Create a custom role when your approval hierarchy needs department-specific sign-off."
                    actionLabel="Create role"
                    onAction={() => setShowForm(true)}
                />
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {roles.map((role) => (
                        <Card key={role._id} className="flex flex-col justify-between gap-4">
                            <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="w-10 h-10 rounded-row bg-pill-blue-bg border border-brand/20 flex items-center justify-center">
                                        <Tag className="w-4 h-4 text-pill-blue-text" aria-hidden="true" />
                                    </div>
                                    <Pill variant={role.isSystem ? 'approval' : 'neutral'}>
                                        {role.isSystem ? 'System role' : 'Custom role'}
                                    </Pill>
                                </div>

                                <div>
                                    <h2 className="text-lg font-bold text-ink">{role.name}</h2>
                                    <p className="text-sm text-muted mt-1">
                                        {role.description || 'No description provided.'}
                                    </p>
                                </div>
                            </div>

                            {!role.isSystem && (
                                <div className="pt-3 border-t border-line flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => setRoleToDelete(role)}
                                        aria-label={`Delete role ${role.name}`}
                                        className="inline-flex items-center gap-1.5 text-xs font-medium text-coral hover:bg-pill-coral-bg px-2.5 py-1.5 rounded-row transition-colors"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                        Delete
                                    </button>
                                </div>
                            )}
                        </Card>
                    ))}
                </div>
            )}

            <Modal
                isOpen={Boolean(roleToDelete)}
                onClose={() => setRoleToDelete(null)}
                title="Delete role?"
                description={`Deleting ${roleToDelete?.name} removes this custom role from your organization.`}
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setRoleToDelete(null)}>
                            Cancel
                        </Button>
                        <Button variant="danger" loading={deleting} onClick={confirmDeleteRole}>
                            Delete role
                        </Button>
                    </>
                }
            >
                <p className="text-sm text-muted">
                    Workflows referencing this role in future templates may require updating.
                </p>
            </Modal>
        </div>
    );
};

export default Roles;
