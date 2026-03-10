#!/usr/bin/env python3
"""
MikroTik Hotspot Billing System with M-Pesa
Main application entry point
"""
import os
from app import create_app, db
from app.models import Admin
import bcrypt

app = create_app()


def create_default_admin():
    """Create default admin if none exists"""
    with app.app_context():
        # Create database tables
        db.create_all()
        
        # Check if admin exists
        if Admin.query.count() == 0:
            # Create default admin
            admin_username = os.environ.get('ADMIN_USERNAME', 'admin')
            admin_password = os.environ.get('ADMIN_PASSWORD', 'admin123')
            
            password_hash = bcrypt.hashpw(
                admin_password.encode('utf-8'), 
                bcrypt.gensalt()
            ).decode('utf-8')
            
            admin = Admin(
                username=admin_username,
                password_hash=password_hash,
                email='admin@hotspot.local',
                is_superadmin=True
            )
            db.session.add(admin)
            db.session.commit()
            print(f"Default admin created: {admin_username}")


if __name__ == '__main__':
    create_default_admin()
    app.run(host='0.0.0.0', port=5000, debug=True)
