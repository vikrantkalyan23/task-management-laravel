import logging

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from tasks.models import Task


logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Mark eligible past-due tasks as OVERDUE.'

    def handle(self, *args, **options):
        now = timezone.now()
        with transaction.atomic():
            updated = Task.objects.filter(due_date__lt=now).exclude(
                status__in=['DONE', 'CLOSED', 'OVERDUE']
            ).update(status='OVERDUE', updated_at=now)

        message = 'Marked %d task(s) overdue.' % updated
        logger.info(message)
        self.stdout.write(self.style.SUCCESS(message))
