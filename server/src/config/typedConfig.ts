import { env } from './env';

export interface AppConfig {
    env: 'development' | 'test' | 'production';
    port: number;
    mongoUri: string;
    jwtSecret: string;
    jwtExpiresIn: string;
    redisUrl?: string;
    emailDriver: 'log' | 'resend' | 'mailpit';
    resendApiKey?: string;
    emailFrom: string;
    workerInline: boolean;
    frontendUrl: string;
    apiBaseUrl?: string;
    isProduction: boolean;
    isDevelopment: boolean;
    isTest: boolean;
}

/**
 * Typed configuration accessor for new TypeScript modules.
 * Reads validated configuration from the central Zod env schema.
 */
class TypedConfigService {
    private readonly config: AppConfig;

    constructor() {
        this.config = {
            env: env.NODE_ENV,
            port: env.PORT,
            mongoUri: env.MONGO_URI,
            jwtSecret: env.JWT_SECRET,
            jwtExpiresIn: env.JWT_EXPIRES_IN,
            redisUrl: env.REDIS_URL,
            emailDriver: env.EMAIL_DRIVER,
            resendApiKey: env.RESEND_API_KEY,
            emailFrom: env.EMAIL_FROM,
            workerInline: env.WORKER_INLINE,
            frontendUrl: env.FRONTEND_URL,
            apiBaseUrl: env.API_BASE_URL,
            isProduction: env.NODE_ENV === 'production',
            isDevelopment: env.NODE_ENV === 'development',
            isTest: env.NODE_ENV === 'test'
        };
    }

    public get<K extends keyof AppConfig>(key: K): AppConfig[K] {
        return this.config[key];
    }

    public getAll(): Readonly<AppConfig> {
        return Object.freeze({ ...this.config });
    }

    public get isProduction(): boolean {
        return this.config.isProduction;
    }

    public get emailDriver(): 'log' | 'resend' | 'mailpit' {
        return this.config.emailDriver;
    }
}

export const typedConfig = new TypedConfigService();
export default typedConfig;
