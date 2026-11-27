import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import useAuthStore from '../store/authStore';
import { toast } from 'react-hot-toast';
import { GitBranch, CheckCircle, XCircle, AlertCircle } from 'lucide-react';

const Join = () => {
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token');
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user, token: authToken, checkAuth, setOrg } = useAuthStore();
    
    const [loading, setLoading] = useState(true);
    const [inviteData, setInviteData] = useState(null);
    const [error, setError] = useState('');
    const [accepting, setAccepting] = useState(false);

    useEffect(() => {
        const validateToken = async () => {
            if (!token) {
                setError('No invitation token provided');
                setLoading(false);
                return;
            }

            try {
                const { data } = await api.get(`/invites/${token}/validate`);
                setInviteData(data.data);
            } catch (err) {
                setError(err.response?.data?.message || 'Invalid or expired invitation link');
            } finally {
                setLoading(false);
            }
        };

        validateToken();
    }, [token]);

    const handleAccept = async () => {
        if (!authToken) {
            // Need to login or register first
            toast.error('Please log in or create an account to accept this invite');
            // Store intent
            localStorage.setItem('pendingInviteToken', token);
            navigate('/login');
            return;
        }

        if (user.email.toLowerCase() !== inviteData.email.toLowerCase()) {
            toast.error(`Please log in with ${inviteData.email} to accept this invite.`);
            return;
        }

        setAccepting(true);
        try {
            const { data } = await api.post('/invites/accept', { token });
            const acceptedOrgId = data?.data?.orgId?._id || data?.data?.orgId || inviteData?.orgId?._id || inviteData?.orgId;
            if (acceptedOrgId) {
                setOrg(acceptedOrgId.toString());
            }
            queryClient.clear();
            toast.success('Successfully joined the organization!');
            localStorage.removeItem('pendingInviteToken');
            await checkAuth(); // refresh user data
            navigate('/');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to accept invitation');
        } finally {
            setAccepting(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500 mb-4"></div>
                <p className="text-slate-400">Validating invitation...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
                <div className="glass-card max-w-md w-full text-center space-y-6">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto">
                        <XCircle className="w-8 h-8 text-red-500" />
                    </div>
                    <h2 className="text-2xl font-bold text-white">Invalid Invitation</h2>
                    <p className="text-slate-400">{error}</p>
                    <Link to="/" className="inline-block bg-slate-800 text-white px-6 py-2 rounded-xl font-medium hover:bg-slate-700 transition-colors">
                        Go to Home
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 animate-fade-in relative overflow-hidden">
            {/* Background elements */}
            <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary-500/10 rounded-full blur-[100px] pointer-events-none"></div>
            <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-[100px] pointer-events-none"></div>

            <div className="glass-card max-w-md w-full z-10 space-y-8 p-8 relative">
                <div className="text-center space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center mx-auto shadow-lg shadow-primary-500/30">
                        <GitBranch className="text-white w-8 h-8" />
                    </div>
                    <h1 className="text-3xl font-bold text-white">Join ORBIT</h1>
                    <p className="text-slate-400">You've been invited to join an organization.</p>
                </div>

                <div className="bg-slate-900/50 rounded-xl p-6 border border-white/5 space-y-4">
                    <div className="flex justify-between items-center border-b border-white/5 pb-4">
                        <span className="text-slate-400">Organization</span>
                        <span className="font-bold text-white text-lg">{inviteData.orgName}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-white/5 pb-4">
                        <span className="text-slate-400">Your Email</span>
                        <span className="text-white">{inviteData.email}</span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-slate-400">Role Assigned</span>
                        <span className="px-3 py-1 bg-primary-500/20 text-primary-400 rounded-full text-sm font-bold border border-primary-500/20">
                            {inviteData.role}
                        </span>
                    </div>
                </div>

                {!authToken ? (
                    <div className="space-y-4 pt-4 border-t border-white/10">
                        <div className="flex items-center gap-3 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
                            <AlertCircle className="text-yellow-500 w-6 h-6 flex-shrink-0" />
                            <p className="text-sm text-yellow-200">You need to log in or create an account with <strong>{inviteData.email}</strong> to accept this invitation.</p>
                        </div>
                        <div className="flex gap-4">
                            <button 
                                onClick={() => {
                                    localStorage.setItem('pendingInviteToken', token);
                                    navigate('/login');
                                }}
                                className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 text-white py-3 rounded-xl font-bold transition-all"
                            >
                                Log In
                            </button>
                            <button 
                                onClick={() => {
                                    localStorage.setItem('pendingInviteToken', token);
                                    navigate('/register', { state: { email: inviteData.email, orgName: inviteData.orgName }});
                                }}
                                className="flex-1 bg-primary-500 hover:bg-primary-600 text-white py-3 rounded-xl font-bold transition-all shadow-lg shadow-primary-500/20"
                            >
                                Sign Up
                            </button>
                        </div>
                    </div>
                ) : user.email.toLowerCase() !== inviteData.email.toLowerCase() ? (
                    <div className="space-y-4 pt-4 border-t border-white/10">
                        <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
                            <XCircle className="text-red-400 w-6 h-6 flex-shrink-0" />
                            <p className="text-sm text-red-200">You are logged in as <strong>{user.email}</strong>, which does not match the invited email.</p>
                        </div>
                        <button 
                            onClick={() => {
                                useAuthStore.getState().logout();
                                localStorage.setItem('pendingInviteToken', token);
                            }}
                            className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white py-3 rounded-xl font-bold transition-all"
                        >
                            Log out and switch account
                        </button>
                    </div>
                ) : (
                    <div className="pt-4 border-t border-white/10">
                        <button
                            onClick={handleAccept}
                            disabled={accepting}
                            className="w-full bg-primary-500 hover:bg-primary-600 text-white py-4 rounded-xl font-bold transition-all shadow-lg shadow-primary-500/20 text-lg flex justify-center items-center gap-2 disabled:opacity-50"
                        >
                            {accepting ? (
                                <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white"></div>
                            ) : (
                                <CheckCircle className="w-5 h-5" />
                            )}
                            {accepting ? 'Accepting...' : 'Accept Invitation'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Join;
