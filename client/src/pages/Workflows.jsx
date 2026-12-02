import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { Link, useSearchParams } from 'react-router-dom';
import {
    Search,
    Filter,
    Plus,
    FileCheck,
    AlertCircle,
    ChevronRight,
} from 'lucide-react';
import { Pill, Button, Avatar } from '../components/ui';

const Workflows = () => {
    const [searchParams] = useSearchParams();
    const queryTerm = searchParams.get('search') || '';
    const [filter, setFilter] = useState('ALL');
    const [searchTerm, setSearchTerm] = useState(queryTerm);
    const [prevQueryTerm, setPrevQueryTerm] = useState(queryTerm);

    if (prevQueryTerm !== queryTerm) {
        setPrevQueryTerm(queryTerm);
        setSearchTerm(queryTerm);
    }

    const { data: workflows, isLoading } = useQuery({
        queryKey: ['workflows'],
        queryFn: async () => {
            const { data } = await api.get('/workflows');
            return data;
        }
    });

    const filteredWorkflows = workflows?.filter(w => {
        const matchesFilter = filter === 'ALL' || w.type === filter || w.status === filter;
        const matchesSearch = w.title.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesFilter && matchesSearch;
    }) || [];

    if (isLoading) {
        return (
            <div className="space-y-6">
                <div className="h-10 w-full bg-hover rounded-control animate-pulse" />
                {[1, 2, 3, 4, 5].map(i => (
                    <div key={i} className="h-20 bg-card border border-line rounded-card animate-pulse" />
                ))}
            </div>
        );
    }

    const getStatusVariant = (status) => {
        if (status === 'APPROVED' || status === 'RESOLVED') return 'approval';
        if (status === 'REJECTED') return 'blocked';
        return 'neutral';
    };

    return (
        <div className="space-y-7 text-ink">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <div className="text-[12px] font-bold tracking-[0.12em] uppercase text-muted">
                        Operations
                    </div>
                    <h1 className="mt-[6px] text-title max-[860px]:text-title-mobile font-bold tracking-[-0.035em] leading-[1] text-ink">
                        Workflows
                    </h1>
                </div>
                <Link to="/workflows/create" className="w-full md:w-auto no-underline">
                    <Button variant="primary" size="md" leftIcon={<Plus className="w-4 h-4" />} className="w-full md:w-auto">
                        New Workflow
                    </Button>
                </Link>
            </div>

            <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-muted" strokeWidth={1.75} />
                    <input
                        type="text"
                        placeholder="Search by title..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full h-[40px] bg-card border border-line rounded-control pl-10 pr-4 text-ink placeholder:text-muted outline-none focus:border-brand transition-colors"
                    />
                </div>
                <div className="flex flex-wrap gap-2">
                    {['ALL', 'APPROVAL', 'INCIDENT'].map(f => (
                        <button
                            key={f}
                            type="button"
                            onClick={() => setFilter(f)}
                            className={`h-[40px] px-4 rounded-control font-bold text-[13px] transition-colors border cursor-pointer ${
                                filter === f
                                    ? 'bg-brand border-brand text-white'
                                    : 'bg-card border-btn-border text-ink hover:border-brand hover:text-btn-hover-text hover:bg-btn-hover-bg'
                            }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>
            </div>

            <div className="bg-card border border-line rounded-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-line bg-hover/50">
                                <th className="px-6 py-4 text-[12px] font-bold text-muted uppercase tracking-[0.12em]">Workflow</th>
                                <th className="px-6 py-4 text-[12px] font-bold text-muted uppercase tracking-[0.12em]">Type</th>
                                <th className="px-6 py-4 text-[12px] font-bold text-muted uppercase tracking-[0.12em]">Creator</th>
                                <th className="px-6 py-4 text-[12px] font-bold text-muted uppercase tracking-[0.12em]">Date</th>
                                <th className="px-6 py-4 text-[12px] font-bold text-muted uppercase tracking-[0.12em]">Status</th>
                                <th className="px-6 py-4"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                            {filteredWorkflows.map((workflow) => (
                                <tr key={workflow._id} className="hover:bg-hover transition-colors group">
                                    <td className="px-6 py-4">
                                        <Link to={`/workflows/${workflow._id}`} className="block no-underline">
                                            <span className="text-ink font-bold text-[15px] group-hover:text-brand transition-colors">{workflow.title}</span>
                                            <span className="block text-[13px] text-muted mt-0.5 line-clamp-1">{workflow.description}</span>
                                        </Link>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            {workflow.type === 'APPROVAL' ? (
                                                <FileCheck className="w-4 h-4 text-brand" />
                                            ) : (
                                                <AlertCircle className="w-4 h-4 text-coral" />
                                            )}
                                            <span className="text-[13px] text-ink font-medium">{workflow.type}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <Avatar name={workflow.createdBy?.name || 'User'} size="xs" />
                                            <span className="text-[13px] text-ink">{workflow.createdBy?.name || 'User'}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-[13px] text-muted">
                                        {new Date(workflow.createdAt).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4">
                                        <Pill variant={getStatusVariant(workflow.status)}>
                                            {workflow.status}
                                        </Pill>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <Link to={`/workflows/${workflow._id}`} className="p-2 text-muted hover:text-ink transition-colors inline-block">
                                            <ChevronRight className="w-5 h-5" />
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {filteredWorkflows.length === 0 && (
                    <div className="py-20 flex flex-col items-center justify-center text-muted">
                        <Filter className="w-12 h-12 mb-4 opacity-20" />
                        <p className="font-medium">No workflows found matching your criteria.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Workflows;
