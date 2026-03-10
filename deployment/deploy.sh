#!/bin/bash
# Deployment script for MikroTik Hotspot Billing System

set -e

echo "=========================================="
echo "MikroTik Hotspot Billing System Deploy"
echo "=========================================="

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    echo "Please run as root or with sudo"
    exit 1
fi

# Update system
echo "Updating system packages..."
apt update && apt upgrade -y

# Install dependencies
echo "Installing dependencies..."
apt install -y python3 python3-pip python3-venv nginx mysql-server git

# Install Python dependencies
echo "Installing Python dependencies..."
cd /opt/hotspot-billing/backend
pip3 install -r requirements.txt

# Setup MySQL database
echo "Setting up MySQL database..."
mysql -e "CREATE DATABASE IF NOT EXISTS hotspot_billing CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -e "CREATE USER IF NOT EXISTS 'hotspot'@'localhost' IDENTIFIED BY 'your-db-password';"
mysql -e "GRANT ALL PRIVILEGES ON hotspot_billing.* TO 'hotspot'@'localhost';"
mysql -e "FLUSH PRIVILEGES;"

# Copy environment file
echo "Configuring environment..."
cp /opt/hotspot-billing/backend/.env.example /opt/hotspot-billing/backend/.env

# Edit .env with actual values
echo "Please edit /opt/hotspot-billing/backend/.env with your configuration"
echo "Required:"
echo "  - DB_PASSWORD"
echo "  - MIKROTIK_PASSWORD"
echo "  - MPESA_CONSUMER_KEY"
echo "  - MPESA_CONSUMER_SECRET"
echo "  - MPESA_PASSKEY"

# Initialize database
echo "Initializing database..."
cd /opt/hotspot-billing/backend
python3 setup_db.py

# Copy Nginx configuration
echo "Configuring Nginx..."
cp /opt/hotspot-billing/deployment/nginx.conf /etc/nginx/sites-available/hotspot-billing
ln -sf /etc/nginx/sites-available/hotspot-billing /etc/nginx/sites-enabled/
nginx -t

# Copy systemd service
echo "Configuring systemd..."
cp /opt/hotspot-billing/deployment/hotspot-billing.service /etc/systemd/system/
systemctl daemon-reload

# Enable and start services
echo "Starting services..."
systemctl enable nginx
systemctl enable hotspot-billing
systemctl start nginx
systemctl start hotspot-billing

echo "=========================================="
echo "Deployment complete!"
echo "=========================================="
echo ""
echo "Next steps:"
echo "1. Edit /opt/hotspot-billing/backend/.env with your configuration"
echo "2. Run: systemctl restart hotspot-billing"
echo "3. Access the application at http://your-server-ip"
