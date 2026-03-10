#!/usr/bin/env python3
"""
Database setup and initialization script
"""
import os
import sys
from datetime import datetime

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app, db
from app.models import Package, Admin
import bcrypt


def setup_database():
    """Initialize database with tables and default data"""
    app = create_app()
    
    with app.app_context():
        # Create all tables
        print("Creating database tables...")
        db.create_all()
        print("✓ Database tables created")
        
        # Create default admin if not exists
        if Admin.query.count() == 0:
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
            print(f"✓ Default admin created: {admin_username}")
        
        # Create default packages if not exists
        default_packages = [
            {
                'name': '1 Hour',
                'description': '1 hour of high-speed internet access',
                'price': 10,
                'duration_minutes': 60,
                'mikrotik_profile': 'default'
            },
            {
                'name': 'Daily',
                'description': '24 hours of high-speed internet access',
                'price': 50,
                'duration_minutes': 1440,
                'mikrotik_profile': 'default'
            },
            {
                'name': 'Weekly',
                'description': '7 days of high-speed internet access',
                'price': 200,
                'duration_minutes': 10080,
                'mikrotik_profile': 'default'
            },
            {
                'name': 'Monthly',
                'description': '30 days of high-speed internet access',
                'price': 600,
                'duration_minutes': 43200,
                'mikrotik_profile': 'default'
            }
        ]
        
        for pkg_data in default_packages:
            existing = Package.query.filter_by(name=pkg_data['name']).first()
            if not existing:
                package = Package(**pkg_data)
                db.session.add(package)
                print(f"✓ Created package: {pkg_data['name']}")
        
        db.session.commit()
        
        print("\n" + "="*50)
        print("Database setup complete!")
        print("="*50)
        print(f"Admin login: {os.environ.get('ADMIN_USERNAME', 'admin')}")
        print(f"Admin password: {os.environ.get('ADMIN_PASSWORD', 'admin123')}")
        print("\nPackages created:")
        for pkg in Package.query.all():
            print(f"  - {pkg.name}: KES {pkg.price} ({pkg.get_duration_display()})")


if __name__ == '__main__':
    setup_database()
