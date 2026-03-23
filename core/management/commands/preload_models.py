# server/core/management/commands/preload_models.py

from django.core.management.base import BaseCommand

class Command(BaseCommand):
    help = "Preload ML models into memory and cache"

    def handle(self, *args, **kwargs):
        self.stdout.write("[ML] Loading SentenceTransformer model...")

        from sentence_transformers import SentenceTransformer

        model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")

        self.stdout.write("[ML] Model loaded successfully.")