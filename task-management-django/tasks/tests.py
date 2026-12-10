from datetime import timedelta
from io import StringIO

from django.core.management import call_command
from django.db import connection
from django.test import TransactionTestCase
from django.utils import timezone

from tasks.models import Task


class MarkOverdueTasksTests(TransactionTestCase):
    def setUp(self):
        with connection.schema_editor() as editor:
            editor.create_model(Task)

    def tearDown(self):
        with connection.schema_editor() as editor:
            editor.delete_model(Task)

    def test_only_eligible_past_due_tasks_become_overdue_and_job_is_idempotent(self):
        past = timezone.now() - timedelta(hours=1)
        future = timezone.now() + timedelta(hours=1)
        Task.objects.bulk_create([
            Task(due_date=past, status='PENDING', updated_at=past),
            Task(due_date=past, status='IN_PROGRESS', updated_at=past),
            Task(due_date=past, status='DONE', updated_at=past),
            Task(due_date=past, status='CLOSED', updated_at=past),
            Task(due_date=past, status='OVERDUE', updated_at=past),
            Task(due_date=future, status='PENDING', updated_at=past),
        ])

        output = StringIO()
        call_command('mark_overdue_tasks', stdout=output)
        self.assertIn('Marked 2 task(s) overdue.', output.getvalue())
        self.assertEqual(Task.objects.filter(status='OVERDUE').count(), 3)
        self.assertEqual(Task.objects.filter(status='DONE').count(), 1)

        output = StringIO()
        call_command('mark_overdue_tasks', stdout=output)
        self.assertIn('Marked 0 task(s) overdue.', output.getvalue())
