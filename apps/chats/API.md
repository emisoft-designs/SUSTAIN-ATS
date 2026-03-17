# Chats App — API Reference

Base path: `/api/v1/chat/`

Real-time messaging between candidates and recruiters via WebSocket (Django Channels). REST endpoints manage room discovery and message history. Live messaging uses the WebSocket connection.

---

## REST Endpoints

### GET `/api/v1/chat/rooms/`

List chat rooms the authenticated user participates in.

**Auth:** Required

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "candidate": { "id": "uuid", "full_name": "Ada Lovelace" },
    "recruiter": { "id": "uuid", "full_name": "John Doe" },
    "application": { "id": "uuid", "job_title": "Senior Python Developer" },
    "last_message": "Looking forward to the interview!",
    "last_message_at": "2025-01-20T15:30:00Z",
    "unread_count": 2,
    "created_at": "2025-01-18T10:00:00Z"
  }
]
```

---

### POST `/api/v1/chat/rooms/`

Get or create a chat room between a candidate and recruiter. If a room already exists for this pair (with or without application context), the existing room is returned.

**Auth:** Required

**Body:**
```json
{
  "candidate": "uuid",
  "recruiter": "uuid",
  "application": "uuid"
}
```

`application` is optional — provides context for the conversation.

**Response `200` (existing room) or `201` (new room):** Chat room object.

---

### GET `/api/v1/chat/rooms/{id}/`

Retrieve a specific chat room.

**Auth:** Required (participant only)

**Response `200`:** Full room object.

---

### PUT/PATCH `/api/v1/chat/rooms/{id}/`

Update chat room metadata.

**Auth:** Required

**Response `200`:** Updated room object.

---

### DELETE `/api/v1/chat/rooms/{id}/`

Delete a chat room and all its messages.

**Auth:** Required

**Response `204`:** No content.

---

### GET `/api/v1/chat/rooms/{id}/messages/`

Retrieve all messages in a chat room. Unread messages for the requesting user are automatically marked as read.

**Auth:** Required (room participant only)

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "room": "uuid",
    "sender": { "id": "uuid", "full_name": "Ada Lovelace" },
    "content": "Hi! I wanted to follow up on my application.",
    "read": true,
    "created_at": "2025-01-20T14:00:00Z"
  },
  {
    "id": "uuid",
    "room": "uuid",
    "sender": { "id": "uuid", "full_name": "John Doe" },
    "content": "Hello Ada! Yes, we'd like to invite you for an interview.",
    "read": false,
    "created_at": "2025-01-20T15:30:00Z"
  }
]
```

---

### POST `/api/v1/chat/rooms/{id}/send/`

Send a message in this chat room via REST. The other participant receives a `new_message` notification. For real-time delivery use the WebSocket connection.

**Auth:** Required (room participant)

**Body:**
```json
{ "content": "Thank you! I look forward to it." }
```

**Response `201`:**
```json
{
  "message": "Message sent.",
  "data": {
    "id": "uuid",
    "room": "uuid",
    "sender": { "id": "uuid", "full_name": "Ada Lovelace" },
    "content": "Thank you! I look forward to it.",
    "read": false,
    "created_at": "2025-01-20T15:35:00Z"
  }
}
```

**Error `400`** — empty content.

---

## WebSocket — Real-Time Chat

### Connection

```
ws://<host>/ws/chat/<room_id>/
```

Authentication uses the Supabase JWT passed as a cookie or via Django Channels middleware (the consumer reads `scope['user']`).

**Route parameter:**
- `room_id` — UUID of the `ChatRoom` to join

Upon connection the consumer joins the room's channel group. All participants in the same room receive messages broadcast to that group.

### Client → Server Messages

Send a JSON-encoded message:

```json
{ "content": "Hello from the WebSocket!" }
```

The consumer:
1. Validates the `content` is non-empty and the user is authenticated.
2. Persists the `ChatMessage` to the database.
3. Broadcasts the message to all participants in the room via the channel group.

### Server → Client Messages

After a message is sent, all room participants receive:

```json
{
  "type": "chat_message",
  "id": "uuid",
  "sender_id": "uuid",
  "sender": "Ada Lovelace",
  "content": "Hello from the WebSocket!",
  "created_at": "2025-01-20T15:40:00Z"
}
```

### Error Handling

- Unauthenticated users (`scope['user'].is_authenticated == False`): message is silently dropped.
- Invalid JSON: consumer logs a warning and does not crash.
- Non-existent `room_id`: raises `ChatRoom.DoesNotExist` — consumer logs the error.

---

## Notification Types (Chats App)

| Notification type | Trigger                                     |
|-------------------|---------------------------------------------|
| `new_message`     | A message is sent via REST (`/send/` action)|
