from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from sqlalchemy import func
from datetime import datetime, timedelta

from app import db
from app.models import User, Payment, Package
from app.services.mikrotik import get_mikrotik_client, deactivate_user

admin_bp = Blueprint('admin', __name__)


@admin_bp.route('/dashboard', methods=['GET'])
@jwt_required()
def get_dashboard():
    """Get admin dashboard metrics"""
    # Total users
    total_users = User.query.count()
    
    # Active sessions (users with valid expiry)
    now = datetime.utcnow()
    active_users = User.query.filter(
        User.is_active == True,
        User.expiry_time > now
    ).count()
    
    # Today's revenue
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    daily_revenue = db.session.query(func.sum(Payment.amount)).filter(
        Payment.status == 'completed',
        Payment.created_at >= today_start
    ).scalar() or 0
    
    # Monthly revenue
    month_start = datetime.utcnow().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    monthly_revenue = db.session.query(func.sum(Payment.amount)).filter(
        Payment.status == 'completed',
        Payment.created_at >= month_start
    ).scalar() or 0
    
    # Total revenue
    total_revenue = db.session.query(func.sum(Payment.amount)).filter(
        Payment.status == 'completed'
    ).scalar() or 0
    
    # Recent payments
    recent_payments = Payment.query.filter(
        Payment.status == 'completed'
    ).order_by(Payment.created_at.desc()).limit(10).all()
    
    return jsonify({
        'total_users': total_users,
        'active_sessions': active_users,
        'daily_revenue': float(daily_revenue),
        'monthly_revenue': float(monthly_revenue),
        'total_revenue': float(total_revenue),
        'recent_payments': [p.to_dict() for p in recent_payments]
    }), 200


@admin_bp.route('/users', methods=['GET'])
@jwt_required()
def get_all_users():
    """Get all users with optional filters"""
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    active_only = request.args.get('active_only', 'false').lower() == 'true'
    
    query = User.query
    
    if active_only:
        now = datetime.utcnow()
        query = query.filter(
            User.is_active == True,
            User.expiry_time > now
        )
    
    users = query.order_by(User.created_at.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    
    return jsonify({
        'users': [u.to_dict() for u in users.items],
        'total': users.total,
        'page': users.page,
        'pages': users.pages
    }), 200


@admin_bp.route('/users/<int:user_id>', methods=['GET'])
@jwt_required()
def get_user(user_id):
    """Get specific user details"""
    user = User.query.get(user_id)
    
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    return jsonify(user.to_dict()), 200


@admin_bp.route('/users/<int:user_id>', methods=['PUT'])
@jwt_required()
def update_user(user_id):
    """Update user"""
    user = User.query.get(user_id)
    
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    data = request.get_json()
    
    if not data:
        return jsonify({'error': 'No data provided'}), 400
    
    # Update fields
    if 'is_active' in data:
        user.is_active = data['is_active']
        
        # Sync with MikroTik
        client = get_mikrotik_client()
        try:
            if client.connect():
                if data['is_active']:
                    client.enable_user(user.mikrotik_username)
                else:
                    client.disable_user(user.mikrotik_username)
                client.disconnect()
        except Exception as e:
            return jsonify({'error': f'MikroTik sync error: {str(e)}'}), 500
    
    if 'expiry_time' in data:
        user.expiry_time = datetime.fromisoformat(data['expiry_time'])
    
    db.session.commit()
    
    return jsonify({
        'success': True,
        'user': user.to_dict()
    }), 200


@admin_bp.route('/users/<int:user_id>', methods=['DELETE'])
@jwt_required()
def delete_user(user_id):
    """Delete user"""
    user = User.query.get(user_id)
    
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    # Deactivate in MikroTik
    try:
        deactivate_user(user.phone_number, db)
    except Exception as e:
        pass  # Continue even if MikroTik fails
    
    # Delete from database
    db.session.delete(user)
    db.session.commit()
    
    return jsonify({
        'success': True,
        'message': 'User deleted'
    }), 200


@admin_bp.route('/payments', methods=['GET'])
@jwt_required()
def get_payments():
    """Get all payments with filters"""
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    status = request.args.get('status')
    
    query = Payment.query
    
    if status:
        query = query.filter_by(status=status)
    
    payments = query.order_by(Payment.created_at.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    
    return jsonify({
        'payments': [p.to_dict() for p in payments.items],
        'total': payments.total,
        'page': payments.page,
        'pages': payments.pages
    }), 200


@admin_bp.route('/payments/<int:payment_id>', methods=['GET'])
@jwt_required()
def get_payment(payment_id):
    """Get specific payment details"""
    payment = Payment.query.get(payment_id)
    
    if not payment:
        return jsonify({'error': 'Payment not found'}), 404
    
    return jsonify(payment.to_dict()), 200


@admin_bp.route('/reports/revenue', methods=['GET'])
@jwt_required()
def get_revenue_report():
    """Get revenue report"""
    days = request.args.get('days', 30, type=int)
    start_date = datetime.utcnow() - timedelta(days=days)
    
    # Daily revenue
    daily_data = db.session.query(
        func.date(Payment.created_at).label('date'),
        func.sum(Payment.amount).label('revenue'),
        func.count(Payment.id).label('count')
    ).filter(
        Payment.status == 'completed',
        Payment.created_at >= start_date
    ).group_by(func.date(Payment.created_at)).all()
    
    return jsonify({
        'period_days': days,
        'daily': [
            {
                'date': str(d.date),
                'revenue': float(d.revenue),
                'count': d.count
            } for d in daily_data
        ]
    }), 200


@admin_bp.route('/reports/users', methods=['GET'])
@jwt_required()
def get_user_report():
    """Get user report"""
    days = request.args.get('days', 30, type=int)
    start_date = datetime.utcnow() - timedelta(days=days)
    
    # New users per day
    daily_data = db.session.query(
        func.date(User.created_at).label('date'),
        func.count(User.id).label('count')
    ).filter(
        User.created_at >= start_date
    ).group_by(func.date(User.created_at)).all()
    
    return jsonify({
        'period_days': days,
        'daily': [
            {
                'date': str(d.date),
                'new_users': d.count
            } for d in daily_data
        ]
    }), 200


@admin_bp.route('/hotspot/active', methods=['GET'])
@jwt_required()
def get_hotspot_active():
    """Get active hotspot sessions from MikroTik"""
    client = get_mikrotik_client()
    
    try:
        if not client.connect():
            return jsonify({'error': 'Failed to connect to router'}), 500
        
        sessions = client.get_active_users()
        client.disconnect()
        
        return jsonify({'sessions': sessions or []}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500
