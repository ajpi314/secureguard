#!/bin/bash
echo "--- DEBUG START ---"
echo "Checking DB file..."
ls -l /var/www/secureguard/backend/data/secureguard.db

echo "Installing sqlite3..."
sudo apt-get install -y sqlite3 > /dev/null 2>&1

echo "Querying Superadmin..."
sqlite3 /var/www/secureguard/backend/data/secureguard.db "SELECT id, email, role, substr(password,1,10), substr(salt,1,10) FROM users WHERE email='root@secureguard.local';"

echo "Checking Total Users..."
sqlite3 /var/www/secureguard/backend/data/secureguard.db "SELECT count(*) FROM users;"

echo "Checking ENV variables (SALT)..."
grep "PASSWORD_SALT" /var/www/secureguard/backend/.env
grep "DEFAULT_SUPERADMIN" /var/www/secureguard/backend/.env

echo "--- DEBUG END ---"
