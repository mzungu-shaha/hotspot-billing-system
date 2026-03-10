from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.services.mikrotik import get_mikrotik_client

mikrotik_bp = Blueprint('mikrotik', __name__)


@mikrotik_bp.route('/users', methods=['GET'])
@jwt_required()
def get_users():
    """Get all hotspot users from MikroTik"""
    client = get_mikrotik_client()
    
    try:
        if not client.connect():
            return jsonify({'error': 'Failed to connect to router'}), 500
        
        users = client.get_all_users()
        client.disconnect()
        
        return jsonify({'users': users or []}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@mikrotik_bp.route('/users/<username>', methods=['GET'])
@jwt_required()
def get_user(username):
    """Get specific hotspot user from MikroTik"""
    client = get_mikrotik_client()
    
    try:
        if not client.connect():
            return jsonify({'error': 'Failed to connect to router'}), 500
        
        user = client.get_user(username)
        client.disconnect()
        
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        return jsonify({'user': user[0]}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@mikrotik_bp.route('/active', methods=['GET'])
@jwt_required()
def get_active_sessions():
    """Get all active hotspot sessions"""
    client = get_mikrotik_client()
    
    try:
        if not client.connect():
            return jsonify({'error': 'Failed to connect to router'}), 500
        
        sessions = client.get_active_users()
        client.disconnect()
        
        return jsonify({'sessions': sessions or []}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@mikrotik_bp.route('/profiles', methods=['GET'])
@jwt_required()
def get_profiles():
    """Get all hotspot profiles"""
    client = get_mikrotik_client()
    
    try:
        if not client.connect():
            return jsonify({'error': 'Failed to connect to router'}), 500
        
        profiles = client.get_profiles()
        client.disconnect()
        
        return jsonify({'profiles': profiles or []}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@mikrotik_bp.route('/test-connection', methods=['GET'])
@jwt_required()
def test_connection():
    """Test connection to MikroTik router"""
    client = get_mikrotik_client()
    
    try:
        connected = client.connect()
        client.disconnect()
        
        if connected:
            return jsonify({
                'success': True,
                'message': 'Connected to MikroTik router successfully'
            }), 200
        else:
            return jsonify({
                'success': False,
                'error': 'Failed to connect to router'
            }), 500
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500
