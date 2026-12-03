import { useEffect, useRef, useState } from 'react';
import {
    Hash,
    Megaphone,
    Send,
    Users,
    Menu,
    X,
    Plus,
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'react-hot-toast';
import useAuthStore from '../store/authStore';
import useActiveOrg from '../hooks/useActiveOrg';
import useCommunicationStore from '../store/communicationStore';
import { initSocket, getSocket, disconnectSocket } from '../lib/socket';
import {
    Avatar,
    Button,
    EmptyState,
    ErrorState,
    Input,
    Modal,
    Pill,
    Skeleton,
} from '../components/ui';

export default function Communication() {
    const { token, user } = useAuthStore();
    const { isAdmin } = useActiveOrg();

    const {
        activeTab,
        setTab,
        activeItem,
        setActiveItem,
        channels,
        conversations,
        announcements,
        messages,
        unreadCounts,
        loadingLists,
        loadingMessages,
        error,
        fetchChannels,
        fetchConversations,
        fetchAnnouncements,
        fetchMessages,
        fetchDMMessages,
        sendMessage,
        addMessage,
        createAnnouncement,
        createChannel,
        createConversation,
    } = useCommunicationStore();

    const [msgInput, setMsgInput] = useState('');
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // Modal state
    const [showNewChannel, setShowNewChannel] = useState(false);
    const [newChannelName, setNewChannelName] = useState('');
    const [channelError, setChannelError] = useState('');
    const [creatingChannel, setCreatingChannel] = useState(false);

    const [showNewDM, setShowNewDM] = useState(false);
    const [dmUserId, setDmUserId] = useState('');
    const [dmError, setDmError] = useState('');
    const [creatingDM, setCreatingDM] = useState(false);

    const [showNewAnnouncement, setShowNewAnnouncement] = useState(false);
    const [annTitle, setAnnTitle] = useState('');
    const [annContent, setAnnContent] = useState('');
    const [annError, setAnnError] = useState('');
    const [creatingAnn, setCreatingAnn] = useState(false);

    const messagesEndRef = useRef(null);
    const currentUserId = user?._id || user?.id;

    useEffect(() => {
        if (token) {
            const socket = initSocket(token);
            socket.on('new_channel_message', (msg) => {
                const state = useCommunicationStore.getState();
                if (state.activeTab === 'channels' && state.activeItem === msg.channelId) {
                    addMessage(msg);
                }
            });
            socket.on('new_direct_message', (msg) => {
                const state = useCommunicationStore.getState();
                if (state.activeTab === 'dm' && state.activeItem === msg.conversationId) {
                    addMessage(msg);
                }
            });
        }
        return () => disconnectSocket();
    }, [token, addMessage]);

    useEffect(() => {
        fetchChannels();
        fetchConversations();
        fetchAnnouncements();
    }, [fetchChannels, fetchConversations, fetchAnnouncements]);

    useEffect(() => {
        if (activeItem) {
            if (activeTab === 'channels') {
                fetchMessages(activeItem);
                getSocket()?.emit('join_channel', activeItem);
            } else if (activeTab === 'dm') {
                fetchDMMessages(activeItem);
                getSocket()?.emit('join_conversation', activeItem);
            }
        }
    }, [activeItem, activeTab, fetchMessages, fetchDMMessages]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!msgInput.trim()) return;
        const text = msgInput.trim();
        setMsgInput('');
        try {
            await sendMessage(text);
        } catch (err) {
            setMsgInput(text);
            toast.error(err.response?.data?.message || 'Failed to send message');
        }
    };

    const handleCreateChannel = async (e) => {
        e.preventDefault();
        if (!newChannelName.trim()) {
            setChannelError('Channel name is required');
            return;
        }
        setCreatingChannel(true);
        setChannelError('');
        try {
            const channel = await createChannel(newChannelName.trim(), 'Team Channel', 'public');
            setShowNewChannel(false);
            setNewChannelName('');
            setTab('channels');
            setActiveItem(channel._id);
            toast.success(`#${channel.name} created`);
        } catch (err) {
            const msg = err.response?.data?.message || 'Error creating channel';
            setChannelError(msg);
            toast.error(msg);
        } finally {
            setCreatingChannel(false);
        }
    };

    const handleCreateDM = async (e) => {
        e.preventDefault();
        if (!dmUserId.trim()) {
            setDmError('User ID is required');
            return;
        }
        setCreatingDM(true);
        setDmError('');
        try {
            const conv = await createConversation(dmUserId.trim());
            setShowNewDM(false);
            setDmUserId('');
            setTab('dm');
            setActiveItem(conv._id);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to start conversation';
            setDmError(msg);
            toast.error(msg);
        } finally {
            setCreatingDM(false);
        }
    };

    const handleCreateAnnouncement = async (e) => {
        e.preventDefault();
        if (!annTitle.trim() || !annContent.trim()) {
            setAnnError('Title and message content are required');
            return;
        }
        setCreatingAnn(true);
        setAnnError('');
        try {
            await createAnnouncement(annTitle.trim(), annContent.trim(), 'normal');
            setShowNewAnnouncement(false);
            setAnnTitle('');
            setAnnContent('');
            toast.success('Announcement published');
        } catch (err) {
            const msg = err.response?.data?.message || 'Error posting announcement';
            setAnnError(msg);
            toast.error(msg);
        } finally {
            setCreatingAnn(false);
        }
    };

    const retryAll = () => {
        fetchChannels();
        fetchConversations();
        fetchAnnouncements();
    };

    const activeChannel = channels.find((c) => c._id === activeItem);
    const activeConv = conversations.find((c) => c._id === activeItem);
    const activeOtherUser = activeConv?.participants?.find((p) => p._id !== currentUserId);

    return (
        <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between gap-4">
                <div>
                    <h1 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] text-ink leading-tight">
                        Communication
                    </h1>
                    <p className="text-body text-muted mt-0.5">
                        Channels, direct messages, and organization announcements.
                    </p>
                </div>
                <button
                    type="button"
                    className="lg:hidden h-control-sm px-3 rounded-btn border border-line bg-card text-ink text-xs font-semibold inline-flex items-center gap-1.5"
                    onClick={() => setSidebarOpen(true)}
                >
                    <Menu className="w-4 h-4" aria-hidden="true" />
                    Channels
                </button>
            </div>

            <div className="flex h-[calc(100vh-220px)] min-h-[540px] rounded-card border border-line bg-card overflow-hidden relative">
                {sidebarOpen && (
                    <div
                        className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                        onClick={() => setSidebarOpen(false)}
                    />
                )}

                {/* Left Channels & DMs Sidebar */}
                <aside
                    className={`fixed lg:static inset-y-0 left-0 z-50 w-72 bg-sheet border-r border-line flex flex-col transform transition-transform duration-200 ${
                        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                    }`}
                >
                    <div className="h-14 px-4 flex items-center justify-between border-b border-line shrink-0">
                        <span className="text-sm font-bold text-ink">Workspace rooms</span>
                        <button
                            type="button"
                            className="lg:hidden p-1 text-muted hover:text-ink"
                            aria-label="Close room sidebar"
                            onClick={() => setSidebarOpen(false)}
                        >
                            <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto py-4 space-y-5 px-3">
                        {/* Announcements */}
                        <div className="space-y-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setTab('announcements');
                                    setSidebarOpen(false);
                                }}
                                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-row text-sm font-semibold transition-colors ${
                                    activeTab === 'announcements'
                                        ? 'bg-pill-blue-bg text-pill-blue-text'
                                        : 'text-ink hover:bg-hover'
                                }`}
                            >
                                <Megaphone className="w-4 h-4" aria-hidden="true" />
                                <span>Announcements</span>
                                {announcements.length > 0 && (
                                    <span className="ml-auto text-xs font-bold px-2 py-0.5 rounded-pill bg-hover text-ink">
                                        {announcements.length}
                                    </span>
                                )}
                            </button>

                            {isAdmin && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    className="w-full"
                                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                                    onClick={() => {
                                        setAnnError('');
                                        setShowNewAnnouncement(true);
                                    }}
                                >
                                    Post announcement
                                </Button>
                            )}
                        </div>

                        {/* Channels */}
                        <div>
                            <div className="flex items-center justify-between px-3 mb-2">
                                <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                                    Channels
                                </span>
                                <button
                                    type="button"
                                    aria-label="Create channel"
                                    onClick={() => {
                                        setChannelError('');
                                        setShowNewChannel(true);
                                    }}
                                    className="p-1 text-muted hover:text-ink rounded hover:bg-hover transition-colors"
                                >
                                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                            </div>

                            {loadingLists ? (
                                <div className="space-y-2 px-1">
                                    <Skeleton variant="text" height="32px" />
                                    <Skeleton variant="text" height="32px" />
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    {channels.map((channel) => {
                                        const isActive =
                                            activeTab === 'channels' && activeItem === channel._id;
                                        return (
                                            <button
                                                type="button"
                                                key={channel._id}
                                                onClick={() => {
                                                    setTab('channels');
                                                    setActiveItem(channel._id);
                                                    setSidebarOpen(false);
                                                }}
                                                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-row text-sm font-medium transition-colors ${
                                                    isActive
                                                        ? 'bg-brand text-white'
                                                        : 'text-ink hover:bg-hover'
                                                }`}
                                            >
                                                <Hash className="w-4 h-4 opacity-75 shrink-0" aria-hidden="true" />
                                                <span className="truncate">{channel.name}</span>
                                                {unreadCounts[channel._id] > 0 && (
                                                    <span className="ml-auto w-2 h-2 rounded-full bg-coral shrink-0" />
                                                )}
                                            </button>
                                        );
                                    })}
                                    {channels.length === 0 && (
                                        <p className="text-xs text-muted px-3 py-1">No channels yet</p>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Direct Messages */}
                        <div>
                            <div className="flex items-center justify-between px-3 mb-2">
                                <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                                    Direct messages
                                </span>
                                <button
                                    type="button"
                                    aria-label="Start direct message"
                                    onClick={() => {
                                        setDmError('');
                                        setShowNewDM(true);
                                    }}
                                    className="p-1 text-muted hover:text-ink rounded hover:bg-hover transition-colors"
                                >
                                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                            </div>

                            <div className="space-y-1">
                                {conversations.map((conv) => {
                                    const otherUser = conv.participants.find(
                                        (p) => p._id !== currentUserId
                                    );
                                    const isActive = activeTab === 'dm' && activeItem === conv._id;
                                    return (
                                        <button
                                            type="button"
                                            key={conv._id}
                                            onClick={() => {
                                                setTab('dm');
                                                setActiveItem(conv._id);
                                                setSidebarOpen(false);
                                            }}
                                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-row text-sm font-medium transition-colors ${
                                                isActive
                                                    ? 'bg-brand text-white'
                                                    : 'text-ink hover:bg-hover'
                                            }`}
                                        >
                                            <Avatar
                                                userId={otherUser?._id}
                                                src={otherUser?.avatar}
                                                name={otherUser?.name || 'User'}
                                                size="xs"
                                            />
                                            <span className="truncate">
                                                {otherUser?.name || 'Unknown User'}
                                            </span>
                                            {unreadCounts[conv._id] > 0 && (
                                                <span className="ml-auto w-2 h-2 rounded-full bg-coral shrink-0" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </aside>

                {/* Main Thread Panel */}
                <div className="flex-1 flex flex-col min-w-0 bg-card">
                    <header className="h-14 px-4 border-b border-line flex items-center justify-between shrink-0 bg-card">
                        <div className="flex items-center gap-3 min-w-0">
                            {activeTab === 'announcements' && (
                                <div className="flex items-center gap-2">
                                    <Megaphone className="w-4 h-4 text-pill-blue-text" aria-hidden="true" />
                                    <h2 className="text-base font-bold text-ink">
                                        Official announcements
                                    </h2>
                                </div>
                            )}
                            {activeTab === 'channels' && activeChannel && (
                                <div className="min-w-0">
                                    <h2 className="text-base font-bold text-ink flex items-center gap-1.5">
                                        <Hash className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
                                        <span className="truncate">{activeChannel.name}</span>
                                    </h2>
                                    {activeChannel.description && (
                                        <p className="text-xs text-muted truncate">
                                            {activeChannel.description}
                                        </p>
                                    )}
                                </div>
                            )}
                            {activeTab === 'dm' && activeOtherUser && (
                                <div className="flex items-center gap-2.5">
                                    <Avatar
                                        userId={activeOtherUser._id}
                                        src={activeOtherUser.avatar}
                                        name={activeOtherUser.name}
                                        size="sm"
                                    />
                                    <h2 className="text-base font-bold text-ink truncate">
                                        {activeOtherUser.name}
                                    </h2>
                                </div>
                            )}
                            {!activeItem && activeTab !== 'announcements' && (
                                <h2 className="text-sm font-semibold text-muted">
                                    Select a channel or conversation
                                </h2>
                            )}
                        </div>
                    </header>

                    {/* Feed / Messages Body */}
                    <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                        {error ? (
                            <ErrorState
                                title="Unable to load messages"
                                message={error}
                                onRetry={retryAll}
                            />
                        ) : activeTab === 'announcements' ? (
                            <div className="max-w-3xl mx-auto space-y-4">
                                {announcements.length === 0 ? (
                                    <EmptyState
                                        variant="messages"
                                        title="No announcements yet"
                                        description="Organization-wide broadcasts from workspace admins will appear here."
                                    />
                                ) : (
                                    announcements.map((ann) => (
                                        <div
                                            key={ann._id}
                                            className="bg-hover/40 p-5 rounded-card border border-line space-y-3"
                                        >
                                            <div className="flex items-start justify-between gap-4">
                                                <div>
                                                    <h3 className="text-base font-bold text-ink">
                                                        {ann.title}
                                                    </h3>
                                                    <p className="text-xs text-muted mt-0.5">
                                                        Posted by {ann.createdBy?.name || 'Admin'} on{' '}
                                                        {format(new Date(ann.createdAt), 'MMM d, h:mm a')}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    {ann.priority === 'urgent' && (
                                                        <Pill variant="blocked">Urgent</Pill>
                                                    )}
                                                    {ann.isPinned && (
                                                        <Pill variant="approval">Pinned</Pill>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="text-sm text-ink whitespace-pre-wrap leading-relaxed">
                                                {ann.content}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        ) : !activeItem ? (
                            <div className="h-full flex items-center justify-center">
                                <EmptyState
                                    variant="messages"
                                    title="Select a channel or chat"
                                    description="Pick a workspace channel or direct message thread from the sidebar to collaborate."
                                    className="border-none bg-transparent"
                                />
                            </div>
                        ) : loadingMessages ? (
                            <div className="space-y-3 max-w-3xl mx-auto">
                                <Skeleton variant="row" />
                                <Skeleton variant="row" />
                                <Skeleton variant="row" />
                            </div>
                        ) : messages.length === 0 ? (
                            <div className="h-full flex items-center justify-center">
                                <EmptyState
                                    variant="messages"
                                    title="No messages yet"
                                    description="Send the first message below to start the conversation."
                                    className="border-none bg-transparent"
                                />
                            </div>
                        ) : (
                            <div className="flex flex-col gap-1 max-w-4xl mx-auto">
                                {messages.map((msg, i) => {
                                    const senderId = msg.senderId?._id;
                                    const isMine = senderId === currentUserId;
                                    const showAvatar =
                                        i === 0 || messages[i - 1]?.senderId?._id !== senderId;

                                    return (
                                        <div
                                            key={msg._id}
                                            className={`flex ${isMine ? 'justify-end' : 'justify-start'} ${
                                                showAvatar ? 'mt-4' : 'mt-0.5'
                                            }`}
                                        >
                                            {!isMine && showAvatar && (
                                                <div className="mr-2.5 shrink-0">
                                                    <Avatar
                                                        userId={senderId}
                                                        src={msg.senderId?.avatar}
                                                        name={msg.senderId?.name || 'User'}
                                                        size="sm"
                                                    />
                                                </div>
                                            )}
                                            {!isMine && !showAvatar && (
                                                <div className="w-8 mr-2.5 shrink-0" />
                                            )}

                                            <div
                                                className={`flex flex-col max-w-[80%] sm:max-w-[70%] ${
                                                    isMine ? 'items-end' : 'items-start'
                                                }`}
                                            >
                                                {!isMine && showAvatar && (
                                                    <span className="text-xs font-medium text-muted ml-1 mb-1">
                                                        {msg.senderId?.name}
                                                    </span>
                                                )}
                                                <div
                                                    className={`px-3.5 py-2 text-sm leading-relaxed ${
                                                        isMine
                                                            ? 'bg-brand text-white rounded-card rounded-tr-sm'
                                                            : 'bg-hover text-ink rounded-card rounded-tl-sm border border-line'
                                                    }`}
                                                >
                                                    {msg.content}
                                                </div>
                                                <span className="text-[11px] text-muted mt-1 mx-1">
                                                    {format(new Date(msg.createdAt), 'h:mm a')}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                                <div ref={messagesEndRef} className="h-2" />
                            </div>
                        )}
                    </div>

                    {/* Composer */}
                    {(activeTab === 'channels' || activeTab === 'dm') && activeItem && (
                        <div className="p-3.5 bg-sheet border-t border-line shrink-0">
                            <form
                                onSubmit={handleSend}
                                className="max-w-4xl mx-auto flex items-end gap-2.5 rounded-row bg-card border border-line px-3 py-2 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25 transition-all"
                            >
                                <label htmlFor="comm-message-input" className="sr-only">
                                    Message input
                                </label>
                                <textarea
                                    id="comm-message-input"
                                    value={msgInput}
                                    onChange={(e) => setMsgInput(e.target.value)}
                                    placeholder="Message... (Enter to send, Shift+Enter for new line)"
                                    className="w-full max-h-28 min-h-[2.25rem] bg-transparent text-ink placeholder:text-muted focus:outline-none resize-none py-1.5 text-sm flex-1"
                                    rows={1}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleSend(e);
                                        }
                                    }}
                                />
                                <button
                                    type="submit"
                                    disabled={!msgInput.trim()}
                                    aria-label="Send message"
                                    className="p-2 rounded-row bg-brand hover:bg-brand-dark text-white disabled:bg-hover disabled:text-muted shrink-0 transition-colors"
                                >
                                    <Send className="w-4 h-4" aria-hidden="true" />
                                </button>
                            </form>
                        </div>
                    )}
                </div>

                {/* Right Members Rail */}
                {(activeTab === 'channels' || activeTab === 'dm') && activeItem && (
                    <aside className="hidden xl:block w-64 bg-sheet border-l border-line p-4 overflow-y-auto shrink-0">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2 border-b border-line pb-3 mb-3">
                            <Users className="w-3.5 h-3.5" aria-hidden="true" />
                            {activeTab === 'channels' ? 'Channel members' : 'Participants'}
                        </h3>
                        <div className="space-y-2.5">
                            {(activeTab === 'channels'
                                ? activeChannel?.members
                                : activeConv?.participants
                            )?.map((member) => (
                                <div key={member._id} className="flex items-center gap-2.5 py-1">
                                    <Avatar
                                        userId={member._id}
                                        src={member.avatar}
                                        name={member.name || 'Member'}
                                        size="xs"
                                    />
                                    <span className="text-sm text-ink truncate">
                                        {member.name}
                                        {member._id === currentUserId && ' (You)'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </aside>
                )}
            </div>

            {/* New Channel Modal */}
            <Modal
                isOpen={showNewChannel}
                onClose={() => setShowNewChannel(false)}
                title="Create team channel"
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setShowNewChannel(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="new-channel-form"
                            variant="primary"
                            loading={creatingChannel}
                        >
                            Create channel
                        </Button>
                    </>
                }
            >
                <form id="new-channel-form" onSubmit={handleCreateChannel} className="space-y-4">
                    <Input
                        id="new-channel-name"
                        label="Channel name"
                        placeholder="e.g. engineering"
                        value={newChannelName}
                        error={channelError}
                        onChange={(e) => {
                            setNewChannelName(e.target.value);
                            if (channelError) setChannelError('');
                        }}
                    />
                </form>
            </Modal>

            {/* New DM Modal */}
            <Modal
                isOpen={showNewDM}
                onClose={() => setShowNewDM(false)}
                title="Start direct message"
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setShowNewDM(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="new-dm-form"
                            variant="primary"
                            loading={creatingDM}
                        >
                            Start chat
                        </Button>
                    </>
                }
            >
                <form id="new-dm-form" onSubmit={handleCreateDM} className="space-y-3">
                    <Input
                        id="new-dm-userid"
                        label="Teammate User ID"
                        placeholder="Paste member ID..."
                        value={dmUserId}
                        error={dmError}
                        onChange={(e) => {
                            setDmUserId(e.target.value);
                            if (dmError) setDmError('');
                        }}
                    />
                </form>
            </Modal>

            {/* New Announcement Modal */}
            <Modal
                isOpen={showNewAnnouncement}
                onClose={() => setShowNewAnnouncement(false)}
                title="Post announcement"
                maxWidth="max-w-lg"
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setShowNewAnnouncement(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="new-announcement-form"
                            variant="primary"
                            loading={creatingAnn}
                        >
                            Broadcast now
                        </Button>
                    </>
                }
            >
                <form id="new-announcement-form" onSubmit={handleCreateAnnouncement} className="space-y-4">
                    <Input
                        id="ann-title"
                        label="Title"
                        placeholder="Announcement headline"
                        value={annTitle}
                        onChange={(e) => {
                            setAnnTitle(e.target.value);
                            if (annError) setAnnError('');
                        }}
                    />
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="ann-content" className="text-meta font-medium text-ink">
                            Message
                        </label>
                        <textarea
                            id="ann-content"
                            rows={4}
                            value={annContent}
                            onChange={(e) => {
                                setAnnContent(e.target.value);
                                if (annError) setAnnError('');
                            }}
                            placeholder="Write your official organization update..."
                            className="w-full px-3.5 py-2.5 text-body rounded-row bg-card text-ink placeholder:text-muted border border-line focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                        />
                    </div>
                    {annError && (
                        <p role="alert" aria-live="polite" className="text-xs text-coral">
                            {annError}
                        </p>
                    )}
                </form>
            </Modal>
        </div>
    );
}
