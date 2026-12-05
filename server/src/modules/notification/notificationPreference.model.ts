import mongoose, { Schema, Document, Types } from 'mongoose';

export type NotificationPriority = 'urgent' | 'normal' | 'low';
export type NotificationChannel = 'in_app' | 'email' | 'both';

export interface TypeOverride {
    priority?: NotificationPriority;
    channel?: NotificationChannel;
}

export interface INotificationPreference extends Document {
    userId: Types.ObjectId;
    orgId: Types.ObjectId;
    quietHoursStart: number;
    quietHoursEnd: number;
    timezone: string;
    emailEnabled: boolean;
    batchWindowMinutes: number;
    preferences: Record<string, TypeOverride>;
    createdAt: Date;
    updatedAt: Date;
}

const typeOverrideSchema = new Schema<TypeOverride>(
    {
        priority: {
            type: String,
            enum: ['urgent', 'normal', 'low'],
        },
        channel: {
            type: String,
            enum: ['in_app', 'email', 'both'],
        },
    },
    { _id: false }
);

const notificationPreferenceSchema = new Schema<INotificationPreference>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        orgId: {
            type: Schema.Types.ObjectId,
            ref: 'Organization',
            required: true,
            index: true,
        },
        quietHoursStart: {
            type: Number,
            min: 0,
            max: 23,
            default: 22,
        },
        quietHoursEnd: {
            type: Number,
            min: 0,
            max: 23,
            default: 8,
        },
        timezone: {
            type: String,
            default: 'UTC',
            trim: true,
        },
        emailEnabled: {
            type: Boolean,
            default: true,
        },
        batchWindowMinutes: {
            type: Number,
            min: 15,
            max: 240,
            default: 60,
        },
        preferences: {
            type: Map,
            of: typeOverrideSchema,
            default: () => ({}),
        },
    },
    {
        timestamps: true,
    }
);

notificationPreferenceSchema.index({ userId: 1, orgId: 1 }, { unique: true });

export const NotificationPreference =
    (mongoose.models.NotificationPreference as mongoose.Model<INotificationPreference>) ||
    mongoose.model<INotificationPreference>(
        'NotificationPreference',
        notificationPreferenceSchema
    );

export function serializePreference(doc: unknown) {
    const plain =
        doc && typeof (doc as { toObject?: () => Record<string, unknown> }).toObject === 'function'
            ? (doc as { toObject: () => Record<string, unknown> }).toObject()
            : (doc as Record<string, unknown>);
    const rawPrefs = plain.preferences;
    const preferences =
        rawPrefs instanceof Map ? Object.fromEntries(rawPrefs.entries()) : rawPrefs || {};
    return {
        ...plain,
        preferences,
    } as Record<string, unknown> & {
        quietHoursStart: number;
        quietHoursEnd: number;
        timezone: string;
        emailEnabled: boolean;
        batchWindowMinutes: number;
        preferences: Record<string, TypeOverride>;
    };
}

export async function getOrCreatePreference(userId: string, orgId: string) {
    const existing = await NotificationPreference.findOne({ userId, orgId });
    if (existing) {
        return serializePreference(existing);
    }
    const created = await NotificationPreference.findOneAndUpdate(
        { userId, orgId },
        { $setOnInsert: { userId, orgId } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return serializePreference(created);
}
