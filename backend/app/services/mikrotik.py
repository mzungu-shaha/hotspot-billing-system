import socket
import ssl
import logging
from typing import Optional, List, Dict, Any
from flask import current_app
import uuid

logger = logging.getLogger(__name__)


class MikroTikAPI:
    """MikroTik RouterOS API client"""
    
    def __init__(self, host: str, port: int, username: str, password: str):
        self.host = host
        self.port = port
        self.username = username
        self.password = password
        self.socket = None
        self.ssl_context = None
        self.connected = False
    
    def connect(self) -> bool:
        """Establish connection to MikroTik router"""
        try:
            # Create SSL context
            self.ssl_context = ssl.create_default_context()
            self.ssl_context.check_hostname = False
            self.ssl_context.verify_mode = ssl.CERT_NONE
            
            # Create socket and wrap with SSL
            self.socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            self.socket.settimeout(30)
            self.socket = self.ssl_context.wrap_socket(self.socket, server_hostname=self.host)
            
            # Connect
            self.socket.connect((self.host, self.port))
            
            # Login
            response = self.send_command('/login', {'name': self.username, 'password': self.password})
            
            if response:
                self.connected = True
                logger.info(f"Connected to MikroTik at {self.host}")
                return True
            
            return False
        except Exception as e:
            logger.error(f"Failed to connect to MikroTik: {str(e)}")
            self.connected = False
            return False
    
    def disconnect(self):
        """Close connection to MikroTik router"""
        try:
            if self.socket:
                self.socket.close()
                self.connected = False
        except Exception as e:
            logger.error(f"Error disconnecting from MikroTik: {str(e)}")
    
    def send_command(self, command: str, params: Dict[str, Any] = None) -> Optional[List[Dict]]:
        """Send command to MikroTik router"""
        if not self.connected:
            if not self.connect():
                return None
        
        try:
            # Build the command
            sentence = command
            if params:
                for key, value in params.items():
                    sentence += f'={key}={value}'
            
            # Send command
            self.socket.send((sentence + '\n').encode())
            
            # Read response
            response = []
            while True:
                data = self.socket.recv(4096).decode()
                if not data:
                    break
                
                # Parse response
                lines = data.strip().split('\n')
                for line in lines:
                    if line == '!done':
                        return response
                    elif line.startswith('!re'):
                        # Parse attribute response
                        attrs = {}
                        parts = line[1:].strip().split(' ')
                        for part in parts:
                            if '=' in part:
                                key, value = part.split('=', 1)
                                attrs[key] = value
                        if attrs:
                            response.append(attrs)
                    elif line.startswith('!trap'):
                        logger.error(f"MikroTik error: {line}")
                        return None
                
                if '!done' in data:
                    break
            
            return response if response else None
        except Exception as e:
            logger.error(f"Error sending command to MikroTik: {str(e)}")
            self.connected = False
            return None
    
    def create_hotspot_user(self, username: str, password: str, profile: str, 
                           uptime_limit: str = None, comment: str = None) -> bool:
        """Create a hotspot user"""
        params = {
            'name': username,
            'password': password,
            'profile': profile
        }
        
        if uptime_limit:
            params['limit-uptime'] = uptime_limit
        
        if comment:
            params['comment'] = comment
        
        result = self.send_command('/ip/hotspot/user/add', params)
        return result is not None
    
    def update_user(self, username: str, **kwargs) -> bool:
        """Update hotspot user"""
        # First get the user
        users = self.get_user(username)
        if not users:
            return False
        
        user = users[0]
        user_id = user.get('.id')
        
        if not user_id:
            return False
        
        params = {'.id': user_id}
        for key, value in kwargs.items():
            params[key] = value
        
        result = self.send_command('/ip/hotspot/user/set', params)
        return result is not None
    
    def get_user(self, username: str) -> Optional[List[Dict]]:
        """Get hotspot user by username"""
        result = self.send_command('/ip/hotspot/user/print', {'?name': username})
        return result
    
    def get_all_users(self) -> Optional[List[Dict]]:
        """Get all hotspot users"""
        return self.send_command('/ip/hotspot/user/print')
    
    def delete_user(self, username: str) -> bool:
        """Delete hotspot user"""
        users = self.get_user(username)
        if not users:
            return False
        
        user = users[0]
        user_id = user.get('.id')
        
        if not user_id:
            return False
        
        result = self.send_command('/ip/hotspot/user/remove', {'.id': user_id})
        return result is not None
    
    def get_active_users(self) -> Optional[List[Dict]]:
        """Get all active hotspot sessions"""
        return self.send_command('/ip/hotspot/active/print')
    
    def get_active_user(self, username: str) -> Optional[Dict]:
        """Get active session for a specific user"""
        result = self.send_command('/ip/hotspot/active/print', {'?user': username})
        return result[0] if result else None
    
    def kill_active_session(self, username: str) -> bool:
        """Kill active hotspot session"""
        active = self.get_active_user(username)
        if not active:
            return False
        
        session_id = active.get('.id')
        if not session_id:
            return False
        
        result = self.send_command('/ip/hotspot/active/remove', {'.id': session_id})
        return result is not None
    
    def get_profiles(self) -> Optional[List[Dict]]:
        """Get all hotspot profiles"""
        return self.send_command('/ip/hotspot/profile/print')
    
    def create_profile(self, name: str, session_timeout: str = None, 
                      keepalive_timeout: str = None, shared_users: str = '1') -> bool:
        """Create hotspot user profile"""
        params = {
            'name': name,
            'shared-users': shared_users
        }
        
        if session_timeout:
            params['session-timeout'] = session_timeout
        
        if keepalive_timeout:
            params['keepalive-timeout'] = keepalive_timeout
        
        result = self.send_command('/ip/hotspot/user/profile/add', params)
        return result is not None
    
    def disable_user(self, username: str) -> bool:
        """Disable hotspot user"""
        return self.update_user(username, disabled='yes')
    
    def enable_user(self, username: str) -> bool:
        """Enable hotspot user"""
        return self.update_user(username, disabled='no')
    
    def set_user_limit(self, username: str, limit: str) -> bool:
        """Set user uptime limit (e.g., '1h', '24h', '7d')"""
        return self.update_user(username, **{'limit-uptime': limit})


