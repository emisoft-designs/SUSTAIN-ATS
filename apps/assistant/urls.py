"""
apps/assistant/urls.py

Routes
------
POST   /api/v1/assistant/chat/                       AssistantChatView
GET    /api/v1/assistant/history/                    AssistantHistoryView         (NEW)
POST   /api/v1/assistant/end-session/                AssistantEndSessionView      (NEW)
GET    /api/v1/assistant/knowledge/                  KnowledgeDocumentViewSet.list
POST   /api/v1/assistant/knowledge/                  KnowledgeDocumentViewSet.create
POST   /api/v1/assistant/knowledge/upload-file/      KnowledgeDocumentViewSet.upload_file
GET    /api/v1/assistant/knowledge/active/           KnowledgeDocumentViewSet.get_active
GET    /api/v1/assistant/knowledge/{id}/             KnowledgeDocumentViewSet.retrieve
PATCH  /api/v1/assistant/knowledge/{id}/             KnowledgeDocumentViewSet.partial_update
DELETE /api/v1/assistant/knowledge/{id}/             KnowledgeDocumentViewSet.destroy
POST   /api/v1/assistant/knowledge/{id}/activate/   KnowledgeDocumentViewSet.activate
GET    /api/v1/assistant/escalations/                EscalationTicketViewSet.list
GET    /api/v1/assistant/escalations/open/           EscalationTicketViewSet.list_open
GET    /api/v1/assistant/escalations/{id}/           EscalationTicketViewSet.retrieve
PATCH  /api/v1/assistant/escalations/{id}/           EscalationTicketViewSet.partial_update
GET    /api/v1/assistant/sessions/                   AssistantSessionViewSet.list
GET    /api/v1/assistant/sessions/{id}/              AssistantSessionViewSet.retrieve
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    AssistantChatView,
    AssistantHistoryView,
    AssistantEndSessionView,
    KnowledgeDocumentViewSet,
    EscalationTicketViewSet,
    AssistantSessionViewSet,
)

app_name = "assistant"

router = DefaultRouter()
router.register(r"knowledge",    KnowledgeDocumentViewSet,  basename="knowledge")
router.register(r"escalations",  EscalationTicketViewSet,   basename="escalations")
router.register(r"sessions",     AssistantSessionViewSet,   basename="sessions")

urlpatterns = [
    path("chat/",          AssistantChatView.as_view(),       name="assistant-chat"),
    path("history/",       AssistantHistoryView.as_view(),    name="assistant-history"),
    path("end-session/",   AssistantEndSessionView.as_view(), name="assistant-end-session"),
    path("",               include(router.urls)),
]