#!/bin/bash
set -e

DOMAIN="34.46.166.140.nip.io"
EMAIL="eduardo@espacioautomatizado.cl"

echo "Starting HTTPS Setup for $DOMAIN..."

# 1. Install Nginx and Certbot
echo "Installing Nginx and Certbot..."
sudo apt-get update
sudo apt-get install -y nginx certbot python3-certbot-nginx

# 2. Configure Nginx
echo "Configuring Nginx..."
sudo cat > /etc/nginx/sites-available/secureguard <<EOF
server {
    listen 80;
    server_name $DOMAIN;

    location / {
        proxy_pass http://localhost:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF

# 3. Enable Site
echo "Enabling site..."
sudo ln -sf /etc/nginx/sites-available/secureguard /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

# 4. Obtain SSL Certificate
echo "Obtaining SSL Certificate..."
sudo certbot --nginx -d $DOMAIN --non-interactive --agree-tos -m $EMAIL --redirect

echo "HTTPS Setup Complete! Backend accessible at https://$DOMAIN"
