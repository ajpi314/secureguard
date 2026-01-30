#!/bin/bash
set -e

# Define variables
APP_DIR="/var/www/secureguard/backend"
USER="eduardo"

echo "Starting SecureGuard Backend Setup..."

# 1. Update system and install dependencies
echo "Updating system..."
sudo apt-get update
sudo apt-get install -y unzip curl git

# 2. Install Node.js 20 if not present
if ! command -v node &> /dev/null; then
    echo "Installing Node.js 20..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
else
    echo "Node.js is already installed: $(node -v)"
fi

# 3. Install PM2 globally
if ! command -v pm2 &> /dev/null; then
    echo "Installing PM2..."
    sudo npm install -g pm2
else
    echo "PM2 is already installed: $(pm2 -v)"
fi

# 4. Prepare Application Directory
echo "Preparing application directory: $APP_DIR"
sudo mkdir -p "$APP_DIR"
sudo chown -R $USER:$USER /var/www/secureguard

# 5. Unzip Backend Code
if [ -f "/home/$USER/backend.zip" ]; then
    echo "Unzipping backend code..."
    unzip -o "/home/$USER/backend.zip" -d "$APP_DIR"
else
    echo "ERROR: backend.zip not found in /home/$USER"
    exit 1
fi

# 6. Configure Environment Variables
echo "Configuring .env..."
if [ -f "/home/$USER/backend.env" ]; then
    echo "Found uploaded backend.env, using it as .env"
    cp "/home/$USER/backend.env" "$APP_DIR/.env"
elif [ ! -f "$APP_DIR/.env" ]; then
    echo "WARNING: No .env found. Copying .env.example. PLEASE EDIT IT!"
    cp "$APP_DIR/.env.example" "$APP_DIR/.env"
fi

# 7. Install Dependencies
echo "Installing npm dependencies in $APP_DIR..."
cd "$APP_DIR"
npm install --production

# 8. Start/Restart Application with PM2
echo "Starting application with PM2..."
# Check if running
if pm2 list | grep -q "secureguard-api"; then
    pm2 reload secureguard-api
else
    # Prefer local ecosystem if available, or generate a simple start
    if [ -f "ecosystem.config.cjs" ]; then
        pm2 start ecosystem.config.cjs --env production
    else
        pm2 start src/index.js --name secureguard-api --env production
    fi
fi

# 9. Save PM2 and persist
echo "Saving PM2 configuration..."
pm2 save
sudo env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u $USER --hp /home/$USER

echo "Setup Complete! SecureGuard Backend should be running."
