import React, { useState } from 'react';
import {
    Button,
    IconButton,
    Input,
    Textarea,
    Select,
    Checkbox,
    Switch,
    SegmentedControl,
    Tabs,
    Pill,
    Avatar,
    AvatarStack,
    Tooltip,
    Dropdown,
    Modal,
    Card,
    PanelHeader,
    ListRow,
    ProgressBar,
    Skeleton,
    EmptyState,
    ErrorState,
    Spinner,
    ThemeToggle,
    Icon,
} from '../../components/ui';
import {
    Check,
    AlertCircle,
    ArrowRight,
    Search,
    Mail,
    Bell,
    Settings,
    User,
    LogOut,
    Plus,
    FileText,
    Calendar as CalendarIcon,
    Flame,
} from 'lucide-react';
import { useTheme } from '../../context/themeContextDef';

export function DesignPlayground() {
    const { theme, toggleTheme, isDark } = useTheme();

    // State for interactive component demonstrations
    const [segmentVal, setSegmentVal] = useState('all');
    const [activeTab, setActiveTab] = useState('overview');
    const [switchVal, setSwitchVal] = useState(true);
    const [checkboxVal, setCheckboxVal] = useState(true);
    const [inputValue, setInputValue] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [progressVal, setProgressVal] = useState(65);

    const menuItems = [
        { id: '1', label: 'View Profile', icon: <User className="w-4 h-4" /> },
        { id: '2', label: 'Preferences', icon: <Settings className="w-4 h-4" /> },
        { id: '3', label: 'Sign Out', icon: <LogOut className="w-4 h-4" />, danger: true },
    ];

    const stackAvatars = [
        { id: '1', name: 'Alice Chen', illustratedVariant: 1 },
        { id: '2', name: 'Bob Smith', illustratedVariant: 2 },
        { id: '3', name: 'Carla Diaz', illustratedVariant: 3 },
        { id: '4', name: 'David Kim', illustratedVariant: 4 },
        { id: '5', name: 'Elena Rostova' },
        { id: '6', name: 'Frank Wright' },
    ];

    return (
        <div className="min-h-screen bg-sheet text-ink p-6 md:p-10 flex flex-col items-center">
            <div className="w-full max-w-6xl space-y-10">

                {/* Topbar / Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 p-6 bg-card border border-line rounded-sheet">
                    <div>
                        <div className="text-eyebrow font-bold uppercase tracking-[0.12em] text-brand">
                            Veriflow Design System
                        </div>
                        <h1 className="text-hero md:text-title font-bold text-ink mt-1">
                            Component & Token Catalog
                        </h1>
                        <p className="text-meta text-muted mt-1">
                            Active Theme: <span className="font-semibold text-ink uppercase">{theme}</span> (data-theme="{theme}")
                        </p>
                    </div>
                    <div className="flex items-center gap-4">
                        <ThemeToggle />
                        <Button variant="secondary" size="sm" onClick={toggleTheme}>
                            Toggle to {isDark ? 'Light' : 'Dark'}
                        </Button>
                    </div>
                </div>

                {/* Section 1: Color Tokens */}
                <Card>
                    <PanelHeader title="1. Color Tokens & Contrast Ratios" meta={<Pill variant="approval">WCAG AA ≥ 4.5:1</Pill>} />
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                        <div className="p-3 rounded-control bg-frame border border-line text-center">
                            <div className="text-meta font-bold text-white">Frame</div>
                            <div className="text-[11px] text-brand-tint font-mono mt-1">--color-frame</div>
                        </div>
                        <div className="p-3 rounded-control bg-sheet border border-line text-center">
                            <div className="text-meta font-bold text-ink">Sheet</div>
                            <div className="text-[11px] text-muted font-mono mt-1">--color-sheet</div>
                        </div>
                        <div className="p-3 rounded-control bg-card border border-line text-center">
                            <div className="text-meta font-bold text-ink">Card</div>
                            <div className="text-[11px] text-muted font-mono mt-1">--color-card</div>
                        </div>
                        <div className="p-3 rounded-control bg-hover border border-line text-center">
                            <div className="text-meta font-bold text-ink">Hover</div>
                            <div className="text-[11px] text-muted font-mono mt-1">--color-hover</div>
                        </div>
                        <div className="p-3 rounded-control bg-brand text-white text-center">
                            <div className="text-meta font-bold">Brand Blue</div>
                            <div className="text-[11px] opacity-80 font-mono mt-1">#2A66FF</div>
                        </div>
                        <div className="p-3 rounded-control bg-coral text-[#121826] text-center">
                            <div className="text-meta font-bold">Coral</div>
                            <div className="text-[11px] opacity-80 font-mono mt-1">#FF7A6B</div>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t border-line">
                        <Pill variant="approval" icon={<Check className="w-3.5 h-3.5" />}>Approved / Verified</Pill>
                        <Pill variant="blocked" icon={<AlertCircle className="w-3.5 h-3.5" />}>Blocked / Over-Capacity</Pill>
                        <Pill variant="neutral">Neutral Status</Pill>
                    </div>
                </Card>

                {/* Section 2: Typography Scale */}
                <Card>
                    <PanelHeader title="2. Typography Scale (Tabular Numerals)" />
                    <div className="space-y-6">
                        <div className="flex flex-col md:flex-row md:items-baseline justify-between border-b border-line pb-4">
                            <span className="text-eyebrow text-muted">Display Numeral (112px / 84px mobile):</span>
                            <div className="text-display-mobile md:text-display font-extrabold text-brand tabular-nums tracking-tight">
                                48,290
                            </div>
                        </div>
                        <div className="flex flex-col md:flex-row md:items-baseline justify-between border-b border-line pb-4">
                            <span className="text-eyebrow text-muted">Page Title (44px / 34px mobile):</span>
                            <div className="text-title-mobile md:text-title font-bold text-ink">
                                Operations Overview
                            </div>
                        </div>
                        <div className="flex flex-col md:flex-row md:items-baseline justify-between border-b border-line pb-4">
                            <span className="text-eyebrow text-muted">Hero Heading (26px):</span>
                            <div className="text-hero font-semibold text-ink">
                                14 Items require your executive review
                            </div>
                        </div>
                        <div className="flex flex-col md:flex-row md:items-baseline justify-between border-b border-line pb-4">
                            <span className="text-eyebrow text-muted">Item Title (15px bold):</span>
                            <div className="text-item font-semibold text-ink">
                                Q4 Infrastructure Expansion Budget Signoff
                            </div>
                        </div>
                        <div className="flex flex-col md:flex-row md:items-baseline justify-between border-b border-line pb-4">
                            <span className="text-eyebrow text-muted">Body Text (14px):</span>
                            <div className="text-body text-ink max-w-xl">
                                Standard enterprise body text used across forms, descriptions, and workflow approval commentary.
                            </div>
                        </div>
                        <div className="flex flex-col md:flex-row md:items-baseline justify-between border-b border-line pb-4">
                            <span className="text-eyebrow text-muted">Meta Text (13px):</span>
                            <div className="text-meta text-muted">
                                Submitted on 2026-11-29 14:32 UTC by Harshit Patel
                            </div>
                        </div>
                        <div className="flex flex-col md:flex-row md:items-baseline justify-between">
                            <span className="text-eyebrow text-muted">Uppercase Label (12px bold, 0.12em):</span>
                            <div className="text-eyebrow font-bold uppercase tracking-[0.12em] text-brand">
                                PENDING APPROVAL • STAGE 2 OF 3
                            </div>
                        </div>
                    </div>
                </Card>

                {/* Section 3: Buttons & IconButtons */}
                <Card>
                    <PanelHeader title="3. Buttons (All Variants, Sizes & States)" />
                    <div className="space-y-6">
                        {/* Variants */}
                        <div>
                            <div className="text-meta text-muted mb-2 font-medium">Variants:</div>
                            <div className="flex flex-wrap items-center gap-3">
                                <Button variant="primary">Primary Blue</Button>
                                <Button variant="secondary">Secondary Outline</Button>
                                <Button variant="ghost">Ghost Button</Button>
                                <Button variant="hero-inverse">Hero Inverse</Button>
                                <Button variant="danger">Danger Action</Button>
                            </div>
                        </div>

                        {/* Sizes */}
                        <div>
                            <div className="text-meta text-muted mb-2 font-medium">Control Heights (36px, 40px, 44px):</div>
                            <div className="flex flex-wrap items-center gap-3">
                                <Button size="sm">Small (36px)</Button>
                                <Button size="md">Medium (40px)</Button>
                                <Button size="lg">Large / Primary (44px)</Button>
                            </div>
                        </div>

                        {/* Interactive States */}
                        <div>
                            <div className="text-meta text-muted mb-2 font-medium">States:</div>
                            <div className="flex flex-wrap items-center gap-3">
                                <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />}>With Left Icon</Button>
                                <Button variant="secondary" rightIcon={<ArrowRight className="w-4 h-4" />}>With Right Icon</Button>
                                <Button variant="primary" loading>Loading State</Button>
                                <Button variant="secondary" disabled>Disabled State</Button>
                                <Button variant="secondary" error>Error State</Button>
                            </div>
                        </div>

                        {/* IconButtons */}
                        <div>
                            <div className="text-meta text-muted mb-2 font-medium">IconButtons:</div>
                            <div className="flex flex-wrap items-center gap-3">
                                <IconButton icon={<Bell className="w-4 h-4" strokeWidth={1.75} />} aria-label="Notifications" variant="ghost" />
                                <IconButton icon={<Search className="w-4 h-4" strokeWidth={1.75} />} aria-label="Search" variant="secondary" />
                                <IconButton icon={<Plus className="w-4 h-4" strokeWidth={1.75} />} aria-label="Add" variant="primary" />
                                <IconButton icon={<Flame className="w-4 h-4" strokeWidth={1.75} />} aria-label="Danger" variant="danger" />
                                <IconButton icon={<Bell className="w-4 h-4" strokeWidth={1.75} />} aria-label="Loading" loading />
                                <IconButton icon={<Bell className="w-4 h-4" strokeWidth={1.75} />} aria-label="Disabled" disabled />
                            </div>
                        </div>
                    </div>
                </Card>

                {/* Section 4: Form Controls */}
                <Card>
                    <PanelHeader title="4. Form Controls (Inputs, Selects, Checkboxes, Switches)" />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Input
                            label="Standard Input"
                            placeholder="Enter workflow title..."
                            leftIcon={<Search className="w-4 h-4" />}
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            helperText="Strict 40px height with rounded-row 12px"
                        />

                        <Input
                            label="Input With Error State"
                            defaultValue="invalid_input_value"
                            error="This field is required and must follow canonical format."
                        />

                        <Select
                            label="Workflow Type Select"
                            options={[
                                { value: 'approval', label: 'Sequential Approval (Blue)' },
                                { value: 'incident', label: 'Incident Triage (Coral)' },
                                { value: 'access', label: 'Access Request (Neutral)' },
                            ]}
                        />

                        <div className="space-y-4">
                            <label className="text-meta font-medium text-ink block">Interactive Toggles</label>
                            <div className="flex flex-col gap-3">
                                <Checkbox
                                    checked={checkboxVal}
                                    onChange={setCheckboxVal}
                                    label="Require multi-signature approval"
                                    description="Dispatches email actions to all designated tier approvers"
                                />
                                <Switch
                                    checked={switchVal}
                                    onChange={setSwitchVal}
                                    label="Real-time incident notifications"
                                    description="WebSocket pushes enabled for urgent security events"
                                />
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <Textarea
                                label="Multi-line Commentary"
                                placeholder="Add optional justification or context for this decision..."
                                rows={3}
                            />
                        </div>
                    </div>
                </Card>

                {/* Section 5: SegmentedControl & Tabs */}
                <Card>
                    <PanelHeader title="5. SegmentedControl & Navigation Tabs" />
                    <div className="space-y-6">
                        <div>
                            <div className="text-meta text-muted mb-2 font-medium">SegmentedControl (Keyboard Nav: Left/Right, Home/End):</div>
                            <SegmentedControl
                                value={segmentVal}
                                onChange={setSegmentVal}
                                options={[
                                    { value: 'all', label: 'All Operations' },
                                    { value: 'pending', label: 'Needs You (4)' },
                                    { value: 'approved', label: 'Approved' },
                                    { value: 'blocked', label: 'Blocked' },
                                ]}
                            />
                        </div>

                        <div>
                            <div className="text-meta text-muted mb-2 font-medium">Tabs:</div>
                            <Tabs
                                activeTab={activeTab}
                                onChange={setActiveTab}
                                tabs={[
                                    { id: 'overview', label: 'Overview', icon: <FileText className="w-4 h-4" /> },
                                    { id: 'calendar', label: 'Calendar', count: 3, icon: <CalendarIcon className="w-4 h-4" /> },
                                    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
                                ]}
                            />
                        </div>
                    </div>
                </Card>

                {/* Section 6: Avatars & Illustrated Avatars */}
                <Card>
                    <PanelHeader title="6. Avatars (Initials & 4 Illustrated Defaults)" />
                    <div className="space-y-6">
                        <div>
                            <div className="text-meta text-muted mb-2 font-medium">4 Illustrated Default Avatars:</div>
                            <div className="flex items-center gap-4">
                                <Avatar illustratedVariant={1} size="lg" />
                                <Avatar illustratedVariant={2} size="lg" />
                                <Avatar illustratedVariant={3} size="lg" />
                                <Avatar illustratedVariant={4} size="lg" />
                                <Avatar name="Harshit Patel" size="lg" />
                            </div>
                        </div>

                        <div>
                            <div className="text-meta text-muted mb-2 font-medium">AvatarStack:</div>
                            <AvatarStack avatars={stackAvatars} max={4} size="md" />
                        </div>
                    </div>
                </Card>

                {/* Section 7: Popovers, Menus, Tooltips & Modals */}
                <Card>
                    <PanelHeader title="7. Overlays (Tooltip, Dropdown Menu, Modal Focus Trap)" />
                    <div className="flex flex-wrap items-center gap-4">
                        <Tooltip content="WCAG compliant tooltip with 160ms ease transition">
                            <Button variant="secondary">Hover or Focus For Tooltip</Button>
                        </Tooltip>

                        <Dropdown
                            trigger={<Button variant="secondary">Open Dropdown Menu</Button>}
                            items={menuItems}
                        />

                        <Button variant="primary" onClick={() => setIsModalOpen(true)}>
                            Open Modal (Focus Trap Test)
                        </Button>
                    </div>

                    <Modal
                        isOpen={isModalOpen}
                        onClose={() => setIsModalOpen(false)}
                        title="Confirm Approval Transition"
                        description="This action will advance the workflow to Level 2 and dispatch reminder emails."
                        footer={
                            <>
                                <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
                                    Cancel
                                </Button>
                                <Button variant="primary" onClick={() => setIsModalOpen(false)}>
                                    Confirm & Advance
                                </Button>
                            </>
                        }
                    >
                        <p className="text-body text-ink">
                            Focus is trapped within this dialog. Pressing <kbd className="px-1.5 py-0.5 rounded-sm bg-frame border border-line text-meta font-mono">Tab</kbd> cycles
                            between close button, cancel, and confirm. Pressing <kbd className="px-1.5 py-0.5 rounded-sm bg-frame border border-line text-meta font-mono">Esc</kbd> closes the modal and returns focus to the trigger.
                        </p>
                    </Modal>
                </Card>

                {/* Section 8: Lists, Rows & Progress */}
                <Card>
                    <PanelHeader title="8. ListRows & ProgressBar" meta={<span className="text-meta text-muted">16px row padding</span>} />
                    <div className="space-y-4">
                        <ProgressBar value={progressVal} label="Sprint Operational Capacity" />
                        <div className="flex gap-2">
                            <Button size="sm" variant="secondary" onClick={() => setProgressVal(Math.max(0, progressVal - 15))}>-15%</Button>
                            <Button size="sm" variant="secondary" onClick={() => setProgressVal(Math.min(100, progressVal + 15))}>+15%</Button>
                        </div>

                        <div className="border border-line rounded-row divide-y divide-line overflow-hidden mt-4">
                            <ListRow>
                                <div className="flex items-center gap-3">
                                    <Avatar illustratedVariant={1} size="sm" />
                                    <div>
                                        <div className="text-item font-semibold text-ink">Production Cluster Auto-Scaling Policy</div>
                                        <div className="text-meta text-muted">Requested by DevOps Engineering</div>
                                    </div>
                                </div>
                                <Pill variant="approval">Approved</Pill>
                            </ListRow>

                            <ListRow>
                                <div className="flex items-center gap-3">
                                    <Avatar illustratedVariant={2} size="sm" />
                                    <div>
                                        <div className="text-item font-semibold text-ink">Critical Security Vulnerability Patch CVE-2026-9912</div>
                                        <div className="text-meta text-muted">Awaiting Tier-3 Authorization</div>
                                    </div>
                                </div>
                                <Pill variant="blocked">Action Required</Pill>
                            </ListRow>
                        </div>
                    </div>
                </Card>

                {/* Section 9: Skeletons & Empty / Error States */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card>
                        <PanelHeader title="9a. Skeleton Shimmer Loading" />
                        <div className="space-y-3">
                            <Skeleton variant="card" height={80} />
                            <Skeleton variant="row" />
                            <Skeleton variant="row" />
                            <Skeleton variant="text" />
                        </div>
                    </Card>

                    <Card>
                        <PanelHeader title="9b. Empty & Error States" />
                        <div className="space-y-4">
                            <EmptyState
                                title="No pending decisions"
                                description="You are fully caught up with all assigned approvals and incidents."
                                actionLabel="Browse Completed Workflows"
                                onAction={() => {}}
                            />
                            <ErrorState
                                title="Connection interrupted"
                                message="Failed to synchronize with Veriflow WebSocket cluster."
                                retryLabel="Reconnect"
                                onRetry={() => {}}
                            />
                        </div>
                    </Card>
                </div>

            </div>
        </div>
    );
}

export default DesignPlayground;
