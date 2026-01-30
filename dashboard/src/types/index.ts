// This file will contain the extracted types
export type Role = 'SUPERADMIN' | 'ADMIN' | 'ANALYST' | 'HR' | 'USER';
export type Theme = 'light' | 'dark';
export type Language = 'es' | 'en' | 'pt';
export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
    id: string;
    message: string;
    type: ToastType;
}

export type AlertStatus = 'active' | 'new' | 'investigating' | 'resolved' | 'false_positive';
export type ReportRange = '24h' | '7d' | '30d' | '90d' | 'custom';

export interface Alert {
    id: string;
    deviceId: string;
    hostname: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    score: number;
    status: AlertStatus;
    type: string;
    timestamp: string;
    assignedTo?: string;
    description?: string;
    details?: string;
    evidence?: string[];
    aiConfidence?: number;
    resolvedAt?: string;
    createdAt?: string;
    slaMinutes?: number;
    occurrenceCount?: number;
    lastOccurrenceAt?: number;
}

export interface Organization {
    id: string;
    name: string;
    plan: 'BASIC' | 'PRO' | 'ENTERPRISE';
    deviceLimit: number;
    alertEmail?: string;
    alertRecipients?: string;
    apiKey?: string;
    webhookUrl?: string;
    webhookType?: string;
    reportFrequency?: string;
    reportRecipients?: string;
}

export interface AlertRecipient {
    email: string;
    addedAt?: number;
    addedBy?: string;
    addedByEmail?: string;
}

export interface User {
    id: string;
    name: string;
    email: string;
    role: Role;
    organizationId: string;
    lastLogin: string;
    mfaEnabled: boolean;
    consentAccepted?: boolean;
}

export interface DeletedUser {
    id: string;
    userId: string;
    companyId: string;
    name: string;
    email: string;
    role: Role;
    deletedAt: number;
    deletedBy?: string;
    deletedByEmail?: string;
}

export interface AnalystOption {
    id: string;
    name: string;
}

export interface ProcessInfo {
    pid: number;
    name: string;
    bytesSent: number;
    bytesRecv: number;
    workingSet?: number;
    isSuspicious: boolean;
    category: string;
    dataConfidence?: number;
    dataSource?: string;
}

export interface ConnectionStats {
    total?: number;
    estimated?: number;
    estatsCoverage?: number;
    dnsCoverage?: number;
}

export interface NetworkConn {
    remoteIp: string;
    domain: string;
    port: number;
    bytesSent: number;
    bytesRecv: number;
    isNew: boolean;
    timestamp: string;
    pid?: number;
    processName?: string;
    isEstimated?: boolean;
    dataConfidence?: number;
    domainConfidence?: number;
    confidence?: number;
    domainSource?: string;
}

export interface TelemetryEntry {
    ts: number;
    bytesSentTotal: number;
    bytesRecvTotal: number;
    bytesSentDelta: number;
    bytesRecvDelta: number;
    topProcesses: ProcessInfo[];
    connections: NetworkConn[];
    activityTags: string[];
    recentWorkFiles: string[];
    connectionStats?: ConnectionStats | null;
}

export interface AttendanceConfig {
    shiftStart: string;
    shiftEnd: string;
    lunchStart: string;
    lunchDuration: number;
}

export interface AttendanceStatus {
    actualArrival: string;
    isLate: boolean;
    actualLunchDuration: number;
    isLunchExtended: boolean;
}

