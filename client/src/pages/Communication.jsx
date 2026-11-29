import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Hash, Megaphone, Send, Users, User, Menu, X, MoreVertical } from 'lucide-react';
import useAuthStore from '../store/authStore';
import useActiveOrg from '../hooks/useActiveOrg';
import useCommunicationStore from '../store/communicationStore';
import { initSocket, getSocket, disconnectSocket } from '../lib/socket';
import { format } from 'date-fns';

export default function Communication() {
    const { token, user } = useAuthStore();
    const { isAdmin } = useActiveOrg();

    const { 
        activeTab, setTab, activeItem, setActiveItem, 
        channels, conversations, announcements, messages,
        fetchChannels, fetchConversations, fetchAnnouncements, 
        fetchMessages, fetchDMMessages, sendMessage, addMessage, createAnnouncement
    } = useCommunicationStore();

    const [msgInput, setMsgInput] = useState('');
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [showNewChannel, setShowNewChannel] = useState(false);
    const [newChannelName, setNewChannelName] = useState('');
    const [showNewDM, setShowNewDM] = useState(false);
    const [dmUserId, setDmUserId] = useState('');
    const [showNewAnnouncement, setShowNewAnnouncement] = useState(false);
    const [annTitle, setAnnTitle] = useState('');
    const [annContent, setAnnContent] = useState('');
    const messagesEndRef = useRef(null);

    // Initialize socket
    useEffect(() => {
        if (token) {
            const socket = initSocket(token);
            socket.on('new_channel_message', (msg) => {
                if (useCommunicationStore.getState().activeTab === 'channels' && useCommunicationStore.getState().activeItem === msg.channelId) {
                    addMessage(msg);
                }
            });
            socket.on('new_direct_message', (msg) => {
                if (useCommunicationStore.getState().activeTab === 'dm' && useCommunicationStore.getState().activeItem === msg.conversationId) {
                    addMessage(msg);
                }
            });
            // announcement socket etc
        }
        return () => disconnectSocket();
    }, [token, addMessage]);

    // Fetch lists
    useEffect(() => {
        fetchChannels();
        fetchConversations();
        fetchAnnouncements();
    }, [fetchChannels, fetchConversations, fetchAnnouncements]);

    // Fetch active item details
    useEffect(() => {
        if (activeItem) {
            if (activeTab === 'channels') {
                fetchMessages(activeItem);
                const socket = getSocket();
                socket?.emit('join_channel', activeItem);
            } else if (activeTab === 'dm') {
                fetchDMMessages(activeItem);
                const socket = getSocket();
                socket?.emit('join_conversation', activeItem);
            }
        }
    }, [activeItem, activeTab, fetchMessages, fetchDMMessages]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSend = (e) => {
        e.preventDefault();
        if (!msgInput.trim()) return;
        sendMessage(msgInput.trim());
        setMsgInput('');
    };

    const handleCreateChannel = async () => {
        if (!newChannelName.trim()) return;
        try {
            const channel = await useCommunicationStore.getState().createChannel(newChannelName, 'Team Channel', 'public');
            setShowNewChannel(false);
            setNewChannelName('');
            setTab('channels');
            setActiveItem(channel._id);
        } catch {
            alert('Error creating channel');
        }
    };

    const handleCreateDM = async () => {
        if (!dmUserId.trim()) return;
        try {
            const conv = await useCommunicationStore.getState().createConversation(dmUserId);
            setShowNewDM(false);
            setDmUserId('');
            setTab('dm');
            setActiveItem(conv._id);
        } catch(e) {
            alert('Error creating DM: ' + (e.response?.data?.message || 'Failed'));
        }
    };

    const handleCreateAnnouncement = async () => {
        if (!annTitle.trim() || !annContent.trim()) return;
        try {
            await createAnnouncement(annTitle, annContent, 'normal');
            setShowNewAnnouncement(false);
            setAnnTitle('');
            setAnnContent('');
        } catch {
            alert('Error posting announcement');
        }
    };

    return (
        <div className="flex h-[calc(100vh-4rem)] max-h-[100vh] bg-card overflow-hidden relative border-t border-line shadow-inner">
            {/* Mobile Sidebar Overlay */}
            {sidebarOpen && (
                <div 
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar (Left) */}
            <div className={`
                fixed lg:static inset-y-0 left-0 z-50
                w-72 bg-frame border-r border-line 
                flex flex-col transform transition-transform duration-300 ease-in-out
                ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
            `}>
                <div className="p-4 flex items-center justify-between border-b border-line">
                    <h2 className="text-xl font-bold font-outfit text-white flex items-center gap-2">
                        <MessageSquare className="w-5 h-5 text-primary-500" />
                        Communications
                    </h2>
                    <button className="lg:hidden text-muted hover:text-white" onClick={() => setSidebarOpen(false)}>
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-hide py-4 space-y-6">
                    {/* Annoucement Section */}
                    <div className="px-3">
                        <button 
                            onClick={() => { setTab('announcements'); setSidebarOpen(false); }}
                            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all
                            ${activeTab === 'announcements' ? 'bg-primary-500/10 text-primary-400' : 'text-ink hover:bg-card/50 hover:text-white'}`}
                        >
                            <Megaphone className="w-4 h-4" /> Announcements
                            {announcements.length > 0 && (
                                <span className="ml-auto bg-primary-500/20 text-primary-400 py-0.5 px-2 rounded-full text-xs">{announcements.length}</span>
                            )}
                        </button>
                        {isAdmin && (
                            <button onClick={() => setShowNewAnnouncement(true)} className="w-full mt-2 text-xs font-bold text-muted hover:text-white bg-card/50 py-1.5 rounded-lg border border-line/50 transition-colors">
                                + Post Announcement
                            </button>
                        )}
                    </div>

                    {/* Channels List */}
                    <div className="px-3">
                        <h3 className="text-xs font-semibold text-muted uppercase tracking-wider mb-2 px-3 flex justify-between items-center">
                            Channels
                            <button onClick={() => setShowNewChannel(true)} className="hover:text-primary-400 transition-colors">+</button>
                        </h3>
                        <div className="space-y-0.5">
                            {channels.map(channel => (
                                <button
                                    key={channel._id}
                                    onClick={() => { setTab('channels'); setActiveItem(channel._id); setSidebarOpen(false); }}
                                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors
                                        ${activeTab === 'channels' && activeItem === channel._id ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/20' : 'text-ink hover:bg-card hover:text-white'}`}
                                >
                                    <Hash className="w-4 h-4 opacity-70" /> {channel.name}
                                    {useCommunicationStore.getState().unreadCounts[channel._id] > 0 && (
                                        <div className="ml-auto w-2 h-2 rounded-full bg-coral shadow-[0_0_8px_rgba(239,68,68,0.8)]"></div>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* DMs List */}
                    <div className="px-3">
                        <h3 className="text-xs font-semibold text-muted uppercase tracking-wider mb-2 px-3 flex justify-between items-center">
                            Direct Messages
                            <button onClick={() => setShowNewDM(true)} className="hover:text-primary-400 font-bold transition-colors">+</button>
                        </h3>
                        <div className="space-y-0.5">
                            {conversations.map(conv => {
                                const otherUser = conv.participants.find(p => p._id !== user.id);
                                return (
                                    <button
                                        key={conv._id}
                                        onClick={() => { setTab('dm'); setActiveItem(conv._id); setSidebarOpen(false); }}
                                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors
                                            ${activeTab === 'dm' && activeItem === conv._id ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/20' : 'text-ink hover:bg-card hover:text-white'}`}
                                    >
                                        <div className="relative">
                                            {otherUser?.avatar ? (
                                                <img src={otherUser.avatar} alt={otherUser.name} className="w-6 h-6 rounded-full object-cover" />
                                            ) : (
                                                <div className="w-6 h-6 rounded-full bg-hover flex items-center justify-center">
                                                    <User className="w-3 h-3 text-ink" />
                                                </div>
                                            )}
                                        </div>
                                        <span className="truncate">{otherUser?.name || 'Unknown User'}</span>
                                        {useCommunicationStore.getState().unreadCounts[conv._id] > 0 && (
                                            <div className="ml-auto w-2 h-2 rounded-full bg-coral shadow-[0_0_8px_rgba(239,68,68,0.8)]"></div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 bg-card border-r border-line">
                {/* Header */}
                <header className="h-16 px-4 bg-card/80 backdrop-blur-md border-b border-line flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button className="p-2 -ml-2 rounded-lg text-muted hover:text-white lg:hidden" onClick={() => setSidebarOpen(true)}>
                            <Menu className="w-5 h-5" />
                        </button>
                        
                        {activeTab === 'announcements' && (
                            <div>
                                <h1 className="text-lg font-bold text-white flex items-center gap-2">
                                    <Megaphone className="w-5 h-5 text-primary-500" /> Official Announcements
                                </h1>
                            </div>
                        )}
                        {activeTab === 'channels' && activeItem && (
                            <div>
                                <h1 className="text-lg font-bold text-white flex items-center gap-1">
                                    <Hash className="w-5 h-5 text-muted" /> 
                                    {channels.find(c => c._id === activeItem)?.name}
                                </h1>
                                <p className="text-xs text-muted truncate">{channels.find(c => c._id === activeItem)?.description}</p>
                            </div>
                        )}
                        {activeTab === 'dm' && activeItem && (
                            <div className="flex items-center gap-3">
                                {(() => {
                                    const conv = conversations.find(c => c._id === activeItem);
                                    if(conv) {
                                         const otherUser = conv.participants.find(p => p._id !== user.id);
                                         return (
                                              <>
                                                  {otherUser?.avatar ? (
                                                      <img src={otherUser.avatar} alt="avatar" className="w-8 h-8 rounded-full border border-line" />
                                                  ) : (
                                                      <div className="w-8 h-8 rounded-full bg-card border border-line flex items-center justify-center">
                                                          <User className="w-4 h-4 text-muted" />
                                                      </div>
                                                  )}
                                                  <h1 className="text-lg font-bold text-white">{otherUser?.name}</h1>
                                              </>
                                         );
                                    }
                                })()}
                            </div>
                        )}
                    </div>
                    {/* Right action button */}
                    <button className="p-2 text-muted hover:text-white hover:bg-card rounded-lg transition-colors hidden sm:block">
                        <MoreVertical className="w-5 h-5" />
                    </button>
                </header>

                {/* Messages / List feed */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar bg-card">
                    
                    {activeTab === 'announcements' ? (
                        <div className="max-w-3xl mx-auto space-y-6">
                            {announcements.map(ann => (
                                <div key={ann._id} className="bg-frame p-6 rounded-2xl border border-line shadow-xl shadow-black/20">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex items-center gap-3">
                                            <div className="flex flex-col">
                                                <span className="text-white font-semibold text-lg">{ann.title}</span>
                                                <span className="text-xs text-muted">
                                                    Posted by {ann.createdBy.name} on {format(new Date(ann.createdAt), 'MMM d, h:mm a')}
                                                </span>
                                            </div>
                                        </div>
                                        {ann.priority === 'urgent' && <span className="bg-pill-coral-bg text-coral text-xs px-2 py-1 rounded font-semibold uppercase">Urgent</span>}
                                        {ann.isPinned && <span className="text-primary-500 text-xs px-2 py-1 border border-primary-500/30 rounded font-semibold uppercase">Pinned</span>}
                                    </div>
                                    <div className="text-ink whitespace-pre-wrap">{ann.content}</div>
                                </div>
                            ))}
                            {announcements.length === 0 && (
                                <div className="text-center py-20 text-muted">
                                    <Megaphone className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                    <p>No official announcements yet.</p>
                                </div>
                            )}
                        </div>
                    ) : (!activeItem ? (
                        <div className="h-full flex flex-col items-center justify-center text-muted">
                            <MessageSquare className="w-16 h-16 mb-4 opacity-20" />
                            <h2 className="text-xl font-medium text-ink">Select a communication</h2>
                            <p className="mt-2 text-sm text-muted max-w-sm text-center">Join a channel or start a direct message to collaborate with your team.</p>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-1 max-w-5xl mx-auto">
                            {messages.map((msg, i) => {
                                const isMine = msg.senderId._id === (user._id || user.id);
                                const showAvatar = i === 0 || messages[i - 1]?.senderId._id !== msg.senderId._id;
                                
                                return (
                                    <div key={msg._id} className={`flex ${isMine ? 'justify-end' : 'justify-start'} ${showAvatar ? 'mt-4' : 'mt-0.5'}`}>
                                        {!isMine && showAvatar && (
                                            <div className="w-8 h-8 rounded-full bg-card text-muted flex items-center justify-center flex-shrink-0 mr-2 border border-line">
                                                {msg.senderId.avatar ? <img src={msg.senderId.avatar} className="w-full h-full rounded-full object-cover" /> : <User className="w-4 h-4" />}
                                            </div>
                                        )}
                                        {!isMine && !showAvatar && <div className="w-8 mr-2 flex-shrink-0"></div>}

                                        <div className={`flex flex-col max-w-[80%] sm:max-w-[70%] ${isMine ? 'items-end' : 'items-start'}`}>
                                            {!isMine && showAvatar && <span className="text-xs text-muted ml-1 mb-1">{msg.senderId.name}</span>}
                                            <div className={`px-4 py-2 text-[15px] leading-relaxed shadow-sm
                                                ${isMine 
                                                    ? 'bg-primary-600 text-white rounded-2xl rounded-tr-sm' 
                                                    : 'bg-card text-ink rounded-2xl rounded-tl-sm border border-line/50'
                                                }`}
                                            >
                                                {msg.content}
                                            </div>
                                            <span className="text-[10px] text-muted mt-1 mx-1">
                                                {format(new Date(msg.createdAt), 'h:mm a')}
                                            </span>
                                        </div>
                                    </div>
                                )
                            })}
                            <div ref={messagesEndRef} className="h-4" />
                        </div>
                    ))}
                </div>

                {/* Input Area */}
                {(activeTab === 'channels' || activeTab === 'dm') && activeItem && (
                    <div className="p-4 bg-frame/80 backdrop-blur-xl border-t border-line mt-auto pl-safe pb-safe shadow-t-xl">
                        <form onSubmit={handleSend} className="max-w-5xl mx-auto flex items-end gap-3 rounded-xl bg-card border border-line p-2 pl-4 focus-within:border-primary-500 focus-within:ring-1 focus-within:ring-primary-500 transition-all">
                            <textarea
                                value={msgInput}
                                onChange={(e) => setMsgInput(e.target.value)}
                                placeholder="Message..."
                                className="w-full max-h-32 min-h-[2.5rem] bg-transparent text-ink placeholder:text-muted focus:outline-none resize-none py-2 text-[15px] scrollbar-hide flex-1"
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
                                className="p-2.5 rounded-lg bg-primary-600 text-white disabled:bg-card disabled:text-muted flex-shrink-0 transition-colors shadow-lg shadow-primary-500/20 disabled:shadow-none hover:bg-primary-500"
                            >
                                <Send className="w-4 h-4" />
                            </button>
                        </form>
                        <div className="text-center mt-2 text-[11px] text-muted max-w-5xl mx-auto">
                            <strong>Shift + Enter</strong> to add a new line
                        </div>
                    </div>
                )}
            </div>

            {/* Right Panel (Hidden on mobile) */}
            {(activeTab === 'channels' || activeTab === 'dm') && activeItem && (
                <div className="hidden xl:block w-72 bg-frame border-l border-line p-4 overflow-y-auto scrollbar-hide">
                    {activeTab === 'channels' && (
                        <div>
                            <h3 className="font-semibold text-white flex items-center gap-2 border-b border-line pb-3 mb-4">
                                <Users className="w-4 h-4 text-muted" /> Channel Members
                            </h3>
                            <div className="space-y-3">
                                {channels.find(c => c._id === activeItem)?.members?.map(member => (
                                    <div key={member._id} className="flex items-center gap-3 hover:bg-card p-2 rounded-lg transition-colors cursor-default">
                                        <div className="w-8 h-8 rounded-full bg-card flex items-center justify-center border border-line overflow-hidden">
                                            {member.avatar ? <img src={member.avatar} alt="avatar" className="w-full h-full object-cover" /> : <User className="w-4 h-4 text-muted" />}
                                        </div>
                                    <span className={`text-sm ${member._id === (user._id || user.id) ? 'text-muted' : 'text-ink'}`}>
                                        {member.name} {member._id === (user._id || user.id) && '(You)'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    {activeTab === 'dm' && (
                        <div>
                            <h3 className="font-semibold text-white flex items-center gap-2 border-b border-line pb-3 mb-4">
                                <Users className="w-4 h-4 text-muted" /> Chat Members
                            </h3>
                            <div className="space-y-3">
                                {conversations.find(c => c._id === activeItem)?.participants?.map(member => (
                                    <div key={member._id} className="flex items-center gap-3 hover:bg-card p-2 rounded-lg transition-colors cursor-default">
                                        <div className="w-8 h-8 rounded-full bg-card flex items-center justify-center border border-line overflow-hidden">
                                            {member.avatar ? <img src={member.avatar} alt="avatar" className="w-full h-full object-cover" /> : <User className="w-4 h-4 text-muted" />}
                                        </div>
                                    <span className={`text-sm ${member._id === (user._id || user.id) ? 'text-muted' : 'text-ink'}`}>
                                        {member.name} {member._id === (user._id || user.id) && '(You)'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
            {/* Modals */}
            {showNewChannel && (
                <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-card border border-line p-6 rounded-2xl w-full max-w-sm">
                        <h3 className="text-lg font-bold text-white mb-4">Create Team Channel</h3>
                        <input 
                            type="text" 
                            placeholder="Channel name (e.g. engineering)" 
                            className="w-full bg-frame border border-line rounded-lg p-3 text-white mb-4 focus:ring-1 focus:ring-primary-500 outline-none"
                            value={newChannelName}
                            onChange={e => setNewChannelName(e.target.value)}
                        />
                        <div className="flex gap-3 justify-end mt-2">
                            <button onClick={() => setShowNewChannel(false)} className="text-muted hover:text-white font-medium px-2">Cancel</button>
                            <button onClick={handleCreateChannel} className="bg-primary-600 hover:bg-primary-500 text-white px-4 py-2 rounded-lg font-medium shadow-lg shadow-primary-500/20">Create Channel</button>
                        </div>
                    </div>
                </div>
            )}

            {showNewDM && (
                <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-card border border-line p-6 rounded-2xl w-full max-w-sm">
                        <h3 className="text-lg font-bold text-white mb-4">Start Direct Message</h3>
                        <input 
                            type="text" 
                            placeholder="Enter exact User ID to invite..." 
                            className="w-full bg-frame border border-line rounded-lg p-3 text-white mb-4 focus:ring-1 focus:ring-primary-500 outline-none font-mono text-sm"
                            value={dmUserId}
                            onChange={e => setDmUserId(e.target.value)}
                        />
                        <div className="text-xs text-muted mb-4 bg-frame/50 p-3 rounded-lg">
                            Demo Tip: Find another user's ID from the Settings &gt; Roles Matrix table, or MongoDB shell.
                        </div>
                        <div className="flex gap-3 justify-end mt-2">
                            <button onClick={() => setShowNewDM(false)} className="text-muted hover:text-white font-medium px-2">Cancel</button>
                            <button onClick={handleCreateDM} className="bg-primary-600 hover:bg-primary-500 text-white px-4 py-2 rounded-lg font-medium shadow-lg shadow-primary-500/20">Start Chat</button>
                        </div>
                    </div>
                </div>
            )}

            {showNewAnnouncement && (
                <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-card border border-line p-6 rounded-2xl w-full max-w-lg">
                        <h3 className="text-lg font-bold text-white mb-4">Post Organization Announcement</h3>
                        <input 
                            type="text" 
                            placeholder="Announcement Title" 
                            className="w-full bg-frame border border-line rounded-lg p-3 text-white mb-4 focus:ring-1 focus:ring-primary-500 outline-none"
                            value={annTitle}
                            onChange={e => setAnnTitle(e.target.value)}
                        />
                        <textarea 
                            placeholder="Write your official message..." 
                            className="w-full bg-frame border border-line rounded-lg p-3 text-white mb-4 focus:ring-1 focus:ring-primary-500 outline-none min-h-[120px] resize-none"
                            value={annContent}
                            onChange={e => setAnnContent(e.target.value)}
                        />
                        <div className="flex gap-3 justify-end mt-2">
                            <button onClick={() => setShowNewAnnouncement(false)} className="text-muted hover:text-white font-medium px-2">Cancel</button>
                            <button onClick={handleCreateAnnouncement} className="bg-primary-600 hover:bg-primary-500 text-white px-4 py-2 rounded-lg font-medium shadow-lg shadow-primary-500/20">Broadcast Now</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
