import 'dotenv/config';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const config = {
    env: process.env.NODE_ENV || 'development',
    port: process.env.PORT || 3001,
    dbPath: process.env.DB_PATH
        ? (process.env.DB_PATH.startsWith('/') ? process.env.DB_PATH : join(__dirname, process.env.DB_PATH))
        : join(__dirname, '..', '..', 'compurest.db'),
    jwtSecret: process.env.JWT_SECRET || 'dev_secret',
    corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174,http://localhost:5175').split(','),
    rateLimit: {
        windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
        max: parseInt(process.env.RATE_LIMIT_MAX) || 200
    }
};
