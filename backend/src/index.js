import app from './app.js';
import { initDb } from './config/initDb.js';
import { startBackupService } from './services/backupService.js';

// ... (other code)

// Start Services
startBackupService();
import { scheduleAlertOutbox, notifySystemFailure } from './services/alertService.js';
import { scheduleReports } from './services/reportService.js';
import dotenv from 'dotenv';

dotenv.config();

const PORT = process.env.PORT || 4000;

import { logger } from './utils/logger.js';

const warnInsecureDefaults = () => {
  const warnings = [];
  // Strict check in production
  if (process.env.NODE_ENV === 'production') {
    if (!process.env.API_KEY || process.env.API_KEY === 'changeme-api-key') throw new Error('FATAL: API_KEY must be set in production');
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'secureguard-dev-secret') throw new Error('FATAL: JWT_SECRET must be set in production');
  }

  if ((process.env.API_KEY || 'changeme-api-key') === 'changeme-api-key') warnings.push('API_KEY (using default)');
  if ((process.env.JWT_SECRET || 'secureguard-dev-secret') === 'secureguard-dev-secret') warnings.push('JWT_SECRET (using default)');

  if (!warnings.length) return;
  const message = `Insecure defaults detected: ${warnings.join(', ')}`;
  logger.warn(message);
};

const startServer = async () => {
  try {
    await initDb();
    warnInsecureDefaults();

    // Start Schedulers
    // Note: startBackupService called at top level or here?
    // Let's keep startBackupService at top level as applied before, just remove scheduleRetention.

    scheduleAlertOutbox();
    scheduleReports();

    app.listen(PORT, () => {
      logger.info(`SecureGuard Backend running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (err) {
    logger.error('Failed to start server:', err);
    process.exit(1);
  }
};

process.on('uncaughtException', async (err) => {
  console.error('UNCAUGHT EXCEPTION:', err);
  await notifySystemFailure(err, 'Uncaught Exception');
  process.exit(1);
});

process.on('unhandledRejection', async (reason) => {
  console.error('UNHANDLED REJECTION:', reason);
  await notifySystemFailure(reason instanceof Error ? reason : new Error(String(reason)), 'Unhandled Rejection');
});

startServer();
