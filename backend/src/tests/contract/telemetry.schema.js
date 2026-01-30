import Joi from 'joi';

/*
  Strict Contract Definition for SecureGuard Agent Telemetry.
  This schema represents the "Law" that the C# Agent must obey.
  Any deviation from this schema is considered a breaking change.
*/

export const telemetrySchema = Joi.object({
    deviceId: Joi.string().max(128).required(),
    companyId: Joi.string().max(128).required(), // Crucial: Must be present
    hostname: Joi.string().max(128).allow('', null),
    username: Joi.string().max(128).allow('', null),
    os: Joi.string().allow('', null),
    ip: Joi.string().allow('', null),
    agentVersion: Joi.string().allow('', null),
    status: Joi.string().valid('online', 'offline', 'idle').default('online'),

    // Performance Metrics
    cpu_usage: Joi.number().min(0).max(100),
    ram_usage: Joi.number().min(0).max(100),
    disk_usage: Joi.number().min(0).max(100),

    // Network Stats
    bytesSentTotal: Joi.number().min(0),
    bytesRecvTotal: Joi.number().min(0),
    metrics: Joi.object({
        deltaSent: Joi.number().min(0),
        deltaRecv: Joi.number().min(0)
    }).unknown(true),

    // Advanced Data
    connections: Joi.array().items(Joi.object({
        remoteIp: Joi.string().required(),
        port: Joi.number().integer().min(0).max(65535),
        processName: Joi.string().allow(null, ''),
        bytesSent: Joi.number().min(0),
        bytesRecv: Joi.number().min(0),
        domain: Joi.string().allow(null, ''),
        confidence: Joi.number().min(0).max(1)
    })).default([]),

    timestamp: Joi.date().iso()
}).unknown(true); // Allow extra fields for forward compatibility, but enforce core contract
