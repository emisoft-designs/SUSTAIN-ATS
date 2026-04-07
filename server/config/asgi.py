"""
ASGI Configuration — Enterprise ATS
Supports HTTP + WebSocket (Django Channels)
Merges WebSocket routes from:
  - chat          ws/chat/{room_id}/
  - interviews    ws/interviews/{interview_id}/
  - notifications ws/notifications/
  - candidates    ws/cv-processing/
  - analytics     ws/analytics/
"""
import os
import django
from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.security.websocket import AllowedHostsOriginValidator
from channels.auth import AuthMiddlewareStack

DJANGO_SETTINGS_MODULE = os.getenv('DJANGO_SETTINGS_MODULE', 'config.settings.development')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', DJANGO_SETTINGS_MODULE)
django.setup()

# Import routing modules after setup to avoid AppRegistryNotReady
from apps.chats.routing         import websocket_urlpatterns as chat_ws
from apps.interviews.routing    import websocket_urlpatterns as interview_ws
from apps.notifications.routing import websocket_urlpatterns as notification_ws
from apps.candidates.routing    import websocket_urlpatterns as candidates_ws
from apps.analytics.routing     import websocket_urlpatterns as analytics_ws

all_websocket_urlpatterns = notification_ws + chat_ws + interview_ws + candidates_ws + analytics_ws


application = ProtocolTypeRouter({
    'http': get_asgi_application(),
    'websocket': AllowedHostsOriginValidator( # Django ASGI AuthMiddlewareStack vs AllowedHostsOriginValidator
        AuthMiddlewareStack(
            URLRouter(all_websocket_urlpatterns)
        )
    ),
})