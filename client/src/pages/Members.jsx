import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';
import useActiveOrg from '../hooks/useActiveOrg';
import useAuthStore from '../store/authStore';
import { toast } from 'react-hot-toast';
import { Mail, RefreshCw, XCircle, CheckCircle, Clock, AlertCircle, Copy, Check, UserMinus } from 'lucide-react';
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
    const { orgId, isAdmin } = useActiveOrg();
    const currentUserId = useAuthStore((s) => s.user?._id);
    const [invites, setInvites] = useState([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState('');
    const [members, setMembers] = useState([]);
    const [membersLoading, setMembersLoading] = useState(true);
    const [membersError, setMembersError] = useState('');
    const [memberToRemove, setMemberToRemove] = useState(null);
    const [removingMember, setRemovingMember] = useState(false);
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviteRole, setInviteRole] = useState('EMPLOYEE');
    const [emailError, setEmailError] = useState('');
    const [serverError, setServerError] = useState('');
    const [inviting, setInviting] = useState(false);
    const [inviteToRevoke, setInviteToRevoke] = useState(null);
    const [revoking, setRevoking] = useState(false);
    const [lastInviteUrl, setLastInviteUrl] = useState('');
    const [copied, setCopied] = useState(false);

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

    const fetchMembers = useCallback(async () => {
        if (!orgId) {
            setMembersLoading(false);
            return;
        }
        setMembersLoading(true);
        setMembersError('');
        try {
            const { data } = await api.get(`/orgs/${orgId}/members`);
            setMembers(data.data || []);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load members';
            setMembersError(msg);
        } finally {
            setMembersLoading(false);
        }
    }, [orgId]);

    useEffect(() => {
        setLastInviteUrl('');
        setCopied(false);
        fetchInvites();
        fetchMembers();
    }, [fetchInvites, fetchMembers]);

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
            const { data } = await api.post(`/orgs/${orgId}/invite`, {
                email: trimmed,
                role: inviteRole,
            });
            if (data?.data?.inviteUrl) {
                setLastInviteUrl(data.data.inviteUrl);
                setCopied(false);
            }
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
            const { data } = await api.post(`/invites/${id}/resend`);
            if (data?.data?.inviteUrl) {
                setLastInviteUrl(data.data.inviteUrl);
                setCopied(false);
            }
            toast.success('Invitation resent successfully');
            fetchInvites();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to resend invite');
        }
    };

    const handleCopyInviteUrl = async () => {
        if (!lastInviteUrl) return;
        try {
            await navigator.clipboard?.writeText(lastInviteUrl);
            setCopied(true);
            toast.success('Invite link copied');
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error('Failed to copy link');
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

    const confirmRemoveMember = async () => {
        if (!memberToRemove || !orgId) return;
        setRemovingMember(true);
        try {
            await api.delete(`/orgs/${orgId}/members/${memberToRemove._id}`);
            toast.success(`${memberToRemove.name} removed from workspace`);
            setMemberToRemove(null);
            fetchMembers();
        } catch (error) {
            toast.error(
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Failed to remove member'
            );
        } finally {
            setRemovingMember(false);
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

                    {/* One-time Email link panel */}
                    <InviteLinkPanel
                        inviteUrl={lastInviteUrl}
                        copied={copied}
                        onCopy={handleCopyInviteUrl}
                    />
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

            {/* Active Members Table */}
            <Card className="space-y-4">
                <PanelHeader
                    title="Active members"
                    meta={`${members.length} ${members.length === 1 ? 'member' : 'members'}`}
                />
                {membersLoading ? (
                    <div className="space-y-3">
                        <Skeleton variant="row" />
                        <Skeleton variant="row" />
                    </div>
                ) : membersError ? (
                    <ErrorState
                        title="Could not load members"
                        message={membersError}
                        onRetry={fetchMembers}
                    />
                ) : (
                    <ActiveMembersTable
                        members={members}
                        isAdmin={isAdmin}
                        currentUserId={currentUserId}
                        onRemoveClick={setMemberToRemove}
                    />
                )}
            </Card>

            <Modal
                isOpen={Boolean(memberToRemove)}
                onClose={() => setMemberToRemove(null)}
                title="Remove member?"
                description={`Remove ${memberToRemove?.name} (${memberToRemove?.email}) from this workspace?`}
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setMemberToRemove(null)}>
                            Cancel
                        </Button>
                        <Button variant="danger" loading={removingMember} onClick={confirmRemoveMember}>
                            Remove member
                        </Button>
                    </>
                }
            >
                <p className="text-sm text-muted">
                    They will lose access immediately and any open tasks assigned to them in this workspace will be unassigned.
                </p>
            </Modal>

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

export const ActiveMembersTable = ({ members = [], isAdmin = false, currentUserId = null, onRemoveClick }) => {
    if (members.length === 0) {
        return (
            <EmptyState
                variant="results"
                title="No active members"
                description="Workspace members will appear here once they join."
            />
        );
    }

    return (
        <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full text-left border-collapse min-w-[520px]">
                <thead>
                    <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted font-semibold">
                        <th scope="col" className="py-2.5 pr-4">Name</th>
                        <th scope="col" className="py-2.5 px-3">Email</th>
                        <th scope="col" className="py-2.5 px-3">Role</th>
                        {isAdmin && (
                            <th scope="col" className="py-2.5 pl-3 text-right">Actions</th>
                        )}
                    </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                    {members.map((member) => {
                        const isSelf = currentUserId && member._id?.toString() === currentUserId.toString();
                        return (
                            <tr key={member._id} className="hover:bg-hover/50 transition-colors">
                                <td className="py-3 pr-4 font-medium text-ink">
                                    {member.name}
                                    {isSelf && <span className="ml-2 text-xs text-muted">(You)</span>}
                                </td>
                                <td className="py-3 px-3 text-muted">{member.email}</td>
                                <td className="py-3 px-3">
                                    <Pill variant="neutral">{member.role}</Pill>
                                </td>
                                {isAdmin && (
                                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                                        {!isSelf ? (
                                            <Button
                                                type="button"
                                                variant="danger"
                                                size="sm"
                                                onClick={() => onRemoveClick?.(member)}
                                                aria-label={`Remove ${member.name}`}
                                            >
                                                <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                                                <span>Remove</span>
                                            </Button>
                                        ) : (
                                            <span className="text-xs text-muted">—</span>
                                        )}
                                    </td>
                                )}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

export const InviteLinkPanel = ({ inviteUrl, copied = false, onCopy }) => (
    <div className="pt-3 border-t border-line space-y-2" data-testid="invite-link-panel">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Email link
        </p>
        {inviteUrl ? (
            <>
                <div className="flex items-center gap-2">
                    <input
                        type="text"
                        readOnly
                        aria-label="Invite link"
                        value={inviteUrl}
                        onClick={(e) => e.currentTarget.select()}
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono rounded-input bg-hover border border-line text-ink focus:outline-none focus:ring-2 focus:ring-blue"
                    />
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={onCopy}
                        aria-label="Copy invite link"
                    >
                        {copied ? (
                            <Check className="w-3.5 h-3.5 text-teal-text" aria-hidden="true" />
                        ) : (
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                    </Button>
                </div>
                <p className="text-[11px] text-muted">
                    Link is shown once. Resend to get a new link.
                </p>
            </>
        ) : (
            <p className="text-xs text-muted">
                Send an invite first to get a link.
            </p>
        )}
    </div>
);

export default Members;
