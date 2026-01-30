import { v4 as uuidv4 } from 'uuid';
import nodemailer from 'nodemailer';
import { dbRun, dbAll, dbGet } from '../config/db.js';
import { parseJson } from '../utils/parsers.js';
import { parseEmailList } from '../utils/validation.js';
import {
    ALERT_OUTBOX_BATCH_SIZE,
    ALERT_OUTBOX_POLL_SECONDS,
    ALERT_OUTBOX_RETRY_BASE_SECONDS,
    ALERT_OUTBOX_RETRY_MAX_SECONDS,
    ALERT_OUTBOX_MAX_ATTEMPTS
} from '../config/constants.js';

const resolveAlertRecipients = async (companyId) => {
    if (companyId) {
        const company = await dbGet(`SELECT alert_email, alert_recipients FROM companies WHERE id = ?`, [companyId]);
        const recipients = new Set();
        try {
            const rows = await dbAll(
                `SELECT email FROM company_alert_recipients WHERE company_id = ?`,
                [companyId]
            );
            rows.forEach((row) => recipients.add(row.email));
        } catch (e) {
            // fallback to stored CSV column
        }
        if (company?.alert_recipients) {
            const { emails } = parseEmailList(company.alert_recipients);
            emails.forEach((email) => recipients.add(email));
        }
        if (company?.alert_email) {
            const { emails } = parseEmailList(company.alert_email);
            emails.forEach((email) => recipients.add(email));
        }
        if (recipients.size) return Array.from(recipients);
        const admins = await dbAll(
            `SELECT email FROM users WHERE company_id = ? AND role = 'ADMIN'`,
            [companyId]
        );
        if (admins.length) return admins.map((row) => row.email);
    }
    const recipients = [];
    if (process.env.ALERT_EMAIL) recipients.push(process.env.ALERT_EMAIL);
    if (process.env.DEFAULT_SUPERADMIN_EMAIL) recipients.push(process.env.DEFAULT_SUPERADMIN_EMAIL);
    return [...new Set(recipients)];
};

export const getTransporter = () => {
    const transportOptions = {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true'
    };
    if (process.env.SMTP_USER) {
        transportOptions.auth = { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS };
    }
    if (process.env.SMTP_REQUIRE_TLS) {
        transportOptions.requireTLS = `${process.env.SMTP_REQUIRE_TLS}`.toLowerCase() === 'true';
    }
    if (process.env.SMTP_TLS_REJECT_UNAUTHORIZED) {
        transportOptions.tls = {
            rejectUnauthorized: `${process.env.SMTP_TLS_REJECT_UNAUTHORIZED}`.toLowerCase() !== 'false'
        };
    }
    return nodemailer.createTransport(transportOptions);
};

const deliverAlertEmail = async (alertPayload, companyId) => {
    const recipients = await resolveAlertRecipients(companyId);
    if (!recipients.length) {
        return { status: 'skipped', reason: 'no_recipients' };
    }
    if (!process.env.SMTP_HOST) {
        // console.log('EMAIL LOG', JSON.stringify({ to: recipients, ...alertPayload }, null, 2));
        return { status: 'skipped', reason: 'smtp_unconfigured' };
    }
    try {
        const transporter = getTransporter();
        await transporter.sendMail({
            from: process.env.ALERT_FROM || 'alerts@secureguard',
            to: recipients.join(','),
            subject: `Alerta SecureGuard: ${alertPayload.type}`,
            text: `Se detectó una alerta en ${alertPayload.hostname} (${alertPayload.deviceId}).\n\nDetalle:\n${JSON.stringify(alertPayload.details, null, 2)}`
        });
        return { status: 'sent' };
    } catch (err) {
        return { status: 'failed', error: err.message };
    }
}


export const deliverPasswordResetEmail = async (email, token) => {
    const resetLink = `http://localhost:5173/reset-password?token=${token}`;
    if (!process.env.SMTP_HOST) {
        console.log(`[MOCK EMAIL] To: ${email} | Subject: Password Reset | Link: ${resetLink}`);
        return { status: 'mocked' };
    }
    try {
        const transporter = getTransporter();
        await transporter.sendMail({
            from: process.env.ALERT_FROM || 'admin@secureguard',
            to: email,
            subject: 'Restablecer contraseña - SecureGuard',
            text: `Has solicitado restablecer tu contraseña.\n\nPara continuar, haz clic en el siguiente enlace:\n${resetLink}\n\nSi no fuiste tú, ignora este mensaje.\nEl enlace expira en 1 hora.`
        });
        return { status: 'sent' };
    } catch (err) {
        console.error('Password reset email failed', err);
        return { status: 'failed', error: err.message };
    }
};

