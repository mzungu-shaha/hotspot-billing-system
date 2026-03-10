# Gunicorn configuration
import multiprocessing

# Bind to the application
bind = "127.0.0.1:5000"

# Worker configuration
workers = multiprocessing.cpu_count() * 2 + 1
worker_class = "sync"
worker_connections = 1000
timeout = 120
keepalive = 5

# Logging
accesslog = "-"
errorlog = "-"
loglevel = "info"

# Application module
wsgi_app = "app:app"

# Process naming
proc_name = "hotspot-billing"

# Server mechanics
daemon = False
pidfile = "/var/run/hotspot-billing.pid"
user = None
group = None
tmp_upload_dir = None

# SSL (uncomment for production)
# keyfile = "/path/to/keyfile"
# certfile = "/path/to/certfile"
