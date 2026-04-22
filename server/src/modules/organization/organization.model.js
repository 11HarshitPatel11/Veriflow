const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Organization name is required'],
        unique: true,
        trim: true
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

module.exports = mongoose.model('Organization', organizationSchema);