export const deliverWelcomeEmail = async (email, name, role, tempPassword) => {
    if (!process.env.SMTP_HOST) {
        // console.log(`[MOCK EMAIL] To: ${email} | Subject: Welcome to SecureGuard | Content: Role=${role}, Password=${tempPassword}`);
        return { status: 'mocked' };
    }
    try {
        const transporter = getTransporter();
        const loginUrl = `${process.env.PUBLIC_BASE_URL || 'http://localhost:4000'}/login`; // Ideally frontend URL
        await transporter.sendMail({
            from: process.env.ALERT_FROM || 'admin@secureguard',
            to: email,
            subject: 'Bienvenido a SecureGuard',
            text: `Hola ${name},\n\nSe ha creado tu cuenta en SecureGuard con el rol: ${role}.\n\nTus credenciales temporales son:\nUsuario: ${email}\nContraseña: ${tempPassword}\n\nIngresa aquí: ${loginUrl}\n\nPor favor cambia tu contraseña al ingresar.`
        });
        return { status: 'sent' };
    } catch (err) {
        console.error('Failed to send welcome email', err);
        return { status: 'failed', error: err.message };
    }
};

export const notifySystemFailure = async (errorObj, context = 'Backend System') => {
    const superAdminEmail = process.env.DEFAULT_SUPERADMIN_EMAIL;
    if (!superAdminEmail) return;

    if (!process.env.SMTP_HOST) {
        console.error(`[MOCK CRITICAL ALERT] To: ${superAdminEmail} | Error: ${errorObj.message}`);
        return { status: 'mocked' };
    }

    try {
        const transporter = getTransporter();
        await transporter.sendMail({
            from: process.env.ALERT_FROM || 'system@secureguard',
            to: superAdminEmail,
            subject: `CRITICAL SYSTEM FAILURE: ${context}`,
            text: `Se ha detectado un fallo crítico en el sistema.\n\nContexto: ${context}\nError: ${errorObj.message}\nStack: ${errorObj.stack}\n\nPor favor revise los logs del servidor inmediatamente.`
        });
        return { status: 'sent' };
    } catch (err) {
        console.error('Failed to send system alert', err);
        // Do not throw to avoid loops
    }
};

const formatAlertText = (alertPayload, companyName) => {
    const base = `[SecureGuard] ${alertPayload.type} en ${alertPayload.hostname || alertPayload.deviceId}`;
    const companyPart = companyName ? ` (${companyName})` : '';
    const scorePart = alertPayload.score ? ` score=${alertPayload.score}` : '';
    return `${base}${companyPart}${scorePart}`;
};

const deliverAlertWebhook = async (alertPayload, companyId) => {
    try {
        const company = companyId ? await dbGet(`SELECT name, webhook_url, webhook_type FROM companies WHERE id = ?`, [companyId]) : null;
        const ALERT_WEBHOOK_URL = company?.webhook_url || process.env.ALERT_WEBHOOK_URL;
        const ALERT_WEBHOOK_TYPE = company?.webhook_type || process.env.ALERT_WEBHOOK_TYPE || 'slack';

        if (!ALERT_WEBHOOK_URL) return { status: 'skipped', reason: 'webhook_unconfigured' };

        const text = formatAlertText(alertPayload, company?.name || null);
        let payload;

        if (ALERT_WEBHOOK_TYPE === 'teams') {
            // Microsoft Teams Adaptive Card
            const color = alertPayload.severity === 'high' ? 'Attention' : 'Warning'; // Red or Yellow
            const dashboardUrl = `${process.env.PUBLIC_BASE_URL || 'http://localhost:5173'}/alerts/${alertPayload.id}`;

            payload = {
                type: "message",
                attachments: [
                    {
                        contentType: "application/vnd.microsoft.card.adaptive",
                        contentUrl: null,
                        content: {
                            "$schema": "http://adaptivecards.io/schemas/adaptive-card.json",
                            "type": "AdaptiveCard",
                            "version": "1.4",
                            "msteams": {
                                "width": "Full"
                            },
                            "body": [
                                {
                                    "type": "Container",
                                    "items": [
                                        {
                                            "type": "TextBlock",
                                            "text": `🚨 ${alertPayload.type.toUpperCase()}`,
                                            "weight": "Bolder",
                                            "size": "Medium",
                                            "color": color
                                        },
                                        {
                                            "type": "TextBlock",
                                            "text": `Severity: ${alertPayload.severity.toUpperCase()}`,
                                            "isSubtle": true,
                                            "spacing": "None"
                                        }
                                    ]
                                },
                                {
                                    "type": "Container",
                                    "spacing": "Medium",
                                    "items": [
                                        {
                                            "type": "FactSet",
                                            "facts": [
                                                { "title": "Device:", "value": alertPayload.hostname || alertPayload.deviceId },
                                                { "title": "Company:", "value": company?.name || "Unknown" },
                                                { "title": "Risk Score:", "value": String(alertPayload.score || 0) },
                                                { "title": "Time:", "value": new Date().toISOString() }
                                            ]
                                        }
                                    ]
                                }
                            ],
                            "actions": [
                                {
                                    "type": "Action.OpenUrl",
                                    "title": "View in Dashboard",
                                    "url": dashboardUrl
                                }
                            ]
                        }
                    }
                ]
            };
        } else {
            // Default / Slack format
            payload = {
                text,
                attachments: [
                    {
                        color: alertPayload.severity === 'high' ? '#e11d48' : '#f59e0b',
                        fields: [
                            { title: 'Device', value: alertPayload.hostname || alertPayload.deviceId || 'unknown', short: true },
                            { title: 'Type', value: alertPayload.type || 'alert', short: true }
                        ]
                    }
                ]
            };
        }
        const response = await fetch(ALERT_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            return { status: 'failed', error: `${response.status} ${response.statusText}` };
        }
        return { status: 'sent' };
    } catch (err) {
        return { status: 'failed', error: err.message };
    }
};

