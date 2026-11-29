import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import { Building2, Key, Sparkles, ArrowRight, GitBranch, AlertCircle } from 'lucide-react';

import api from '../services/api';
import useAuthStore from '../store/authStore';
import FormField from '../components/common/FormField';
import LoadingButton from '../components/common/LoadingButton';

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

export const Onboarding = () => {
    const [mode, setMode] = useState('create'); // 'create' | 'join'
    const [serverError, setServerError] = useState('');
    const { setOrg, checkAuth } = useAuthStore();
    const navigate = useNavigate();

    // Create Workspace Form
    const {
        register: registerCreate,
        handleSubmit: handleSubmitCreate,
        setValue: setCreateValue,
        formState: { errors: createErrors, isSubmitting: isSubmittingCreate },
    } = useForm({
        resolver: zodResolver(createOrgSchema),
        defaultValues: {
            name: '',
            slug: '',
        },
    });

    // Join Workspace Form
    const {
        register: registerJoin,
        handleSubmit: handleSubmitJoin,
        formState: { errors: joinErrors, isSubmitting: isSubmittingJoin },
    } = useForm({
        resolver: zodResolver(joinOrgSchema),
        defaultValues: {
            token: '',
        },
    });

    const handleNameChange = (e) => {
        const val = e.target.value;
        setCreateValue('name', val, { shouldValidate: true });
        setCreateValue('slug', slugify(val), { shouldValidate: true });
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
        <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[45%] h-[45%] bg-primary-600/20 rounded-full blur-[130px]" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[45%] h-[45%] bg-indigo-600/20 rounded-full blur-[130px]" />
            </div>

            <div className="w-full max-w-lg z-10 space-y-8">
                <div className="text-center">
                    <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 mb-4 group transition-transform hover:scale-105 duration-300 shadow-lg shadow-primary-500/20">
                        <GitBranch className="text-white w-10 h-10" />
                    </div>
                    <h1 className="text-3xl font-bold text-white tracking-tight">Setup your Workspace</h1>
                    <p className="text-slate-400 text-sm mt-1">
                        Get started with Veriflow by creating a new workspace or joining your team.
                    </p>
                </div>

                {/* Option selector pills */}
                <div className="grid grid-cols-2 p-1.5 bg-slate-900/80 backdrop-blur-md border border-white/10 rounded-2xl">
                    <button
                        type="button"
                        onClick={() => {
                            setMode('create');
                            setServerError('');
                        }}
                        className={`py-3 px-4 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                            mode === 'create'
                                ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/25'
                                : 'text-slate-400 hover:text-white'
                        }`}
                    >
                        <Building2 className="w-4 h-4" />
                        Create Workspace
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setMode('join');
                            setServerError('');
                        }}
                        className={`py-3 px-4 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                            mode === 'join'
                                ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/25'
                                : 'text-slate-400 hover:text-white'
                        }`}
                    >
                        <Key className="w-4 h-4" />
                        I have an invite
                    </button>
                </div>

                <div className="glass-card">
                    {serverError && (
                        <div
                            role="alert"
                            aria-live="polite"
                            className="p-4 mb-6 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-start gap-3 text-sm animate-slide-up"
                        >
                            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                            <div>{serverError}</div>
                        </div>
                    )}

                    {mode === 'create' ? (
                        <form onSubmit={handleSubmitCreate(onCreateSubmit)} className="space-y-5" noValidate>
                            <div>
                                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                    <Sparkles className="w-5 h-5 text-primary-400" />
                                    New Organization
                                </h2>
                                <p className="text-xs text-slate-400 mt-1">
                                    You will be the administrator of this workspace.
                                </p>
                            </div>

                            <FormField
                                label="Workspace Name"
                                id="create-org-name"
                                error={createErrors.name}
                                required
                            >
                                <div className="relative">
                                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
                                    <input
                                        {...registerCreate('name')}
                                        id="create-org-name"
                                        type="text"
                                        onChange={handleNameChange}
                                        placeholder="Acme Corporation"
                                        className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                                    />
                                </div>
                            </FormField>

                            <FormField
                                label="Workspace URL Slug"
                                id="create-org-slug"
                                error={createErrors.slug}
                                description="Unique URL identifier for your team"
                                required
                            >
                                <div className="flex rounded-xl bg-slate-900 border border-white/10 focus-within:border-primary-500/50 overflow-hidden">
                                    <span className="inline-flex items-center px-3.5 text-xs text-slate-500 bg-white/5 border-r border-white/10 select-none">
                                        veriflow.app/
                                    </span>
                                    <input
                                        {...registerCreate('slug')}
                                        id="create-org-slug"
                                        type="text"
                                        placeholder="acme-corp"
                                        className="w-full bg-transparent py-3 px-3 text-white outline-none text-sm"
                                    />
                                </div>
                            </FormField>

                            <LoadingButton
                                type="submit"
                                loading={isSubmittingCreate}
                                loadingText="Creating workspace..."
                                icon={ArrowRight}
                                className="w-full mt-2"
                            >
                                Create & Launch
                            </LoadingButton>
                        </form>
                    ) : (
                        <form onSubmit={handleSubmitJoin(onJoinSubmit)} className="space-y-5" noValidate>
                            <div>
                                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                    <Key className="w-5 h-5 text-primary-400" />
                                    Join Organization
                                </h2>
                                <p className="text-xs text-slate-400 mt-1">
                                    Paste the invite code or token you received from your administrator.
                                </p>
                            </div>

                            <FormField
                                label="Invitation Token"
                                id="join-org-token"
                                error={joinErrors.token}
                                required
                            >
                                <div className="relative">
                                    <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
                                    <input
                                        {...registerJoin('token')}
                                        id="join-org-token"
                                        type="text"
                                        placeholder="e.g. 8f4a2c9b..."
                                        className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white outline-none focus:border-primary-500/50 transition-colors font-mono text-sm"
                                    />
                                </div>
                            </FormField>

                            <LoadingButton
                                type="submit"
                                loading={isSubmittingJoin}
                                loadingText="Joining workspace..."
                                icon={ArrowRight}
                                className="w-full mt-2"
                            >
                                Join Workspace
                            </LoadingButton>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Onboarding;
