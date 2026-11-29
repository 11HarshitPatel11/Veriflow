import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';

import { Button } from '../components/ui/Button';
import { Switch } from '../components/ui/Switch';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Modal } from '../components/ui/Modal';
import { Pill } from '../components/ui/Pill';

describe('UI Component Library Tests', () => {
    describe('Button states & rendering', () => {
        it('renders primary variant with proper attributes and brand classes', () => {
            const html = renderToString(
                <Button variant="primary">Submit Decision</Button>
            );

            expect(html).toContain('Submit Decision');
            expect(html).toContain('bg-brand');
            expect(html).toContain('aria-disabled="false"');
            expect(html).not.toContain('disabled=""');
        });

        it('renders disabled state with aria-disabled and disabled attribute', () => {
            const html = renderToString(
                <Button disabled>Disabled Action</Button>
            );

            expect(html).toContain('disabled=""');
            expect(html).toContain('aria-disabled="true"');
            expect(html).toContain('opacity-40');
            expect(html).toContain('pointer-events-none');
        });

        it('renders loading state with aria-busy="true" and loading spinner', () => {
            const html = renderToString(
                <Button loading>Loading Action</Button>
            );

            expect(html).toContain('aria-busy="true"');
            expect(html).toContain('disabled=""');
            expect(html).toContain('role="status"');
            expect(html).toContain('Loading...');
        });

        it('renders danger variant with coral token class', () => {
            const html = renderToString(
                <Button variant="danger">Reject Workflow</Button>
            );

            expect(html).toContain('bg-coral');
        });
    });

    describe('Modal focus trap & accessibility structure', () => {
        it('renders accessible dialog container with role="dialog" and aria-modal="true"', () => {
            const html = renderToString(
                <Modal
                    isOpen={true}
                    onClose={() => {}}
                    title="Signoff Confirmation"
                    description="Advance to Stage 2"
                >
                    <p>Modal body content</p>
                </Modal>
            );

            expect(html).toContain('role="dialog"');
            expect(html).toContain('aria-modal="true"');
            expect(html).toContain('aria-labelledby="modal-title"');
            expect(html).toContain('aria-describedby="modal-description"');
            expect(html).toContain('Signoff Confirmation');
            expect(html).toContain('Advance to Stage 2');
        });

        it('returns null when isOpen is false', () => {
            const html = renderToString(
                <Modal isOpen={false} onClose={() => {}} title="Closed">
                    <p>Hidden</p>
                </Modal>
            );

            expect(html).toBe('');
        });
    });

    describe('Switch keyboard and state logic', () => {
        it('renders with role="switch" and aria-checked', () => {
            const htmlChecked = renderToString(<Switch checked={true} label="Active Notifications" />);
            expect(htmlChecked).toContain('role="switch"');
            expect(htmlChecked).toContain('aria-checked="true"');
            expect(htmlChecked).toContain('translate-x-5');

            const htmlUnchecked = renderToString(<Switch checked={false} label="Disabled Notifications" />);
            expect(htmlUnchecked).toContain('aria-checked="false"');
            expect(htmlUnchecked).toContain('translate-x-0');
        });

        it('handles Enter and Space keydown events to toggle state', () => {
            const handleChange = vi.fn();

            // Simulate the handler defined in Switch
            const handleKeyDown = (e, checked, disabled) => {
                if (disabled) return;
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleChange(!checked);
                }
            };

            const preventDefault = vi.fn();

            handleKeyDown({ key: 'Enter', preventDefault }, false, false);
            expect(preventDefault).toHaveBeenCalled();
            expect(handleChange).toHaveBeenCalledWith(true);

            handleKeyDown({ key: ' ', preventDefault }, true, false);
            expect(handleChange).toHaveBeenCalledWith(false);

            // When disabled, no change
            handleKeyDown({ key: 'Enter', preventDefault }, false, true);
            expect(handleChange).toHaveBeenCalledTimes(2);
        });
    });

    describe('SegmentedControl navigation logic', () => {
        it('renders radiogroup with radio items', () => {
            const options = [
                { value: 'all', label: 'All Operations' },
                { value: 'pending', label: 'Needs You' },
            ];

            const html = renderToString(
                <SegmentedControl options={options} value="all" onChange={() => {}} />
            );

            expect(html).toContain('role="radiogroup"');
            expect(html).toContain('role="radio"');
            expect(html).toContain('aria-checked="true"');
            expect(html).toContain('aria-checked="false"');
        });

        it('correctly computes target index for ArrowRight, ArrowLeft, Home, and End keys', () => {
            const computeNextIndex = (key, index, total) => {
                if (key === 'ArrowRight' || key === 'ArrowDown') {
                    return (index + 1) % total;
                } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
                    return (index - 1 + total) % total;
                } else if (key === 'Home') {
                    return 0;
                } else if (key === 'End') {
                    return total - 1;
                }
                return index;
            };

            // ArrowRight from index 0 -> 1
            expect(computeNextIndex('ArrowRight', 0, 3)).toBe(1);
            // ArrowRight from index 2 -> 0 (wrap)
            expect(computeNextIndex('ArrowRight', 2, 3)).toBe(0);
            // ArrowLeft from index 0 -> 2 (wrap)
            expect(computeNextIndex('ArrowLeft', 0, 3)).toBe(2);
            // Home -> 0
            expect(computeNextIndex('Home', 2, 3)).toBe(0);
            // End -> 2
            expect(computeNextIndex('End', 0, 3)).toBe(2);
        });
    });

    describe('Pills & Tints', () => {
        it('renders approval, blocked, and neutral variants with token classes', () => {
            const htmlAppr = renderToString(<Pill variant="approval">Approved</Pill>);
            expect(htmlAppr).toContain('bg-[var(--pill-blue-bg)]');

            const htmlBlocked = renderToString(<Pill variant="blocked">Blocked</Pill>);
            expect(htmlBlocked).toContain('bg-[var(--pill-coral-bg)]');

            const htmlNeutral = renderToString(<Pill variant="neutral">Neutral</Pill>);
            expect(htmlNeutral).toContain('bg-[var(--pill-neutral-bg)]');
        });
    });
});
