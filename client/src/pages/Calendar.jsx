import React, { useState, useEffect } from 'react';
import { 
    Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Users,
    Video, MapPin, Clock, AlignLeft, Settings, Bell, Search, Filter, Hash, MoreVertical, Check, X
} from 'lucide-react';
import { 
    format, addMonths, subMonths, startOfWeek, endOfWeek, eachDayOfInterval, 
    startOfMonth, endOfMonth, isSameMonth, isSameDay, addDays, isToday, parseISO
} from 'date-fns';
import useCalendarStore from '../store/calendarStore';
import useAuthStore from '../store/authStore';

export default function CalendarModule() {
    const { user } = useAuthStore();
    const { events, fetchEvents, createEvent, loading } = useCalendarStore();
    
    const [currentDate, setCurrentDate] = useState(new Date());
    const [view, setView] = useState('month'); // month, week, day, agenda
    const [showNewEventModal, setShowNewEventModal] = useState(false);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [filterType, setFilterType] = useState('all'); // all, my, team

    // Fetch initial events
    useEffect(() => {
        const start = startOfMonth(subMonths(currentDate, 1));
        const end = endOfMonth(addMonths(currentDate, 1));
        fetchEvents(start.toISOString(), end.toISOString());
    }, [fetchEvents, currentDate]);

    // View calculations
    const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));
    const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
    const goToday = () => setCurrentDate(new Date());

    // Generate accurate month grid days
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const monthDays = eachDayOfInterval({ start: startDate, end: endDate });

    // Helper: color code by event type
    const getEventColor = (type) => {
        switch(type) {
            case 'Meeting': return 'bg-primary-500 text-white border-primary-600';
            case 'Deadline': return 'bg-red-500 text-white border-red-600';
            case 'Company Holiday': return 'bg-yellow-500 text-slate-900 border-yellow-600';
            case 'Leave': return 'bg-orange-500 text-white border-orange-600';
            default: return 'bg-slate-700 text-slate-200 border-slate-600';
        }
    };

    // Form State
    const [formData, setFormData] = useState({
        title: '',
        type: 'Meeting',
        description: '',
        startTime: '',
        endTime: '',
        meetingLink: '',
        location: '',
        visibility: 'org'
    });

    const handleCreateSubmit = async (e) => {
        e.preventDefault();
        try {
            await createEvent(formData);
            setShowNewEventModal(false);
            setFormData({ title: '', type: 'Meeting', description: '', startTime: '', endTime: '', meetingLink: '', location: '', visibility: 'org' });
        } catch(err) {
            alert('Failed to create event');
        }
    };

    // Filter events
    const filteredEvents = events.filter(ev => {
        if (filterType === 'my') return ev.createdBy._id === user._id || ev.attendees.some(a => a.user._id === user._id);
        return true;
    });

    const upcomingEvents = [...filteredEvents]
        .filter(e => new Date(e.startTime) >= new Date())
        .sort((a,b) => new Date(a.startTime) - new Date(b.startTime))
        .slice(0, 5);

    return (
        <div className="flex h-[calc(100vh-4rem)] bg-slate-900 overflow-hidden font-outfit text-slate-200">
            
            {/* Left Panel - Filters & Mini Calendar */}
            <div className="hidden lg:flex w-72 flex-col bg-slate-950 border-r border-slate-800 shrink-0">
                <div className="p-4 border-b border-slate-800">
                    <button 
                        onClick={() => setShowNewEventModal(true)}
                        className="w-full bg-primary-600 hover:bg-primary-500 text-white rounded-lg p-3 font-semibold shadow-lg shadow-primary-500/20 flex items-center justify-center gap-2 transition-all"
                    >
                        <Plus className="w-5 h-5" /> New Event
                    </button>
                </div>
                
                <div className="p-4 flex-1 overflow-y-auto custom-scrollbar space-y-6">
                    {/* Filters */}
                    <div>
                        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">View Filters</h3>
                        <div className="space-y-1">
                            <label className="flex items-center gap-3 p-2 hover:bg-slate-900 rounded-lg cursor-pointer transition-colors">
                                <input type="radio" name="filter" checked={filterType === 'all'} onChange={() => setFilterType('all')} className="accent-primary-500 w-4 h-4 bg-slate-800 border-slate-700" />
                                <span className="text-sm font-medium">All Org Events</span>
                            </label>
                            <label className="flex items-center gap-3 p-2 hover:bg-slate-900 rounded-lg cursor-pointer transition-colors">
                                <input type="radio" name="filter" checked={filterType === 'my'} onChange={() => setFilterType('my')} className="accent-primary-500 w-4 h-4 bg-slate-800 border-slate-700" />
                                <span className="text-sm font-medium">My Schedule</span>
                            </label>
                        </div>
                    </div>

                    {/* Calendars */}
                    <div>
                        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Calendars</h3>
                        <div className="space-y-2">
                            <div className="flex items-center gap-3 px-2 py-1">
                                <div className="w-3 h-3 rounded-full bg-primary-500"></div>
                                <span className="text-sm">Meetings</span>
                            </div>
                            <div className="flex items-center gap-3 px-2 py-1">
                                <div className="w-3 h-3 rounded-full bg-red-500"></div>
                                <span className="text-sm">Deadlines</span>
                            </div>
                            <div className="flex items-center gap-3 px-2 py-1">
                                <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                                <span className="text-sm">Holidays</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Center Grid */}
            <div className="flex-1 flex flex-col min-w-0 bg-slate-900">
                {/* Header */}
                <header className="h-16 px-6 flex items-center justify-between border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm z-10 shrink-0">
                    <div className="flex items-center gap-4">
                        <button onClick={goToday} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-md transition-colors border border-slate-700">
                            Today
                        </button>
                        <div className="flex items-center gap-1">
                            <button onClick={prevMonth} className="p-1.5 hover:bg-slate-800 rounded-md text-slate-400 transition-colors"><ChevronLeft className="w-5 h-5"/></button>
                            <button onClick={nextMonth} className="p-1.5 hover:bg-slate-800 rounded-md text-slate-400 transition-colors"><ChevronRight className="w-5 h-5"/></button>
                        </div>
                        <h2 className="text-xl font-bold text-white min-w-[150px]">
                            {format(currentDate, 'MMMM yyyy')}
                        </h2>
                    </div>

                    <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-lg border border-slate-800">
                        {['Day', 'Week', 'Month'].map(v => (
                            <button 
                                key={v}
                                onClick={() => setView(v.toLowerCase())}
                                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${view === v.toLowerCase() ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
                            >
                                {v}
                            </button>
                        ))}
                    </div>
                </header>

                {/* Calendar Grid Area */}
                <div className="flex-1 flex flex-col overflow-hidden bg-slate-950">
                    {/* Days Header */}
                    <div className="grid grid-cols-7 border-b border-slate-800 bg-slate-900 shrink-0">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                            <div key={day} className="py-3 text-center text-xs font-bold text-slate-500 uppercase tracking-wide">
                                {day}
                            </div>
                        ))}
                    </div>

                    {/* Month Cell Grid */}
                    <div className="flex-1 grid grid-cols-7 grid-rows-5 overflow-y-auto">
                        {monthDays.map((day, i) => {
                            const dayEvents = filteredEvents.filter(e => isSameDay(new Date(e.startTime), day));
                            
                            return (
                                <div 
                                    key={day.toISOString()}
                                    onClick={() => { setCurrentDate(day); setShowNewEventModal(true); }}
                                    className={`
                                        min-h-[100px] border-b border-r border-slate-800/50 p-2 transition-colors hover:bg-slate-900/50 cursor-pointer
                                        ${!isSameMonth(day, monthStart) ? 'bg-slate-950/40 opacity-50' : ''}
                                        ${isToday(day) ? 'bg-primary-950/20' : ''}
                                    `}
                                >
                                    <div className={`
                                        w-7 h-7 flex items-center justify-center rounded-full text-sm font-semibold mb-1
                                        ${isToday(day) ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/20' : 'text-slate-400'}
                                    `}>
                                        {format(day, 'd')}
                                    </div>

                                    <div className="space-y-1 overflow-y-auto max-h-[80px] scrollbar-hide">
                                        {dayEvents.slice(0, 3).map(ev => (
                                            <div 
                                                key={ev._id} 
                                                onClick={(e) => { e.stopPropagation(); setSelectedEvent(ev); }}
                                                className={`text-[11px] truncate px-2 py-1 rounded border ${getEventColor(ev.type)} cursor-pointer transition-transform hover:scale-[1.02]`}
                                                title={ev.title}
                                            >
                                                {format(new Date(ev.startTime), 'HH:mm')} - {ev.title}
                                            </div>
                                        ))}
                                        {dayEvents.length > 3 && (
                                            <div className="text-[10px] text-slate-500 pl-1 font-medium">
                                                +{dayEvents.length - 3} more
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Right Panel - Upcoming & Details */}
            <div className="hidden xl:flex w-80 flex-col bg-slate-950 border-l border-slate-800 shrink-0">
                {selectedEvent ? (
                    <div className="flex-1 flex flex-col p-6 overflow-y-auto custom-scrollbar">
                        <div className="flex items-start justify-between mb-6">
                            <div className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-slate-800 border border-slate-700 text-slate-300">
                                {selectedEvent.type}
                            </div>
                            <button onClick={() => setSelectedEvent(null)} className="p-1 hover:bg-slate-800 rounded-md transition-colors text-slate-400"><X className="w-5 h-5"/></button>
                        </div>
                        
                        <h2 className="text-2xl font-bold text-white mb-2 leading-tight">{selectedEvent.title}</h2>
                        <div className="flex items-center gap-2 text-slate-400 text-sm mb-6">
                            <Clock className="w-4 h-4 text-primary-500"/>
                            <span>{format(new Date(selectedEvent.startTime), 'MMM d, yyyy • h:mm a')}</span>
                        </div>

                        {selectedEvent.meetingLink && (
                            <a href={selectedEvent.meetingLink} target="_blank" rel="noreferrer" className="flex items-center gap-3 w-full p-3 bg-primary-500/10 border border-primary-500/20 text-primary-400 hover:bg-primary-500/20 rounded-xl transition-colors mb-6 font-medium">
                                <Video className="w-5 h-5"/> Join Meeting
                            </a>
                        )}

                        {selectedEvent.description && (
                            <div className="mb-6">
                                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-2"><AlignLeft className="w-3 h-3"/> Description</h3>
                                <p className="text-sm text-slate-300 leading-relaxed bg-slate-900 border border-slate-800 p-4 rounded-xl">{selectedEvent.description}</p>
                            </div>
                        )}

                        <div className="mb-6">
                            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-2"><Users className="w-3 h-3"/> Attendees</h3>
                            <div className="space-y-3">
                                {selectedEvent.attendees.map(a => (
                                    <div key={a.user._id} className="flex items-center gap-3">
                                        {a.user.avatar ? <img src={a.user.avatar} className="w-8 h-8 rounded-full border border-slate-700"/> : <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center border border-slate-700"><User className="w-4 h-4 text-slate-400"/></div>}
                                        <div className="flex-1 min-w-0">
                                            <div className="text-sm font-medium text-slate-200 truncate">{a.user.name}</div>
                                            <div className="text-[10px] text-slate-500 uppercase">{a.status}</div>
                                        </div>
                                        {a.status === 'accepted' ? <Check className="w-4 h-4 text-green-500"/> : <Clock className="w-4 h-4 text-yellow-500"/>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col p-6 overflow-y-auto custom-scrollbar">
                        <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                            <Bell className="w-5 h-5 text-primary-500" /> Upcoming Schedule
                        </h2>
                        
                        <div className="space-y-4">
                            {upcomingEvents.length === 0 ? (
                                <div className="text-center py-10 opacity-50">
                                    <CalendarIcon className="w-10 h-10 mx-auto text-slate-500 mb-2"/>
                                    <p className="text-sm">No upcoming events!</p>
                                </div>
                            ) : upcomingEvents.map(ev => (
                                <div key={ev._id} onClick={() => setSelectedEvent(ev)} className="bg-slate-900 border border-slate-800 p-4 rounded-xl hover:border-primary-500/50 transition-colors cursor-pointer group">
                                    <div className="text-xs font-bold text-primary-500 mb-1">{format(new Date(ev.startTime), 'MMM d, h:mm a')}</div>
                                    <div className="font-semibold text-slate-200 group-hover:text-primary-400 transition-colors truncate">{ev.title}</div>
                                    <div className="text-xs text-slate-500 mt-2 flex items-center gap-2">
                                        <Users className="w-3 h-3"/> {ev.attendees?.length || 1} Participant(s) 
                                        {ev.meetingLink && <Video className="w-3 h-3 ml-2 text-primary-500"/>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* New Event Modal */}
            {showNewEventModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <form onSubmit={handleCreateSubmit} className="bg-slate-950 border border-slate-800 w-full max-w-lg rounded-2xl shadow-2xl p-6 relative overflow-y-auto max-h-[90vh]">
                        <button type="button" onClick={() => setShowNewEventModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white"><X className="w-5 h-5"/></button>
                        <h2 className="text-2xl font-bold text-white mb-6">Schedule Event</h2>
                        
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Event Title</label>
                                <input type="text" required value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-white focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all font-medium" placeholder="E.g. Weekly Sync" />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Type</label>
                                    <select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-white outline-none">
                                        <option>Meeting</option>
                                        <option>Deadline</option>
                                        <option>Interview</option>
                                        <option>Training Session</option>
                                        <option>Leave</option>
                                        <option>Company Holiday</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Visibility</label>
                                    <select value={formData.visibility} onChange={e => setFormData({...formData, visibility: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-white outline-none">
                                        <option value="org">Organization (Public)</option>
                                        <option value="team">Team Only</option>
                                        <option value="private">Private</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Start Time</label>
                                    <input type="datetime-local" required value={formData.startTime} onChange={e => setFormData({...formData, startTime: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-white outline-none [color-scheme:dark]" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">End Time</label>
                                    <input type="datetime-local" required value={formData.endTime} onChange={e => setFormData({...formData, endTime: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-white outline-none [color-scheme:dark]" />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Meeting Link (Optional)</label>
                                <div className="relative">
                                    <Video className="w-5 h-5 absolute left-3 top-3.5 text-slate-500"/>
                                    <input type="url" value={formData.meetingLink} onChange={e => setFormData({...formData, meetingLink: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 pl-10 text-white outline-none" placeholder="https://zoom.us/j/123..." />
                                </div>
                            </div>
                            
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Description</label>
                                <textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-white outline-none min-h-[100px] resize-none" placeholder="Agenda or notes..."></textarea>
                            </div>
                        </div>

                        <div className="mt-8 flex justify-end gap-3 border-t border-slate-800 pt-6">
                            <button type="button" onClick={() => setShowNewEventModal(false)} className="px-5 py-2.5 font-semibold text-slate-400 hover:text-white transition-colors">Cancel</button>
                            <button type="submit" disabled={loading} className="px-5 py-2.5 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-lg shadow-lg shadow-primary-500/20 transition-all disabled:opacity-50 flex items-center gap-2">
                                {loading ? 'Saving...' : 'Schedule Event'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
