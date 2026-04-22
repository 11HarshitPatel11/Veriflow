const mongoose = require('mongoose');

const attendeeSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'accepted', 'declined', 'tentative'],
        default: 'pending'
    }
}, { _id: false });

const reminderSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: ['email', 'in-app'],
        default: 'in-app'
    },
    minutesBefore: {
        type: Number,
        required: true
    }
}, { _id: false });

const eventSchema = new mongoose.Schema({
    orgId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    type: {
        type: String,
        enum: ['Meeting', 'Deadline', 'Reminder', 'Leave', 'Company Holiday', 'Interview', 'Training Session'],
        default: 'Meeting'
    },
    startTime: {
        type: Date,
        required: true
    },
    endTime: {
        type: Date,
        required: true
    },
    timezone: {
        type: String,
        default: 'UTC'
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    attendees: [attendeeSchema],
    status: {
        type: String,
        enum: ['scheduled', 'cancelled', 'completed'],
        default: 'scheduled'
    },
    meetingLink: {
        type: String,
        trim: true
    },
    location: {
        type: String,
        trim: true
    },
    recurrence: {
        type: String,
        enum: ['none', 'daily', 'weekly', 'monthly', 'yearly'],
        default: 'none'
    },
    reminders: [reminderSchema],
    visibility: {
        type: String,
        enum: ['private', 'team', 'org'],
        default: 'org'
    }
}, { timestamps: true });

// For fast querying
eventSchema.index({ orgId: 1, startTime: 1, endTime: 1 });
eventSchema.index({ orgId: 1, 'attendees.user': 1 });

module.exports = mongoose.model('Event', eventSchema);
