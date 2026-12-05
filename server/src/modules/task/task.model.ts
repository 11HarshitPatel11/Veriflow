import mongoose, { Schema, Document, Types } from 'mongoose';

export const TASK_STATUSES = [
    'backlog',
    'todo',
    'in_progress',
    'in_review',
    'done',
    'canceled',
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['none', 'low', 'medium', 'high', 'urgent'] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface ITaskGate {
    workflowId: Types.ObjectId;
    requiredStatus: 'APPROVED';
    openedAt: Date;
    resolvedAt?: Date | null;
    resolvedBy?: Types.ObjectId | null;
    resolutionReason?: 'APPROVED' | 'REJECTED' | null;
}

export interface IHealthScore {
    score: number;
    reasons: string[];
    computedAt: Date | null;
}

export interface ITask extends Document {
    orgId: Types.ObjectId;
    projectId: Types.ObjectId;
    number: number;
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    assigneeId: Types.ObjectId | null;
    reporterId: Types.ObjectId;
    labels: string[];
    estimateHours: number;
    dueDate: Date | null;
    blockedBy: Types.ObjectId[];
    order: string;
    version: number;
    startedAt: Date | null;
    completedAt: Date | null;
    archivedAt: Date | null;
    isDecision: boolean;
    gate?: ITaskGate;
    healthScore: IHealthScore;
    createdAt: Date;
    updatedAt: Date;
}

const taskSchema = new Schema<ITask>(
    {
        orgId: {
            type: Schema.Types.ObjectId,
            ref: 'Organization',
            required: true,
            index: true,
        },
        projectId: {
            type: Schema.Types.ObjectId,
            ref: 'Project',
            required: true,
        },
        number: {
            type: Number,
            required: true,
            min: 1,
        },
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200,
        },
        description: {
            type: String,
            default: '',
            maxlength: 10000,
        },
        status: {
            type: String,
            enum: TASK_STATUSES,
            default: 'backlog',
            required: true,
        },
        priority: {
            type: String,
            enum: TASK_PRIORITIES,
            default: 'none',
            required: true,
        },
        assigneeId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            default: null,
        },
        reporterId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        labels: {
            type: [String],
            default: [],
            validate: {
                validator: (arr: string[]) => Array.isArray(arr) && arr.length <= 10,
                message: 'A task can have at most 10 labels',
            },
        },
        estimateHours: {
            type: Number,
            default: 0,
            min: 0,
        },
        dueDate: {
            type: Date,
            default: null,
        },
        blockedBy: {
            type: [{ type: Schema.Types.ObjectId, ref: 'Task' }],
            default: [],
            validate: {
                validator: (arr: Types.ObjectId[]) => Array.isArray(arr) && arr.length <= 20,
                message: 'A task can have at most 20 blockers',
            },
        },
        order: {
            type: String,
            required: true,
        },
        version: {
            type: Number,
            default: 1,
            required: true,
        },
        startedAt: {
            type: Date,
            default: null,
        },
        completedAt: {
            type: Date,
            default: null,
        },
        archivedAt: {
            type: Date,
            default: null,
        },
        isDecision: {
            type: Boolean,
            default: false,
        },
        gate: {
            type: new Schema<ITaskGate>(
                {
                    workflowId: {
                        type: Schema.Types.ObjectId,
                        ref: 'Workflow',
                        required: true,
                    },
                    requiredStatus: {
                        type: String,
                        enum: ['APPROVED'],
                        default: 'APPROVED',
                    },
                    openedAt: {
                        type: Date,
                        required: true,
                    },
                    resolvedAt: {
                        type: Date,
                        default: null,
                    },
                    resolvedBy: {
                        type: Schema.Types.ObjectId,
                        ref: 'User',
                        default: null,
                    },
                    resolutionReason: {
                        type: String,
                        enum: ['APPROVED', 'REJECTED'],
                        default: null,
                    },
                },
                { _id: false }
            ),
            default: undefined,
        },
        healthScore: {
            type: new Schema<IHealthScore>(
                {
                    score: {
                        type: Number,
                        min: 0,
                        max: 100,
                        default: 100,
                    },
                    reasons: {
                        type: [String],
                        default: [],
                    },
                    computedAt: {
                        type: Date,
                        default: null,
                    },
                },
                { _id: false }
            ),
            default: () => ({ score: 100, reasons: [], computedAt: null }),
        },
    },
    {
        timestamps: true,
    }
);

taskSchema.index({ orgId: 1, projectId: 1, status: 1, order: 1 });
taskSchema.index({ orgId: 1, assigneeId: 1, dueDate: 1 });
taskSchema.index({ orgId: 1, 'gate.workflowId': 1 });
taskSchema.index({ orgId: 1, 'healthScore.score': 1 });
taskSchema.index({ orgId: 1, projectId: 1, number: 1 }, { unique: true });
taskSchema.index({ title: 'text', description: 'text' });

export const Task =
    (mongoose.models.Task as mongoose.Model<ITask>) ||
    mongoose.model<ITask>('Task', taskSchema);
