from datetime import datetime
from app import db


class User(db.Model):
    """Hotspot user model"""
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    phone_number = db.Column(db.String(20), unique=True, nullable=False)
    mac_address = db.Column(db.String(17), nullable=True)  # MAC address format: XX:XX:XX:XX:XX:XX
    mikrotik_username = db.Column(db.String(50), unique=True, nullable=False)
    mikrotik_password = db.Column(db.String(50), nullable=False)
    package_id = db.Column(db.Integer, db.ForeignKey('packages.id'), nullable=True)
    login_time = db.Column(db.DateTime, nullable=True)
    expiry_time = db.Column(db.DateTime, nullable=True)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    package = db.relationship('Package', backref='users')
    payments = db.relationship('Payment', backref='user', lazy=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'phone_number': self.phone_number,
            'mac_address': self.mac_address,
            'mikrotik_username': self.mikrotik_username,
            'login_time': self.login_time.isoformat() if self.login_time else None,
            'expiry_time': self.expiry_time.isoformat() if self.expiry_time else None,
            'is_active': self.is_active,
            'package': self.package.to_dict() if self.package else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
    
    def is_session_valid(self):
        """Check if user session is still valid"""
        if not self.is_active:
            return False
        if not self.expiry_time:
            return False
        return datetime.utcnow() < self.expiry_time


class Package(db.Model):
    """Internet package model"""
    __tablename__ = 'packages'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), nullable=False)
    description = db.Column(db.String(200), nullable=True)
    price = db.Column(db.Numeric(10, 2), nullable=False)
    duration_minutes = db.Column(db.Integer, nullable=False)  # Duration in minutes
    mikrotik_profile = db.Column(db.String(50), nullable=False)  # MikroTik profile name
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'price': float(self.price),
            'duration_minutes': self.duration_minutes,
            'mikrotik_profile': self.mikrotik_profile,
            'is_active': self.is_active
        }
    
    def get_duration_display(self):
        """Get human-readable duration"""
        hours = self.duration_minutes // 60
        days = hours // 24
        
        if days > 0:
            return f"{days} day{'s' if days > 1 else ''}"
        elif hours > 0:
            return f"{hours} hour{'s' if hours > 1 else ''}"
        else:
            return f"{self.duration_minutes} minutes"


class Payment(db.Model):
    """Payment transaction model"""
    __tablename__ = 'payments'
    
    id = db.Column(db.Integer, primary_key=True)
    phone_number = db.Column(db.String(20), nullable=False)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    mpesa_receipt = db.Column(db.String(50), nullable=True)  # M-Pesa receipt number
    mpesa_checkout_id = db.Column(db.String(50), nullable=True)  # Checkout request ID
    status = db.Column(db.String(20), default='pending')  # pending, completed, failed
    package_id = db.Column(db.Integer, db.ForeignKey('packages.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    transaction_id = db.Column(db.String(50), unique=True, nullable=False)  # Internal transaction ID
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    package = db.relationship('Package', backref='payments')
    
    def to_dict(self):
        return {
            'id': self.id,
            'phone_number': self.phone_number,
            'amount': float(self.amount),
            'mpesa_receipt': self.mpesa_receipt,
            'status': self.status,
            'package': self.package.to_dict() if self.package else None,
            'transaction_id': self.transaction_id,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class Admin(db.Model):
    """Admin user model"""
    __tablename__ = 'admins'
    
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(50), unique=True, nullable=False)
    password_hash = db.Column(db.String(200), nullable=False)
    email = db.Column(db.String(100), nullable=True)
    is_superadmin = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    last_login = db.Column(db.DateTime, nullable=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'email': self.email,
            'is_superadmin': self.is_superadmin,
            'last_login': self.last_login.isoformat() if self.last_login else None
        }
