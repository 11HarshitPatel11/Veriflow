import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';
import useActiveOrg from '../hooks/useActiveOrg';
import { toast } from 'react-hot-toast';
import { Mail, RefreshCw, XCircle, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import {
    Button,
    Card,
    EmptyState,
    ErrorState,
    Input,
    Modal,
    PanelHeader,
    Pill,
    Select,
    Skeleton,
} from '../components/ui';

const INVITE_ROLES = [
    { value: 'EMPLOYEE', label: 'Employee' },
    { value: 'MANAGER', label: 'Manager' },
    { value: 'HR', label: 'HR' },
    { value: 'ADMIN', label: 'Admin' },
];

function getStatusPillProps(status) {
    switch (status) {
        case 'accepted':
            return {
                variant: 'approval',
                icon: <CheckCircle className="w-3 h-3" aria-hidden="true" />,
            };
        case 'pending':
            return {
                variant: 'neutral',
                icon: <Clock className="w-3 h-3" aria-hidden="true" />,
            };
        case 'expired':
        case 'revoked':
            return {
                variant: 'blocked',
                icon: <XCircle className="w-3 h-3" aria-hidden="true" />,
            };
        default:
            return { variant: 'neutral', icon: null };
    }
}

const Members = () => {
    const { orgId } = useActiveOrg();
    const [invites, setInvites] = useState([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState('');
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviteRole, setInviteRole] = useState('EMPLOYEE');
    const [emailError, setEmailError] = useState('');
    const [serverError, setServerError] = useState('');
    const [inviting, setInviting] = useState(false);
    const [inviteToRevoke, setInviteToRevoke] = useState(null);
    const [revoking, setRevoking] = useState(false);

    const emailInputRef = useRef(null);
    const errorBannerRef = useRef(null);

    const fetchInvites = useCallback(async () => {
        if (!orgId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setFetchError('');
        try {
            const { data } = await api.get(`/orgs/${orgId}/invites`);
            setInvites(data.data || []);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load invitations';
            setFetchError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    }, [orgId]);

    useEffect(() => {
        fetchInvites();
    }, [fetchInvites]);

    useEffect(() => {
        if (serverError && errorBannerRef.current) {
            errorBannerRef.current.focus();
        }
    }, [serverError]);

    const handleInvite = async (e) => {
        e.preventDefault();
        setServerError('');
        const trimmed = inviteEmail.trim();
        if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
            setEmailError('Please enter a valid work email address');
            emailInputRef.current?.focus();
            return;
        }

        setInviting(true);
        try {
            await api.post(`/orgs/${orgId}/invite`, {
                email: trimmed,
                role: inviteRole,
            });
            toast.success('Invitation sent successfully');
            setInviteEmail('');
            setEmailError('');
            fetchInvites();
        } catch (error) {
            const msg =
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Failed to send invitation';
            setServerError(msg);
            toast.error(msg);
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

    const confirmRevoke = async () => {
        if (!inviteToRevoke) return;
        setRevoking(true);
        try {
            await api.patch(`/invites/${inviteToRevoke._id}/revoke`);
            toast.success('Invitation revoked');
            setInviteToRevoke(null);
            fetchInvites();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to revoke invite');
        } finally {
            setRevoking(false);
        }
    };

    return (
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in pb-12">
            <div>
                <h1 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] text-ink leading-tight">
                    Members &amp; invitations
                </h1>
                <p className="text-body text-muted mt-1">
                    Invite teammates, assign workspace roles, and manage pending invitations.
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Invite Form */}
                <Card className="space-y-4 h-fit">
                    <PanelHeader title="Invite member" meta="Email link" />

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

                    <form onSubmit={handleInvite} className="space-y-4" noValidate>
                        <Input
                            ref={emailInputRef}
                            id="member-invite-email"
                            type="email"
                            label="Email address"
                            placeholder="colleague@company.com"
                            leftIcon={<Mail className="w-4 h-4" aria-hidden="true" />}
                            value={inviteEmail}
                            error={emailError}
                            onChange={(e) => {
                                setInviteEmail(e.target.value);
                                if (emailError) setEmailError('');
                            }}
                        />

                        <Select
                            id="member-invite-role"
                            label="Role"
                            value={inviteRole}
                            options={INVITE_ROLES}
                            onChange={(e) => setInviteRole(e.target.value)}
                        />

                        <Button
                            type="submit"
                            variant="primary"
                            loading={inviting}
                            className="w-full"
                        >
                            Send invitation
                        </Button>
                    </form>
                </Card>

                {/* Invites Table */}
                <Card className="lg:col-span-2 space-y-4">
                    <PanelHeader
                        title="Invitation history"
                        meta={`${invites.length} ${invites.length === 1 ? 'invite' : 'invites'}`}
                    />

                    {loading ? (
                        <div className="space-y-3">
                            <Skeleton variant="row" />
                            <Skeleton variant="row" />
                            <Skeleton variant="row" />
                        </div>
                    ) : fetchError ? (
                        <ErrorState
                            title="Could not load invitations"
                            message={fetchError}
                            onRetry={fetchInvites}
                        />
                    ) : invites.length === 0 ? (
                        <EmptyState
                            variant="results"
                            title="No invitations yet"
                            description="Send an invite from the form to bring team members into this workspace."
                        />
                    ) : (
                        <div className="overflow-x-auto -mx-2 px-2">
                            <table className="w-full text-left border-collapse min-w-[520px]">
                                <thead>
                                    <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted font-semibold">
                                        <th scope="col" className="py-2.5 pr-4">Email</th>
                                        <th scope="col" className="py-2.5 px-3">Role</th>
                                        <th scope="col" className="py-2.5 px-3">Status</th>
                                        <th scope="col" className="py-2.5 px-3">Sent</th>
                                        <th scope="col" className="py-2.5 pl-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line text-sm">
                                    {invites.map((invite) => {
                                        const pillProps = getStatusPillProps(invite.status);
                                        return (
                                            <tr key={invite._id} className="hover:bg-hover/50 transition-colors">
                                                <td className="py-3 pr-4 font-medium text-ink">
                                                    {invite.email}
                                                </td>
                                                <td className="py-3 px-3">
                                                    <Pill variant="neutral">{invite.role}</Pill>
                                                </td>
                                                <td className="py-3 px-3">
                                                    <Pill variant={pillProps.variant} icon={pillProps.icon}>
                                                        {invite.status}
                                                    </Pill>
                                                </td>
                                                <td className="py-3 px-3 text-xs text-muted whitespace-nowrap">
                                                    {new Date(invite.createdAt).toLocaleDateString()}
                                                </td>
                                                <td className="py-3 pl-3 text-right whitespace-nowrap">
                                                    {invite.status === 'pending' ? (
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleResend(invite._id)}
                                                                aria-label={`Resend invitation to ${invite.email}`}
                                                                title="Resend invitation"
                                                                className="p-1.5 text-pill-blue-text hover:bg-pill-blue-bg rounded-row transition-colors"
                                                            >
                                                                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setInviteToRevoke(invite)}
                                                                aria-label={`Revoke invitation for ${invite.email}`}
                                                                title="Revoke invitation"
                                                                className="p-1.5 text-coral hover:bg-pill-coral-bg rounded-row transition-colors"
                                                            >
                                                                <XCircle className="w-4 h-4" aria-hidden="true" />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-muted">—</span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>
            </div>

            <Modal
                isOpen={Boolean(inviteToRevoke)}
                onClose={() => setInviteToRevoke(null)}
                title="Revoke invitation?"
                description={`The invite link sent to ${inviteToRevoke?.email} will immediately stop working.`}
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setInviteToRevoke(null)}>
                            Keep active
                        </Button>
                        <Button variant="danger" loading={revoking} onClick={confirmRevoke}>
                            Revoke invitation
                        </Button>
                    </>
                }
            >
                <p className="text-sm text-muted">
                    You can always send a fresh invitation later if they still need access.
                </p>
            </Modal>
        </div>
    );
};

export default Members;
