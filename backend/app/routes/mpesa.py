from flask import Blueprint, request, jsonify
from datetime import datetime
import uuid
import logging

from app import db
from app.models import Payment, Package, User
from app.services.mpesa import get_mpesa_service
from app.services.mikrotik import create_hotspot_user_with_package

logger = logging.getLogger(__name__)
mpesa_bp = Blueprint('mpesa', __name__)


@mpesa_bp.route('/initiate', methods=['POST'])
def initiate_payment():
    """
    Initiate M-Pesa STK Push payment
    Request: { phone_number, package_id }
    Response: { success, checkout_request_id, message }
    """
    data = request.get_json()
    
    if not data:
        return jsonify({'error': 'No data provided'}), 400
    
    phone_number = data.get('phone_number')
    package_id = data.get('package_id')
    
    if not phone_number or not package_id:
        return jsonify({'error': 'Phone number and package ID required'}), 400
    
    # Get package
    package = Package.query.get(package_id)
    if not package:
        return jsonify({'error': 'Package not found'}), 404
    
    if not package.is_active:
        return jsonify({'error': 'Package is not available'}), 400
    
    # Generate transaction ID
    transaction_id = f"HOT{datetime.now().strftime('%Y%m%d%H%M%S')}{uuid.uuid4().hex[:6].upper()}"
    
    # Create pending payment record
    payment = Payment(
        phone_number=phone_number,
        amount=package.price,
        package_id=package_id,
        transaction_id=transaction_id,
        status='pending'
    )
    db.session.add(payment)
    db.session.commit()
    
    # Initiate M-Pesa STK Push
    mpesa = get_mpesa_service()
    result = mpesa.initiate_stk_push(
        phone_number=phone_number,
        amount=int(package.price),
        transaction_id=transaction_id,
        account_reference=transaction_id
    )
    
    if result.get('success'):
        # Update payment with checkout request ID
        payment.mpesa_checkout_id = result.get('checkout_request_id')
        db.session.commit()
        
        return jsonify({
            'success': True,
            'checkout_request_id': result.get('checkout_request_id'),
            'transaction_id': transaction_id,
            'message': 'Payment initiated. Please check your phone and enter your PIN.'
        }), 200
    else:
        # Mark payment as failed
        payment.status = 'failed'
        db.session.commit()
        
        return jsonify({
            'success': False,
            'error': result.get('error_message', 'Payment initiation failed')
        }), 400


@mpesa_bp.route('/callback', methods=['POST'])
def mpesa_callback():
    """
    M-Pesa callback endpoint
    Called by Safaricom when payment is complete
    """
    try:
        callback_data = request.get_json()
        logger.info(f"M-Pesa callback received: {callback_data}")
        
        mpesa = get_mpesa_service()
        result = mpesa.parse_callback(callback_data)
        
        if not result.get('success'):
            logger.error(f"Callback parsing failed: {result}")
            return jsonify({'status': 'error', 'message': result.get('error_message')}), 400
        
        checkout_request_id = result.get('checkout_request_id')
        
        # Find payment by checkout request ID
        payment = Payment.query.filter_by(mpesa_checkout_id=checkout_request_id).first()
        
        if not payment:
            logger.error(f"Payment not found for checkout: {checkout_request_id}")
            return jsonify({'status': 'error', 'message': 'Payment not found'}), 404
        
        # Verify amount matches
        expected_amount = int(payment.amount)
        paid_amount = result.get('amount')
        
        if paid_amount != expected_amount:
            logger.error(f"Amount mismatch: expected {expected_amount}, got {paid_amount}")
            payment.status = 'failed'
            db.session.commit()
            return jsonify({'status': 'error', 'message': 'Amount mismatch'}), 400
        
        # Update payment with receipt
        payment.mpesa_receipt = result.get('receipt_number')
        payment.status = 'completed'
        db.session.commit()
        
        # Create/update hotspot user
        phone_number = payment.phone_number
        package_id = payment.package_id
        
        success, message, username, password = create_hotspot_user_with_package(
            phone_number=phone_number,
            package_id=package_id,
            db=db
        )
        
        if success:
            # Link user to payment
            user = User.query.filter_by(phone_number=phone_number).first()
            if user:
                payment.user_id = user.id
                db.session.commit()
            
            logger.info(f"Hotspot user activated for {phone_number}")
        else:
            logger.error(f"Failed to create hotspot user: {message}")
        
        return jsonify({'status': 'success'}), 200
        
    except Exception as e:
        logger.error(f"Error processing M-Pesa callback: {str(e)}")
        return jsonify({'status': 'error', 'message': str(e)}), 500


@mpesa_bp.route('/query/<checkout_request_id>', methods=['GET'])
def query_payment(checkout_request_id):
    """
    Query payment status
    Used to check if payment was completed
    """
    payment = Payment.query.filter_by(mpesa_checkout_id=checkout_request_id).first()
    
    if not payment:
        return jsonify({'error': 'Payment not found'}), 404
    
    return jsonify({
        'transaction_id': payment.transaction_id,
        'status': payment.status,
        'amount': float(payment.amount),
        'phone_number': payment.phone_number,
        'created_at': payment.created_at.isoformat() if payment.created_at else None
    }), 200


@mpesa_bp.route('/status/<transaction_id>', methods=['GET'])
def get_payment_status(transaction_id):
    """Get payment status by transaction ID"""
    payment = Payment.query.filter_by(transaction_id=transaction_id).first()
    
    if not payment:
        return jsonify({'error': 'Payment not found'}), 404
    
    return jsonify(payment.to_dict()), 200
