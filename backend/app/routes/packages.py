from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app import db
from app.models import Package

packages_bp = Blueprint('packages', __name__)


@packages_bp.route('/', methods=['GET'])
def get_packages():
    """Get all active packages"""
    packages = Package.query.filter_by(is_active=True).all()
    return jsonify({
        'packages': [pkg.to_dict() for pkg in packages]
    }), 200


@packages_bp.route('/<int:package_id>', methods=['GET'])
def get_package(package_id):
    """Get specific package"""
    package = Package.query.get(package_id)
    
    if not package:
        return jsonify({'error': 'Package not found'}), 404
    
    return jsonify(package.to_dict()), 200


@packages_bp.route('/', methods=['POST'])
@jwt_required()
def create_package():
    """Create new package (admin only)"""
    data = request.get_json()
    
    if not data:
        return jsonify({'error': 'No data provided'}), 400
    
    name = data.get('name')
    description = data.get('description')
    price = data.get('price')
    duration_minutes = data.get('duration_minutes')
    mikrotik_profile = data.get('mikrotik_profile')
    
    if not name or not price or not duration_minutes or not mikrotik_profile:
        return jsonify({
            'error': 'Name, price, duration, and MikroTik profile are required'
        }), 400
    
    # Check if package with same name exists
    existing = Package.query.filter_by(name=name).first()
    if existing:
        return jsonify({'error': 'Package with this name already exists'}), 400
    
    package = Package(
        name=name,
        description=description,
        price=price,
        duration_minutes=duration_minutes,
        mikrotik_profile=mikrotik_profile
    )
    
    db.session.add(package)
    db.session.commit()
    
    return jsonify({
        'success': True,
        'package': package.to_dict()
    }), 201


@packages_bp.route('/<int:package_id>', methods=['PUT'])
@jwt_required()
def update_package(package_id):
    """Update package (admin only)"""
    package = Package.query.get(package_id)
    
    if not package:
        return jsonify({'error': 'Package not found'}), 404
    
    data = request.get_json()
    
    if not data:
        return jsonify({'error': 'No data provided'}), 400
    
    # Update fields
    if 'name' in data:
        package.name = data['name']
    if 'description' in data:
        package.description = data['description']
    if 'price' in data:
        package.price = data['price']
    if 'duration_minutes' in data:
        package.duration_minutes = data['duration_minutes']
    if 'mikrotik_profile' in data:
        package.mikrotik_profile = data['mikrotik_profile']
    if 'is_active' in data:
        package.is_active = data['is_active']
    
    db.session.commit()
    
    return jsonify({
        'success': True,
        'package': package.to_dict()
    }), 200


@packages_bp.route('/<int:package_id>', methods=['DELETE'])
@jwt_required()
def delete_package(package_id):
    """Delete (deactivate) package (admin only)"""
    package = Package.query.get(package_id)
    
    if not package:
        return jsonify({'error': 'Package not found'}), 404
    
    # Soft delete - just deactivate
    package.is_active = False
    db.session.commit()
    
    return jsonify({
        'success': True,
        'message': 'Package deactivated'
    }), 200


@packages_bp.route('/init-defaults', methods=['POST'])
@jwt_required()
def init_default_packages():
    """Initialize default packages"""
    default_packages = [
        {
            'name': '1 Hour',
            'description': '1 hour of internet access',
            'price': 10,
            'duration_minutes': 60,
            'mikrotik_profile': 'default'
        },
        {
            'name': 'Daily',
            'description': '24 hours of internet access',
            'price': 50,
            'duration_minutes': 1440,
            'mikrotik_profile': 'default'
        },
        {
            'name': 'Weekly',
            'description': '7 days of internet access',
            'price': 200,
            'duration_minutes': 10080,
            'mikrotik_profile': 'default'
        },
        {
            'name': 'Monthly',
            'description': '30 days of internet access',
            'price': 600,
            'duration_minutes': 43200,
            'mikrotik_profile': 'default'
        }
    ]
    
    created = []
    for pkg_data in default_packages:
        existing = Package.query.filter_by(name=pkg_data['name']).first()
        if not existing:
            package = Package(**pkg_data)
            db.session.add(package)
            created.append(pkg_data['name'])
    
    db.session.commit()
    
    return jsonify({
        'success': True,
        'message': f'Created {len(created)} default packages',
        'created': created
    }), 201