const enqueueAlertOutbox = async (alertPayload, companyId) => {
    const now = Date.now();
    const rows = [];
    rows.push({
        id: `outbox-${uuidv4()}`,
        channel: 'email',
        status: 'pending'
    });
    if (process.env.ALERT_WEBHOOK_URL) {
        rows.push({
            id: `outbox-${uuidv4()}`,
            channel: 'webhook',
            status: 'pending'
        });
    }
    const payloadJson = JSON.stringify(alertPayload);
    for (const row of rows) {
        await dbRun(
            `INSERT INTO alert_outbox (id, company_id, alert_id, channel, payload_json, status, attempt_count, next_attempt_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                row.id,
                companyId || null,
                alertPayload.id || null,
                row.channel,
                payloadJson,
                row.status,
                0,
                now,
                now,
                now
            ]
        );
    }
};

export const processOutboxRow = async (row) => {
    const now = Date.now();
    const attemptCount = Number(row.attempt_count || 0) + 1;
    await dbRun(
        `UPDATE alert_outbox SET status = ?, attempt_count = ?, updated_at = ? WHERE id = ?`,
        ['processing', attemptCount, now, row.id]
    );
    const payload = parseJson(row.payload_json, null) || {};
    let result = { status: 'failed', error: 'unknown_channel' };
    if (row.channel === 'email') {
        result = await deliverAlertEmail(payload, row.company_id);
    } else if (row.channel === 'webhook') {
        result = await deliverAlertWebhook(payload, row.company_id);
    }
    if (result.status === 'sent' || result.status === 'skipped') {
        await dbRun(
            `UPDATE alert_outbox SET status = ?, last_error = ?, updated_at = ? WHERE id = ?`,
            [result.status, result.reason || null, now, row.id]
        );
        return;
    }
    const nextDelay = Math.min(
        ALERT_OUTBOX_RETRY_MAX_SECONDS,
        ALERT_OUTBOX_RETRY_BASE_SECONDS * Math.pow(2, Math.max(0, attemptCount - 1))
    );
    if (attemptCount >= ALERT_OUTBOX_MAX_ATTEMPTS) {
        await dbRun(
            `UPDATE alert_outbox SET status = ?, last_error = ?, next_attempt_at = ?, updated_at = ? WHERE id = ?`,
            ['failed', result.error || 'delivery_failed', now + nextDelay * 1000, now, row.id]
        );
    } else {
        await dbRun(
            `UPDATE alert_outbox SET status = ?, last_error = ?, next_attempt_at = ?, updated_at = ? WHERE id = ?`,
            ['retry', result.error || 'delivery_failed', now + nextDelay * 1000, now, row.id]
        );
    }
};

export const processOutboxBatch = async () => {
    const now = Date.now();
    const rows = await dbAll(
        `SELECT * FROM alert_outbox WHERE status IN ('pending', 'retry') AND (next_attempt_at IS NULL OR next_attempt_at <= ?) ORDER BY next_attempt_at ASC LIMIT ?`,
        [now, Math.max(1, ALERT_OUTBOX_BATCH_SIZE)]
    );
    for (const row of rows) {
        try {
            await processOutboxRow(row);
        } catch (err) {
            console.warn('Outbox delivery failed', err.message);
        }
    }
};

export const scheduleAlertOutbox = () => {
    if (ALERT_OUTBOX_POLL_SECONDS <= 0) return;
    processOutboxBatch().catch(() => undefined);
    setInterval(() => {
        processOutboxBatch().catch(() => undefined);
    }, Math.max(5, ALERT_OUTBOX_POLL_SECONDS) * 1000);
};

export const notifyAlert = async (alertPayload, companyId) => {
    try {
        await enqueueAlertOutbox(alertPayload, companyId);
        await processOutboxBatch();
    } catch (err) {
        console.warn('Alert notify failed', err.message);
    }
};
