import { useState, useEffect } from 'react';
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
    MoreVertical
} from 'lucide-react';

const Workflows = () => {
    const [searchParams] = useSearchParams();
    const initialSearch = searchParams.get('search') || '';
    const [filter, setFilter] = useState('ALL');
    const [searchTerm, setSearchTerm] = useState(initialSearch);

    useEffect(() => {
        const queryTerm = searchParams.get('search');
        if (queryTerm !== null) {
            setSearchTerm(queryTerm);
        }
    }, [searchParams]);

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

    if (isLoading) return <div className="space-y-6">
        <div className="h-10 w-full glass rounded-xl"></div>
        {[1, 2, 3, 4, 5].map(i => <div key={i} className="h-20 glass rounded-xl"></div>)}
    </div>;

    const getStatusStyle = (status) => {
        switch (status) {
            case 'APPROVED':
            case 'RESOLVED': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
            case 'REJECTED': return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
            default: return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
        }
    };

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-bold text-white">Workflows</h1>
                    <p className="text-slate-400 mt-2">Manage all active and completed operations.</p>
                </div>
                <Link
                    to="/workflows/create"
                    className="w-full md:w-auto justify-center bg-primary-500 hover:bg-primary-600 text-white px-6 py-3 rounded-xl font-semibold transition-all shadow-lg shadow-primary-500/20 flex items-center gap-2"
                >
                    <Plus className="w-5 h-5" /> New Workflow
                </Link>
            </div>

            <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                    <input
                        type="text"
                        placeholder="Search by title..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 pl-12 pr-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                    />
                </div>
                <div className="flex flex-wrap gap-2">
                    {['ALL', 'APPROVAL', 'INCIDENT'].map(f => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`px-4 py-3 rounded-xl font-semibold text-sm transition-all border ${filter === f
                                    ? 'bg-primary-500/10 border-primary-500 text-primary-400'
                                    : 'bg-slate-900 border-white/10 text-slate-400 hover:bg-white/5'
                                }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>
            </div>

            <div className="glass-card overflow-hidden !p-0">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-white/5 bg-white/5">
                                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Workflow</th>
                                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Type</th>
                                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Creator</th>
                                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Date</th>
                                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Status</th>
                                <th className="px-6 py-4"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {filteredWorkflows.map((workflow) => (
                                <tr key={workflow._id} className="hover:bg-white/[0.02] bg-transparent transition-colors group">
                                    <td className="px-6 py-5">
                                        <Link to={`/workflows/${workflow._id}`} className="block">
                                            <span className="text-white font-bold group-hover:text-primary-400 transition-colors">{workflow.title}</span>
                                            <span className="block text-xs text-slate-500 mt-1 line-clamp-1">{workflow.description}</span>
                                        </Link>
                                    </td>
                                    <td className="px-6 py-5">
                                        <div className="flex items-center gap-2">
                                            {workflow.type === 'APPROVAL' ? <FileCheck className="w-4 h-4 text-primary-400" /> : <AlertCircle className="w-4 h-4 text-rose-400" />}
                                            <span className="text-sm text-slate-300 font-medium">{workflow.type}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-5">
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center text-[10px] text-white font-bold">
                                                {workflow.createdBy.name.charAt(0)}
                                            </div>
                                            <span className="text-sm text-slate-300">{workflow.createdBy.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-5 text-sm text-slate-500">
                                        {new Date(workflow.createdAt).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-5">
                                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${getStatusStyle(workflow.status)}`}>
                                            {workflow.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-5 text-right">
                                        <Link to={`/workflows/${workflow._id}`} className="p-2 text-slate-600 hover:text-white transition-colors inline-block">
                                            <ChevronRight className="w-5 h-5" />
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {filteredWorkflows.length === 0 && (
                    <div className="py-20 flex flex-col items-center justify-center text-slate-500">
                        <Filter className="w-12 h-12 mb-4 opacity-20" />
                        <p className="font-medium">No workflows found matching your criteria.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Workflows;
