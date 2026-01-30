#!/bin/bash
cd /var/www/secureguard/backend || exit
echo "Applying hotfix to app.js..."
sed -i "s/app.use('\/api', limiter/\/\/app.use('\/api', limiter/" src/app.js
sed -i "s/app.use('\/api\/telemetry', telemetryLimiter/\/\/app.use('\/api\/telemetry', telemetryLimiter/" src/app.js
echo "Restarting PM2..."
pm2 restart secureguard || pm2 start src/index.js --name secureguard --env production
echo "Waiting for startup..."
sleep 5
pm2 list
echo "Checking health..."
curl http://localhost:4000/api/health