def get_mikrotik_client() -> MikroTikAPI:
    """Get MikroTik client instance from Flask config"""
    return MikroTikAPI(
        host=current_app.config.get('MIKROTIK_HOST'),
        port=current_app.config.get('MIKROTIK_PORT'),
        username=current_app.config.get('MIKROTIK_USERNAME'),
        password=current_app.config.get('MIKROTIK_PASSWORD')
    )


def generate_hotspot_credentials(phone_number: str) -> tuple:
    """Generate unique username and password for hotspot user"""
    # Clean phone number (remove + and spaces)
    clean_phone = phone_number.replace('+', '').replace(' ', '').replace('-', '')
    
    # Generate unique username
    username = f"user_{clean_phone[-8:]}"
    
    # Generate random password
    password = str(uuid.uuid4())[:8]
    
    return username, password


def create_hotspot_user_with_package(phone_number: str, package_id: int, db) -> tuple:
    """
    Create hotspot user with package
    Returns: (success: bool, message: str, username: str, password: str)
    """
    from app.models import Package, User
    
    # Get package
    package = Package.query.get(package_id)
    if not package:
        return False, "Package not found", None, None
    
    # Check if user already exists
    existing_user = User.query.filter_by(phone_number=phone_number).first()
    
    if existing_user:
        # Update existing user
        username = existing_user.mikrotik_username
        password = existing_user.mikrotik_password
        
        # Update in MikroTik
        client = get_mikrotik_client()
        try:
            if not client.connect():
                return False, "Failed to connect to router", None, None
            
            # Update user profile and limits
            uptime_limit = format_uptime_limit(package.duration_minutes)
            client.set_user_limit(username, uptime_limit)
            client.update_user(username, profile=package.mikrotik_profile)
            
            # Update expiry in database
            from datetime import datetime, timedelta
            existing_user.expiry_time = datetime.utcnow() + timedelta(minutes=package.duration_minutes)
            existing_user.package_id = package_id
            existing_user.is_active = True
            db.session.commit()
            
            client.disconnect()
            return True, "Internet access extended successfully", username, password
            
        except Exception as e:
            logger.error(f"Error updating hotspot user: {str(e)}")
            return False, f"Error: {str(e)}", None, None
    else:
        # Create new user
        username, password = generate_hotspot_credentials(phone_number)
        
        client = get_mikrotik_client()
        try:
            if not client.connect():
                return False, "Failed to connect to router", None, None
            
            # Create user in MikroTik
            uptime_limit = format_uptime_limit(package.duration_minutes)
            success = client.create_hotspot_user(
                username=username,
                password=password,
                profile=package.mikrotik_profile,
                uptime_limit=uptime_limit,
                comment=f"Created for {phone_number}"
            )
            
            if not success:
                client.disconnect()
                return False, "Failed to create hotspot user on router", None, None
            
            # Create user in database
            from datetime import datetime, timedelta
            new_user = User(
                phone_number=phone_number,
                mikrotik_username=username,
                mikrotik_password=password,
                package_id=package_id,
                expiry_time=datetime.utcnow() + timedelta(minutes=package.duration_minutes),
                is_active=True
            )
            db.session.add(new_user)
            db.session.commit()
            
            client.disconnect()
            return True, "Internet access activated successfully", username, password
            
        except Exception as e:
            logger.error(f"Error creating hotspot user: {str(e)}")
            return False, f"Error: {str(e)}", None, None


def format_uptime_limit(minutes: int) -> str:
    """Convert minutes to MikroTik uptime format"""
    if minutes < 60:
        return f"{minutes}m"
    elif minutes < 1440:  # Less than 24 hours
        hours = minutes // 60
        return f"{hours}h"
    else:
        days = minutes // 1440
        remaining_hours = (minutes % 1440) // 60
        if remaining_hours > 0:
            return f"{days}d{remaining_hours}h"
        return f"{days}d"


def deactivate_user(phone_number: str, db) -> bool:
    """Deactivate hotspot user"""
    from app.models import User
    
    user = User.query.filter_by(phone_number=phone_number).first()
    if not user:
        return False
    
    client = get_mikrotik_client()
    try:
        if client.connect():
            client.disable_user(user.mikrotik_username)
            client.disconnect()
        
        user.is_active = False
        db.session.commit()
        return True
    except Exception as e:
        logger.error(f"Error deactivating user: {str(e)}")
        return False
