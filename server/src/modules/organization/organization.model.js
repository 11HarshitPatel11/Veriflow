const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Organization name is required'],
        unique: true,
        trim: true
    },
    nameLower: {
        type: String,
        required: true,
        unique: true,
        sparse: true,
        lowercase: true,
        trim: true,
        index: true
    },
    description: {
        type: String,
        trim: true
    },
    integrations: {
        emailNotifications: { type: Boolean, default: true }
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

organizationSchema.pre('validate', function (next) {
    if (this.name && !this.nameLower) {
        this.nameLower = this.name.trim().toLowerCase();
    }
    next();
});

module.exports = mongoose.model('Organization', organizationSchema);
