import React, { useState } from 'react';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import { useCreateProjectMutation } from '../../services/tasks.api';
import { generateProjectKey } from '../../utils/projectKey';
import { Button, Input, Modal, Select } from '../ui';

const projectSchema = z.object({
    name: z.string().trim().min(1, 'Project name is required').max(120),
    key: z
        .string()
        .trim()
        .regex(/^[A-Z]{2,5}$/, 'Key must be 2 to 5 uppercase letters'),
    description: z.string().max(2000).optional(),
    leadId: z.string().optional(),
});

export function NewProjectModal({ isOpen, onClose, onCreated }) {
    const createMutation = useCreateProjectMutation();
    const [name, setName] = useState('');
    const [key, setKey] = useState('');
    const [keyEdited, setKeyEdited] = useState(false);
    const [description, setDescription] = useState('');
    const [leadId, setLeadId] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [serverError, setServerError] = useState('');

    const { data: orgUsers = [] } = useQuery({
        queryKey: ['org-users'],
        queryFn: async () => {
            const { data } = await api.get('/auth/users');
            return data.users || data.data?.users || [];
        },
        enabled: isOpen,
    });

    const resetForm = () => {
        setName('');
        setKey('');
        setKeyEdited(false);
        setDescription('');
        setLeadId('');
        setFieldErrors({});
        setServerError('');
    };

    const handleClose = () => {
        resetForm();
        onClose();
    };

    const handleNameChange = (e) => {
        const val = e.target.value;
        setName(val);
        if (!keyEdited) {
            setKey(generateProjectKey(val));
        }
    };

    const handleKeyChange = (e) => {
        setKeyEdited(true);
        setKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFieldErrors({});
        setServerError('');

        const parsed = projectSchema.safeParse({
            name,
            key,
            description: description.trim() || undefined,
            leadId: leadId || undefined,
        });

        if (!parsed.success) {
            const errs = {};
            for (const issue of parsed.error.issues) {
                const k = issue.path[0];
                if (k && !errs[k]) errs[k] = issue.message;
            }
            setFieldErrors(errs);
            return;
        }

        try {
            const created = await createMutation.mutateAsync(parsed.data);
            toast.success(`Project ${created.key} created`);
            onCreated?.(created);
            handleClose();
        } catch (err) {
            setServerError(
                err?.response?.data?.message || 'Failed to create project'
            );
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            title="New project"
            description="Create a TaskFlow project board with a unique 2–5 letter issue key."
            footer={
                <>
                    <Button variant="secondary" onClick={handleClose}>
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        form="new-project-form"
                        variant="primary"
                        loading={createMutation.isPending}
                    >
                        Create project
                    </Button>
                </>
            }
        >
            <form id="new-project-form" onSubmit={handleSubmit} className="space-y-4">
                {serverError && (
                    <div
                        role="alert"
                        aria-live="polite"
                        className="rounded-row border border-pill-coral-text/30 bg-pill-coral-bg text-pill-coral-text px-3 py-2 text-sm font-medium"
                    >
                        {serverError}
                    </div>
                )}

                <Input
                    label="Project name"
                    value={name}
                    onChange={handleNameChange}
                    placeholder="e.g. Website Revamp"
                    error={fieldErrors.name}
                    required
                />

                <Input
                    label="Project key"
                    value={key}
                    onChange={handleKeyChange}
                    placeholder="WR"
                    helperText="2–5 uppercase letters used for task IDs (e.g. WR-142)."
                    error={fieldErrors.key}
                    required
                />

                <Input
                    label="Description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Optional scope or team goals"
                    error={fieldErrors.description}
                />

                <Select
                    label="Project lead"
                    value={leadId}
                    onChange={(e) => setLeadId(e.target.value)}
                    options={[
                        { value: '', label: 'Unassigned' },
                        ...orgUsers.map((u) => ({
                            value: u._id,
                            label: u.name || u.email,
                        })),
                    ]}
                />
            </form>
        </Modal>
    );
}

export default NewProjectModal;
