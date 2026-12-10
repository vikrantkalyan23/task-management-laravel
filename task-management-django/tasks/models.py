from django.db import models


class Task(models.Model):
    id = models.BigAutoField(primary_key=True)
    due_date = models.DateTimeField()
    status = models.CharField(max_length=20)
    updated_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'tasks'
