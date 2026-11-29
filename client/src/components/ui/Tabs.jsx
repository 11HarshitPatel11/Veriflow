import React from 'react';

/**
 * Accessible Tabs component.
 *
 * @param {object} props
 * @param {Array<{ id: string, label: string, count?: number|string, icon?: React.ReactNode }>} props.tabs
 * @param {string} props.activeTab
 * @param {(tabId: string) => void} props.onChange
 * @param {string} [props.className]
 */
export function Tabs({
    tabs = [],
    activeTab,
    onChange,
    className = '',
}) {
    return (
        <div
            role="tablist"
            className={`flex items-center gap-1 border-b border-line w-full overflow-x-auto scrollbar-none ${className}`}
        >
            {tabs.map(tab => {
                const isActive = tab.id === activeTab;
                return (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => onChange?.(tab.id)}
                        className={`
                            relative inline-flex items-center gap-2 py-3 px-4 text-body font-medium
                            border-b-2 -mb-[2px] transition-all duration-hover ease-veriflow select-none
                            focus:outline-none focus-visible:text-ink
                            ${isActive
                                ? 'border-brand text-brand font-semibold'
                                : 'border-transparent text-muted hover:text-ink hover:border-line'
                            }
                        `}
                    >
                        {tab.icon && <span className="inline-flex shrink-0">{tab.icon}</span>}
                        <span>{tab.label}</span>
                        {tab.count !== undefined && (
                            <span
                                className={`
                                    px-1.5 py-0.5 text-eyebrow rounded-full font-bold
                                    ${isActive
                                        ? 'bg-pill-blue-bg text-pill-blue-text'
                                        : 'bg-hover text-muted'
                                    }
                                `}
                            >
                                {tab.count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}

export default Tabs;
