import { useState, useRef, useEffect } from 'react';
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
    ArrowLeft,
} from 'lucide-react';
import { Button, Card, Input, PanelHeader, Select } from '../components/ui';

const ROLE_OPTIONS = [
    { value: 'MANAGER', label: 'Manager' },
    { value: 'HR', label: 'HR' },
    { value: 'FINANCE', label: 'Finance' },
    { value: 'ADMIN', label: 'Admin' },
];

const CreateWorkflow = () => {
    const navigate = useNavigate();
    const [type, setType] = useState('APPROVAL');
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        metadata: {},
        approvalSteps: [{ level: 1, role: 'MANAGER', status: 'PENDING' }],
    });
    const [errors, setErrors] = useState({});
    const [serverError, setServerError] = useState('');
    const [loading, setLoading] = useState(false);

    const titleRef = useRef(null);
    const descriptionRef = useRef(null);
    const errorBannerRef = useRef(null);

    useEffect(() => {
        if (serverError && errorBannerRef.current) {
            errorBannerRef.current.focus();
        }
    }, [serverError]);

    const addStep = () => {
        setFormData((prev) => ({
            ...prev,
            approvalSteps: [
                ...prev.approvalSteps,
                { level: prev.approvalSteps.length + 1, role: 'MANAGER', status: 'PENDING' },
            ],
        }));
    };

    const removeStep = (index) => {
        setFormData((prev) => ({
            ...prev,
            approvalSteps: prev.approvalSteps
                .filter((_, i) => i !== index)
                .map((step, i) => ({ ...step, level: i + 1 })),
        }));
    };

    const updateStep = (index, role) => {
        setFormData((prev) => {
            const nextSteps = [...prev.approvalSteps];
            nextSteps[index] = { ...nextSteps[index], role };
            return { ...prev, approvalSteps: nextSteps };
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setServerError('');

        const nextErrors = {};
        if (!formData.title.trim()) {
            nextErrors.title = 'Title is required';
        }
        if (!formData.description.trim()) {
            nextErrors.description = 'Description is required';
        }
        setErrors(nextErrors);

        if (nextErrors.title) {
            titleRef.current?.focus();
            return;
        }
        if (nextErrors.description) {
            descriptionRef.current?.focus();
            return;
        }

        setLoading(true);
        try {
            const payload = {
                title: formData.title.trim(),
                description: formData.description.trim(),
                type,
                metadata: formData.metadata,
                ...(type === 'APPROVAL' && formData.approvalSteps?.length > 0
                    ? {
                          approvalSteps: formData.approvalSteps.map((step) => ({
                              level: Number(step.level),
                              role: step.role,
                          })),
                      }
                    : {}),
            };
            await api.post('/workflows', payload);
            toast.success('Workflow created successfully');
            navigate('/workflows');
        } catch (error) {
            const message =
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Failed to create workflow';
            setServerError(message);
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto space-y-6 pb-12 animate-fade-in">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <button
                        type="button"
                        onClick={() => navigate('/workflows')}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink mb-2 transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        Back to workflows
                    </button>
                    <h1 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] text-ink leading-tight">
                        New workflow
                    </h1>
                    <p className="text-body text-muted mt-1">
                        Define your process and sequential approval hierarchy.
                    </p>
                </div>
            </div>

            {serverError && (
                <div
                    ref={errorBannerRef}
                    tabIndex={-1}
                    role="alert"
                    aria-live="polite"
                    className="p-4 rounded-row bg-pill-coral-bg border border-coral/30 text-pill-coral-text flex items-start gap-2.5 text-sm outline-none"
                >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-coral" aria-hidden="true" />
                    <span>{serverError}</span>
                </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" role="radiogroup" aria-label="Workflow type">
                <button
                    type="button"
                    role="radio"
                    aria-checked={type === 'APPROVAL'}
                    onClick={() => setType('APPROVAL')}
                    className={`p-5 rounded-card border transition-all flex items-center gap-4 text-left ${
                        type === 'APPROVAL'
                            ? 'bg-pill-blue-bg border-brand text-ink shadow-sm'
                            : 'bg-card border-line text-muted hover:bg-hover hover:text-ink'
                    }`}
                >
                    <div
                        className={`w-11 h-11 rounded-row flex items-center justify-center shrink-0 ${
                            type === 'APPROVAL'
                                ? 'bg-brand text-white'
                                : 'bg-hover text-muted border border-line'
                        }`}
                    >
                        <FileCheck className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                        <span className="block font-bold text-ink">Approval flow</span>
                        <span className="text-xs text-muted">Multi-level sequential sign-off</span>
                    </div>
                </button>

                <button
                    type="button"
                    role="radio"
                    aria-checked={type === 'INCIDENT'}
                    onClick={() => setType('INCIDENT')}
                    className={`p-5 rounded-card border transition-all flex items-center gap-4 text-left ${
                        type === 'INCIDENT'
                            ? 'bg-pill-coral-bg border-coral text-ink shadow-sm'
                            : 'bg-card border-line text-muted hover:bg-hover hover:text-ink'
                    }`}
                >
                    <div
                        className={`w-11 h-11 rounded-row flex items-center justify-center shrink-0 ${
                            type === 'INCIDENT'
                                ? 'bg-coral text-[#121826]'
                                : 'bg-hover text-muted border border-line'
                        }`}
                    >
                        <AlertCircle className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                        <span className="block font-bold text-ink">Incident ticket</span>
                        <span className="text-xs text-muted">Track and resolve operational blockers</span>
                    </div>
                </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                <Card className="space-y-5">
                    <PanelHeader title="General information" meta="Required" />

                    <Input
                        ref={titleRef}
                        id="workflow-title"
                        label="Title"
                        required
                        value={formData.title}
                        error={errors.title}
                        onChange={(e) => {
                            setFormData({ ...formData, title: e.target.value });
                            if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                        }}
                        placeholder="e.g., Production Database Access - Q3"
                    />

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="workflow-description" className="text-meta font-medium text-ink select-none">
                            Description <span className="text-coral" aria-hidden="true">*</span>
                        </label>
                        <textarea
                            ref={descriptionRef}
                            id="workflow-description"
                            rows={4}
                            aria-invalid={Boolean(errors.description)}
                            aria-describedby={errors.description ? 'workflow-description-error' : undefined}
                            value={formData.description}
                            onChange={(e) => {
                                setFormData({ ...formData, description: e.target.value });
                                if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
                            }}
                            placeholder="Provide detailed context, business justification, or incident timeline..."
                            className={`w-full px-3.5 py-2.5 text-body rounded-row bg-card text-ink placeholder:text-muted border transition-all focus:outline-none focus:ring-2 focus:ring-brand/25 ${
                                errors.description ? 'border-coral focus:border-coral' : 'border-line focus:border-brand'
                            }`}
                        />
                        {errors.description && (
                            <p id="workflow-description-error" role="alert" aria-live="polite" className="text-meta text-coral">
                                {errors.description}
                            </p>
                        )}
                    </div>
                </Card>

                {type === 'APPROVAL' && (
                    <Card className="space-y-4">
                        <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
                            <div>
                                <h2 className="text-[17px] font-bold text-ink">Approval hierarchy</h2>
                                <p className="text-xs text-muted mt-0.5">
                                    Requests move sequentially from level 1 to {formData.approvalSteps.length}.
                                </p>
                            </div>
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                leftIcon={<Plus className="w-3.5 h-3.5" strokeWidth={2} />}
                                onClick={addStep}
                            >
                                Add level
                            </Button>
                        </div>

                        <div className="space-y-3">
                            {formData.approvalSteps.map((step, index) => (
                                <div
                                    key={step.level}
                                    className="flex items-center gap-3 bg-hover/60 p-3.5 rounded-row border border-line"
                                >
                                    <div className="w-8 h-8 shrink-0 rounded-full bg-pill-blue-bg text-pill-blue-text flex items-center justify-center text-xs font-bold">
                                        {step.level}
                                    </div>
                                    <div className="flex-1">
                                        <Select
                                            aria-label={`Approval role for level ${step.level}`}
                                            value={step.role}
                                            options={ROLE_OPTIONS}
                                            onChange={(e) => updateStep(index, e.target.value)}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => removeStep(index)}
                                        disabled={formData.approvalSteps.length === 1}
                                        aria-label={`Remove level ${step.level}`}
                                        className="p-2 text-muted hover:text-coral hover:bg-pill-coral-bg rounded-row transition-colors disabled:opacity-30 disabled:pointer-events-none"
                                    >
                                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        <p className="text-xs text-muted flex items-center gap-1.5 pt-1">
                            <ChevronRight className="w-3.5 h-3.5 text-pill-blue-text" aria-hidden="true" />
                            Each level must approve before advancing to the next gate.
                        </p>
                    </Card>
                )}

                <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2">
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => navigate('/workflows')}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="primary"
                        loading={loading}
                        leftIcon={<Save className="w-4 h-4" strokeWidth={1.75} />}
                    >
                        Create workflow
                    </Button>
                </div>
            </form>
        </div>
    );
};

export default CreateWorkflow;
