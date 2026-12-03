import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import { Building2, Key, ArrowRight, AlertCircle } from 'lucide-react';

import api from '../services/api';
import useAuthStore from '../store/authStore';
import AuthSplitLayout from '../components/auth/AuthSplitLayout';
import FormField from '../components/common/FormField';
import LoadingButton from '../components/common/LoadingButton';
import { SegmentedControl } from '../components/ui';

const createOrgSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(64, 'Name cannot exceed 64 characters'),
    slug: z
        .string()
        .trim()
        .min(2, 'Slug must be at least 2 characters')
        .max(32, 'Slug cannot exceed 32 characters')
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric and hyphens only (e.g. acme-corp)'),
});

const joinOrgSchema = z.object({
    token: z.string().trim().min(1, 'Invitation token is required'),
});

function slugify(text) {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/[\s_]+/g, '-')
        .replace(/[^\w-]+/g, '')
        .replace(/--+/g, '-')
        .replace(/^-+/, '')
        .replace(/-+$/, '');
}

const ONBOARDING_MODES = [
    { value: 'create', label: 'Create workspace' },
    { value: 'join', label: 'I have an invite' },
];

export const Onboarding = () => {
    const [mode, setMode] = useState('create');
    const [serverError, setServerError] = useState('');
    const errorBannerRef = useRef(null);
    const { setOrg, checkAuth } = useAuthStore();
    const navigate = useNavigate();

    const {
        register: registerCreate,
        handleSubmit: handleSubmitCreate,
        setValue: setCreateValue,
        setFocus: setCreateFocus,
        formState: { errors: createErrors, isSubmitting: isSubmittingCreate },
    } = useForm({
        resolver: zodResolver(createOrgSchema),
        defaultValues: { name: '', slug: '' },
    });

    const {
        register: registerJoin,
        handleSubmit: handleSubmitJoin,
        setFocus: setJoinFocus,
        formState: { errors: joinErrors, isSubmitting: isSubmittingJoin },
    } = useForm({
        resolver: zodResolver(joinOrgSchema),
        defaultValues: { token: '' },
    });

    useEffect(() => {
        if (serverError && errorBannerRef.current) {
            errorBannerRef.current.focus();
        }
    }, [serverError]);

    const handleNameChange = (e) => {
        const val = e.target.value;
        setCreateValue('name', val, { shouldValidate: true });
        setCreateValue('slug', slugify(val), { shouldValidate: true });
    };

    const onInvalidCreate = (fieldErrors) => {
        const firstKey = Object.keys(fieldErrors)[0];
        if (firstKey) setCreateFocus(firstKey);
    };

    const onInvalidJoin = (fieldErrors) => {
        const firstKey = Object.keys(fieldErrors)[0];
        if (firstKey) setJoinFocus(firstKey);
    };

    const onCreateSubmit = async (values) => {
        setServerError('');
        try {
            const { data } = await api.post('/organizations', {
                name: values.name,
                slug: values.slug,
            });

            const createdOrg = data.organization || data.data || data;
            const createdOrgId = createdOrg._id || createdOrg.id;

            if (createdOrgId) {
                setOrg(createdOrgId.toString());
            }

            await checkAuth();
            toast.success(`Workspace "${values.name}" created!`);
            navigate('/');
        } catch (error) {
            const message =
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Failed to create workspace. Try another name or slug.';
            setServerError(message);
        }
    };

    const onJoinSubmit = async (values) => {
        setServerError('');
        try {
            const { data } = await api.post('/invites/accept', {
                token: values.token,
            });

            const acceptedOrgId = data?.data?.orgId?._id || data?.data?.orgId;
            if (acceptedOrgId) {
                setOrg(acceptedOrgId.toString());
            }

            await checkAuth();
            toast.success('Joined workspace successfully!');
            navigate('/');
        } catch (error) {
            const message =
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Invalid or expired invitation token';
            setServerError(message);
        }
    };

    return (
        <AuthSplitLayout
            tagline="Set up your team space."
            subtitle="Create an isolated tenant workspace or join your organization with a verified invitation token."
            maxWidth="max-w-lg"
        >
            <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-ink tracking-tight">Setup your workspace</h1>
                        <p className="text-sm text-muted mt-0.5">
                            Create a new workspace or join your existing team.
                        </p>
                    </div>
                    <SegmentedControl
                        options={ONBOARDING_MODES}
                        value={mode}
                        onChange={(val) => {
                            setMode(val);
                            setServerError('');
                        }}
                    />
                </div>

                <div className="bg-card border border-line rounded-card p-6 sm:p-8 shadow-sm">
                    {serverError && (
                        <div
                            ref={errorBannerRef}
                            tabIndex={-1}
                            role="alert"
                            aria-live="polite"
                            className="p-3.5 mb-5 rounded-row bg-pill-coral-bg border border-coral/30 text-pill-coral-text flex items-start gap-2.5 text-sm outline-none"
                        >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-coral" aria-hidden="true" />
                            <div>{serverError}</div>
                        </div>
                    )}

                    {mode === 'create' ? (
                        <form onSubmit={handleSubmitCreate(onCreateSubmit, onInvalidCreate)} className="space-y-4" noValidate>
                            <div>
                                <h2 className="text-lg font-bold text-ink">New organization</h2>
                                <p className="text-xs text-muted mt-0.5">
                                    You will be configured as the administrator of this workspace.
                                </p>
                            </div>

                            <FormField
                                label="Workspace Name"
                                id="create-org-name"
                                error={createErrors.name}
                                required
                            >
                                {({ id: fieldId, 'aria-invalid': ariaInvalid, 'aria-describedby': ariaDescribedBy }) => (
                                    <div className="relative">
                                        <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" aria-hidden="true" />
                                        <input
                                            {...registerCreate('name')}
                                            id={fieldId}
                                            type="text"
                                            aria-invalid={ariaInvalid}
                                            aria-describedby={ariaDescribedBy}
                                            onChange={handleNameChange}
                                            placeholder="Acme Corporation"
                                            className="w-full h-control-md bg-card border border-line rounded-row pl-10 pr-4 text-body text-ink placeholder:text-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 transition-all"
                                        />
                                    </div>
                                )}
                            </FormField>

                            <FormField
                                label="Workspace URL Slug"
                                id="create-org-slug"
                                error={createErrors.slug}
                                description="Unique URL identifier for your team"
                                required
                            >
                                {({ id: fieldId, 'aria-invalid': ariaInvalid, 'aria-describedby': ariaDescribedBy }) => (
                                    <div className="flex h-control-md rounded-row bg-card border border-line focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25 overflow-hidden transition-all">
                                        <span className="inline-flex items-center px-3 text-xs text-muted bg-hover border-r border-line select-none">
                                            veriflow.app/
                                        </span>
                                        <input
                                            {...registerCreate('slug')}
                                            id={fieldId}
                                            type="text"
                                            aria-invalid={ariaInvalid}
                                            aria-describedby={ariaDescribedBy}
                                            placeholder="acme-corp"
                                            className="w-full bg-transparent px-3 text-ink placeholder:text-muted outline-none text-body"
                                        />
                                    </div>
                                )}
                            </FormField>

                            <LoadingButton
                                type="submit"
                                loading={isSubmittingCreate}
                                loadingText="Creating workspace..."
                                icon={ArrowRight}
                                className="w-full mt-2"
                            >
                                Create & launch
                            </LoadingButton>
                        </form>
                    ) : (
                        <form onSubmit={handleSubmitJoin(onJoinSubmit, onInvalidJoin)} className="space-y-4" noValidate>
                            <div>
                                <h2 className="text-lg font-bold text-ink">Join organization</h2>
                                <p className="text-xs text-muted mt-0.5">
                                    Paste the invitation code or token sent by your administrator.
                                </p>
                            </div>

                            <FormField
                                label="Invitation Token"
                                id="join-org-token"
                                error={joinErrors.token}
                                required
                            >
                                {({ id: fieldId, 'aria-invalid': ariaInvalid, 'aria-describedby': ariaDescribedBy }) => (
                                    <div className="relative">
                                        <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" aria-hidden="true" />
                                        <input
                                            {...registerJoin('token')}
                                            id={fieldId}
                                            type="text"
                                            aria-invalid={ariaInvalid}
                                            aria-describedby={ariaDescribedBy}
                                            placeholder="e.g. 8f4a2c9b..."
                                            className="w-full h-control-md bg-card border border-line rounded-row pl-10 pr-4 text-body text-ink placeholder:text-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 transition-all font-mono"
                                        />
                                    </div>
                                )}
                            </FormField>

                            <LoadingButton
                                type="submit"
                                loading={isSubmittingJoin}
                                loadingText="Joining workspace..."
                                icon={ArrowRight}
                                className="w-full mt-2"
                            >
                                Join workspace
                            </LoadingButton>
                        </form>
                    )}
                </div>
            </div>
        </AuthSplitLayout>
    );
};

export default Onboarding;
