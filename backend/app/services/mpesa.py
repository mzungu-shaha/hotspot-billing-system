import base64
import json
import loggingfrom datetime import datetime
import requests

from flask import current_app

logger = logging.getLogger(__name__)


class M    """M-PpesaService:
esa Daraja API service"""
    
    def __init__(self):
        self.consumer_key = current_app.config.get('MPESA_CONSUMER_KEY')
        self.consumer_secret = current_app.config.get('MPESA_CONSUMER_SECRET')
        self.shortcode = current_app.config.get('MPESA_SHORTCODE')
        self.passkey = current_app.config.get('MPESA_PASSKEY')
        self.callback_url = current_app.config.get('MPESA_CALLBACK_URL')
        self.env = current_app.config.get('MPESA_ENV', 'sandbox')
        
        # Set API URLs based on environment
        if self.env == 'sandbox':
            self.auth_url = 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials'
            self.stk_push_url = 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest'
            self.stk_query_url = 'https://sandbox.safaricom.co.ke/mpesa/stkpushquery/v1/query'
        else:
            self.auth_url = 'https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials'
            self.stk_push_url = 'https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest'
            self.stk_query_url = 'https://api.safaricom.co.ke/mpesa/stkpushquery/v1/query'
        
        self.access_token = None
        self.token_expiry = None
    
    def get_access_token(self) -> str:
        """Get M-Pesa API access token"""
        # Check if we have a valid token
        if self.access_token and self.token_expiry and datetime.utcnow() < self.token_expiry:
            return self.access_token
        
        try:
            # Encode credentials
            credentials = f"{self.consumer_key}:{self.consumer_secret}"
            encoded_credentials = base64.b64encode(credentials            
            headers.encode()).decode()
 = {
                'Authorization': f'Basic {encoded_credentials}'
            }
            
            response = requests.get(self.auth_url, headers=headers, timeout=30)
            response.raise_for_status()
            
            data = response.json()
            self.access_token = data.get('access_token')
            
            # Set expiry (subtract 1 minute for safety)
            expires_in = data.get('expires_in', 3600) - 60
            self.token_expiry = datetime.utcnow().timestamp() + expires_in
            
            return self.access_token
            
        except Exception as e:
            logger.error(f"Error getting M-Pesa access token: {str(e)}")
            raise
    
    def generate_password(self) -> str:
        """Generate M-Pesa STK Push password"""
        import time
        
        timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
        password_string = f"{self.shortcode}{self.passkey}{timestamp}"
        encoded_password = base64.b64encode(password_string.encode()).decode()
        
        return encoded_password, timestamp
    
    def initiate_stk_push(self, phone_number: str, amount: int, 
                          transaction_id: str, account_reference: str = None) -> dict:
        """
        Initiate STK Push payment
        Returns: dict with success status and checkout request ID
        """
        try:
            # Get access token
            access_token = self.get_access_token()
            
            # Generate password and timestamp
            password, timestamp = self.generate_password()
            
            # Format phone number (254XXXXXXXXX)
            if phone_number.startswith('+'):
                phone_number = phone_number[1:]
            if phone_number.startswith('0'):
                phone_number = '254' + phone_number[1:]
            
            # Prepare request
            headers = {
                'Authorization': f'Bearer {access_token}',
                'Content-Type': 'application/json'
            }
            
            payload = {
                'BusinessShortCode': self.shortcode,
                'Password': password,
                'Timestamp': timestamp,
                'TransactionType': 'CustomerPayBillOnline',
                'Amount': str(amount),
                'PartyA': phone_number,
                'PartyB': self.shortcode,
                'PhoneNumber': phone_number,
                'CallBackURL': self.callback_url,
                'AccountReference': account_reference or transaction_id,
                'TransactionDesc': f"Hotspot Payment - {transaction_id}"
            }
            
            response = requests.post(
                self.stk_push_url, 
                json=payload, 
                headers=headers, 
                timeout=30
            )
            
            response.raise_for_status()
            data = response.json()
            
            if data.get('ResponseCode') == '0':
                return {
                    'success': True,
                    'checkout_request_id': data.get('CheckoutRequestID'),
                    'response_message': data.get('ResponseDescription')
                }
            else:
                return {
                    'success': False,
                    'error_message': data.get('errorMessage', 'Payment initiation failed')
                }
                
        except requests.exceptions.RequestException as e:
            logger.error(f"Error initiating STK Push: {str(e)}")
            return {
                'success': False,
                'error_message': f"Network error: {str(e)}"
            }
        except Exception as e:
            logger.error(f"Unexpected error in STK Push: {str(e)}")
            return {
                'success': False,
                'error_message': f"Error: {str(e)}"
            }
    
    def query_stk_status(self, checkout_request_id: str) -> dict:
        """Query STK Push payment status"""
        try:
            access_token = self.get_access_token()
            password, timestamp = self.generate_password()
            
            headers = {
                'Authorization': f'Bearer {access_token}',
                'Content-Type': 'application/json'
            }
            
            payload = {
                'BusinessShortCode': self.shortcode,
                'Password': password,
                'Timestamp': timestamp,
                'CheckoutRequestID': checkout_request_id
            }
            
            response = requests.post(
                self.stk_query_url,
                json=payload,
                headers=headers,
                timeout=30
            )
            
            response.raise_for_status()
            data = response.json()
            
            return {
                'success': True,
                'status': data.get('ResultCode'),
                'result_desc': data.get('ResultDesc'),
                'data': data
            }
            
        except Exception as e:
            logger.error(f"Error querying STK status: {str(e)}")
            return {
                'success': False,
                'error_message': str(e)
            }
    
    def validate_payment(self, amount: float, mpesa_receipt: str) -> bool:
        """
        Validate payment from callback
        This is a simplified validation - in production, you'd verify with M-Pesa API
        """
        # In production, you would query the M-Pesa API to verify the transaction
        # For now, we'll trust the callback if it contains valid data
        return True
    
    def parse_callback(self, callback_data: dict) -> dict:
        """Parse M-Pesa callback data"""
        try:
            stk_callback = callback_data.get('Body', {}).get('stkCallback', {})
            
            result_code = stk_callback.get('ResultCode')
            result_desc = stk_callback.get('ResultDesc')
            checkout_request_id = stk_callback.get('CheckoutRequestID')
            
            # Check if payment was successful
            if result_code == 0:
                metadata = stk_callback.get('CallbackMetadata', {}).get('Item', [])
                
                receipt = None
                phone = None
                amount = None
                
                for item in metadata:
                    if item.get('Name') == 'MpesaReceiptNumber':
                        receipt = item.get('Value')
                    elif item.get('Name') == 'PhoneNumber':
                        phone = item.get('Value')
                    elif item.get('Name') == 'Amount':
                        amount = item.get('Value')
                
                return {
                    'success': True,
                    'checkout_request_id': checkout_request_id,
                    'receipt_number': receipt,
                    'phone_number': phone,
                    'amount': amount,
                    'result_desc': result_desc
                }
            else:
                return {
                    'success': False,
                    'checkout_request_id': checkout_request_id,
                    'result_desc': result_desc
                }
                
        except Exception as e:
            logger.error(f"Error parsing M-Pesa callback: {str(e)}")
            return {
                'success': False,
                'error_message': str(e)
            }


def get_mpesa_service() -> MpesaService:
    """Get M-Pesa service instance"""
    return MpesaService()
