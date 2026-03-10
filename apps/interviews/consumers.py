"""
server/apps/interviews/consumers.py — WebSocket consumer for live interviews
"""
import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer

logger = logging.getLogger('apps.interviews')


class LiveInterviewConsumer(AsyncWebsocketConsumer):
    """
    WebSocket consumer for live interview rooms.
    Supports real-time messaging between candidate, interviewers, and AI.
    """

    async def connect(self):
        self.interview_id = self.scope['url_route']['kwargs']['interview_id']
        self.room_group   = f'interview_{self.interview_id}'

        await self.channel_layer.group_add(self.room_group, self.channel_name)
        await self.accept()
        logger.info(f"WS connected to interview {self.interview_id}")

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.room_group, self.channel_name)
        logger.info(f"WS disconnected from interview {self.interview_id}: {close_code}")

    async def receive(self, text_data):
        try:
            data      = json.loads(text_data)
            msg_type  = data.get('type', 'message')
            payload   = data.get('payload', {})

            await self.channel_layer.group_send(
                self.room_group,
                {'type': 'interview_message', 'msg_type': msg_type, 'payload': payload},
            )
        except json.JSONDecodeError:
            logger.warning(f"Invalid JSON received in interview {self.interview_id}")

    async def interview_message(self, event):
        await self.send(text_data=json.dumps({
            'type':    event['msg_type'],
            'payload': event['payload'],
        }))