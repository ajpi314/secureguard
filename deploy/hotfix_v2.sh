#!/bin/bash
cd /var/www/secureguard/backend || exit
echo "Current Dir: $(pwd)"
echo "Checking index.js:"
ls -l src/index.js

echo "Stopping all PM2 processes..."
pm2 delete all

echo "Starting secureguard..."
pm2 start src/index.js --name secureguard --env production

echo "Waiting 5s..."
sleep 5

echo "Logs:"
pm2 logs secureguard --lines 20 --nostream

echo "Health Check:"
curl -v http://localhost:4000/api/health
