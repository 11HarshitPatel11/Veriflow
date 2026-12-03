import mongoose, { Schema, Document, Types } from 'mongoose';

export type ProjectStatus = 'active' | 'archived';

export interface IProject extends Document {
    orgId: Types.ObjectId;
    key: string;
    name: string;
    description: string;
    status: ProjectStatus;
    leadId: Types.ObjectId | null;
    taskCounter: number;
    createdBy: Types.ObjectId;
    archivedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
    {
        orgId: {
            type: Schema.Types.ObjectId,
            ref: 'Organization',
            required: true,
            index: true,
        },
        key: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
            match: [/^[A-Z]{2,5}$/, 'Project key must be 2 to 5 uppercase letters'],
        },
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 120,
        },
        description: {
            type: String,
            default: '',
            trim: true,
            maxlength: 2000,
        },
        status: {
            type: String,
            enum: ['active', 'archived'],
            default: 'active',
        },
        leadId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            default: null,
        },
        taskCounter: {
            type: Number,
            default: 0,
            min: 0,
        },
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        archivedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

projectSchema.index({ orgId: 1, key: 1 }, { unique: true });
projectSchema.index({ orgId: 1, status: 1 });

export const Project =
    (mongoose.models.Project as mongoose.Model<IProject>) ||
    mongoose.model<IProject>('Project', projectSchema);

/**
 * Atomically increments and returns the next sequential per-project task number.
 */
export async function allocateNextTaskNumber(projectId: string, orgId: string): Promise<number> {
    const updated = await Project.findOneAndUpdate(
        { _id: projectId, orgId },
        { $inc: { taskCounter: 1 } },
        { new: true }
    );
    if (!updated) {
        throw new Error('Project not found in organization');
    }
    return updated.taskCounter;
}
