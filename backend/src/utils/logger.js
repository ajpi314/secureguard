import winston from 'winston';

const { combine, timestamp, json, colorize, printf } = winston.format;

const logFormat = process.env.NODE_ENV === 'production'
    ? combine(timestamp(), json())
    : combine(
        colorize(),
        timestamp(),
        printf(({ level, message, timestamp, ...meta }) => {
            const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
            return `${timestamp} [${level}]: ${message} ${metaStr}`;
        })
    );

import 'winston-daily-rotate-file';

const transports = [
    new winston.transports.Console()
];

if (process.env.NODE_ENV === 'production' || process.env.ENABLE_FILE_LOGS === 'true') {
    transports.push(
        new winston.transports.DailyRotateFile({
            filename: 'logs/error-%DATE%.log',
            datePattern: 'YYYY-MM-DD',
            zippedArchive: true,
            maxSize: '20m',
            maxFiles: '14d',
            level: 'error',
        }),
        new winston.transports.DailyRotateFile({
            filename: 'logs/combined-%DATE%.log',
            datePattern: 'YYYY-MM-DD',
            zippedArchive: true,
            maxSize: '20m',
            maxFiles: '14d',
        })
    );
}

export const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: logFormat,
    transports: transports,
});

// Stream for Morgan if heavily used, or generic request logger
export const httpLoggerStream = {
    write: (message) => {
        logger.info(message.trim());
    },
};