export interface Device {
    id: string;
    organizationId: string;
    hostname: string;
    user: string;
    userRole: string; // 'Developer' | 'HR' | 'Finance' | ...
    attendanceConfig: AttendanceConfig;
    attendanceStatus: AttendanceStatus;
    assignedUserId?: string;
    assignedUserName?: string;
    assignedUserEmail?: string;
    assignedAt?: number;
    status: 'online' | 'offline' | 'warning' | 'critical';
    cpu: number;
    ram: number;
    disk: number;
    networkUp: number;
    networkDown: number;
    riskScore: number;
    lastSeen: string;
    os: string;
    ip: string;
    location: string;
    agentVersion: string;
    tags: string[];
    firewallStatus: boolean;
    lastScan: string;
    currentWindow: string; // Active window title
    idleTime: number; // Seconds
    productivityScore: number; // 0-100
    recentActivity: any[]; // Audit logs
    fileLogs: any[]; // Sensitive file access
    screenshots: any[]; // Evidence
    playbooks: any[]; // Active response playbooks
    topProcesses: ProcessInfo[];
    connections: NetworkConn[];
    vulnerabilities: any[]; // CVEs
    aiInsights: any[]; // AI-driven anomaly detection
    workHours?: string;
    bytesSentTotal: number;
    bytesRecvTotal: number;
    connectionStats?: ConnectionStats | null;
    riskFactors?: string[];
    assignedBy?: string;
    assignedByEmail?: string;
    activityTags?: string[];
    trustScore?: number;
    riskTrend?: 'up' | 'down' | 'stable';
    department?: string;
    encryptionStatus?: boolean;
    recentWorkFiles?: string[];
}

export interface ScheduleDay {
    id: string;
    enabled: boolean;
    shiftStart: string;
    shiftEnd: string;
    lunchStart: string;
    lunchDuration: number;
}

export interface CompanySchedule {
    timezone: string;
    toleranceMinutes: number;
    lunchToleranceMinutes: number;
    days: ScheduleDay[];
}

export interface CompanyPolicyConfig {
    alertScoreThreshold?: number;
    alertSeverityHighThreshold?: number;
    uploadSpikeMb?: number;
    afterHoursMb?: number;
    uploadRatioMb?: number;
    uploadRatioMultiplier?: number;
    newDestMb?: number;
    newDestMinMb?: number;
    newDestFanoutCount?: number;
    destFanoutCount?: number;
    connFanoutCount?: number;
    rawIpMb?: number;
    suspiciousProcMb?: number;
    cloudAppThresholdMb?: number;
    baselineUploadMultiplier?: number;
    baselineDestMultiplier?: number;
    baselineRawIpMultiplier?: number;
    baselineLookbackDays?: number;
    baselineMinSamples?: number;
    baselineRefreshMinutes?: number;
    baselineByHourEnabled?: boolean;
    baselineByWeekdayEnabled?: boolean;
    baselineHourMinSamples?: number;
    timezoneOffsetMinutes?: number;
    roleBaselineMultipliers?: Record<string, number>;
    destinationConsistentMinCount?: number;
    destinationConsistentMinDays?: number;
    destinationTrustTtlDays?: number;
    riskyCategoryMb?: number;
    trustedCategories?: string[];
    riskyCategories?: string[];
    minConnectionConfidence?: number;
    minDomainConfidence?: number;
    minEstatsCoverage?: number;
    minDnsCoverage?: number;
    qualityScoreScaleMin?: number;
    uploadSmoothingAlpha?: number;
    suspiciousProcesses?: string[];
    cloudDomains?: string[];
}

export interface PolicyRule {
    id: string;
    name: string;
    description: string;
    enabled: boolean;
}

export interface AuditEvent {
    id: string;
    ts: number;
    actor: string;
    action: string;
    meta?: string;
}

export interface DestinationEntry {
    destination: string;
    category?: string;
    trustLevel?: string;
    lastSeen?: string;
    bytesSentTotal?: number;
    bytesRecvTotal?: number;
}

export interface SavedAlertView {
    id: string;
    name: string;
    filters: {
        status: string;
        severity: string;
        query: string;
        focusMode: boolean;
    };
    columns: Record<string, boolean>;
}

export interface OutboxEntry {
    id: string;
    companyId: string | null;
    alertId: string | null;
    channel: string;
    status: 'pending' | 'processing' | 'retry' | 'failed' | 'sent' | 'skipped';
    attemptCount: number;
    lastError: string | null;
    nextAttemptAt: any;
    createdAt: any;
    updatedAt: any;
}

export interface OutboxSummary {
    pending: number;
    processing: number;
    retry: number;
    failed: number;
    sent: number;
    skipped: number;
}
