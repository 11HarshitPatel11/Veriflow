const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');

// Strict permission item schema matching modules and action enums from Role model and system services
const rolePermissionSchema = z.object({
    module: z.enum([
        'WORKFLOWS', 'COMMUNICATION', 'CALENDAR', 'AUDIT', 'MEMBERS', 'ROLES', 'SETTINGS',
        'workflow', 'communication', 'calendar', 'audit', 'members', 'roles', 'settings', 'user', 'organization'
    ]),
    actions: z.array(
        z.enum([
            'CREATE', 'READ', 'UPDATE', 'DELETE', 'APPROVE', 'ADMIN',
            'create', 'read', 'update', 'delete', 'approve', 'admin'
        ])
    ).min(1, 'At least one action is required')
}).strict();

// Leniency explanation: permissions is optional and defaults to empty array to allow creating role shell before assigning permissions
const createRoleSchema = z.object({
    body: z.object({
        name: z.string().trim().min(1, 'Role name is required').max(50),
        description: z.string().trim().max(500).optional(),
        permissions: z.array(rolePermissionSchema).optional().default([])
    }).strict()
});

// Leniency explanation: all fields optional on update to support partial patching of role properties
const updateRoleSchema = z.object({
    params: z.object({
        id: objectIdSchema
    }),
    body: z.object({
        name: z.string().trim().min(1).max(50).optional(),
        description: z.string().trim().max(500).optional(),
        permissions: z.array(rolePermissionSchema).optional()
    }).strict()
});

const deleteRoleSchema = z.object({
    params: z.object({
        id: objectIdSchema
    })
});

module.exports = {
    rolePermissionSchema,
    createRoleSchema,
    updateRoleSchema,
    deleteRoleSchema
};
