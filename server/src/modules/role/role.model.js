const mongoose = require('mongoose');

const permissionSchema = new mongoose.Schema({
    module: {
        type: String, // e.g., 'workflow', 'user', 'organization'
        required: true
    },
    actions: [{
        type: String // e.g., 'create', 'read', 'update', 'delete', 'approve'
    }]
}, { _id: false });

const roleSchema = new mongoose.Schema({
    orgId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
        index: true
    },
    name: {
        type: String,
        required: [true, 'Role name is required'],
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    permissions: [permissionSchema],
    isSystem: {
        type: Boolean, // System roles like ADMIN cannot be deleted
        default: false
    }
}, {
    timestamps: true
});

// Ensure unique role names per organization
roleSchema.index({ orgId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Role', roleSchema);
