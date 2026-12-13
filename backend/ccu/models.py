import uuid
from django.conf import settings
from django.db import models
from django.db.models.functions import Lower


class Catalog(models.Model):
    """One versioned catalogue. Directory edits advance a separate version."""
    types = models.JSONField(default=list)
    banners = models.JSONField(default=list)
    revision = models.PositiveBigIntegerField(default=0)
    directory_revision = models.PositiveBigIntegerField(default=0)


class Group(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    name = models.CharField(max_length=32)
    program_code = models.CharField(max_length=8)
    course = models.PositiveSmallIntegerField()

    class Meta:
        constraints = [
            models.UniqueConstraint(Lower('name'),name='ccu_group_unique_name'),
            models.CheckConstraint(condition=models.Q(course__range=(1,4)), name='ccu_course_range'),
        ]


class Student(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    name = models.CharField(max_length=100)
    group = models.ForeignKey(Group, on_delete=models.PROTECT)
    profile = models.JSONField(null=True)
    featured_id = models.CharField(max_length=64, blank=True)
    revision = models.PositiveBigIntegerField(default=0)
    code_issued_at = models.DateTimeField(null=True, blank=True)
    share_token = models.CharField(max_length=64, unique=True, null=True, blank=True)


class Material(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    key = models.CharField(max_length=64)
    data = models.JSONField()
    position = models.PositiveIntegerField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=['student','key'],name='ccu_material_key')]
        ordering = ['position','pk']


class Asset(models.Model):
    # Binary data lives in the same transaction and backup as its owning record.
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(Student, null=True, on_delete=models.CASCADE)
    material_key = models.CharField(max_length=64, blank=True)
    purpose = models.CharField(max_length=20)
    name = models.CharField(max_length=255)
    mime = models.CharField(max_length=128)
    content = models.BinaryField()

    class Meta:
        indexes = [models.Index(fields=['student','material_key'])]


class AuditEvent(models.Model):
    time = models.DateTimeField(auto_now_add=True)
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    action = models.CharField(max_length=48)
    target = models.CharField(max_length=80)


class Attempt(models.Model):
    key = models.CharField(max_length=64,primary_key=True)
    count = models.PositiveIntegerField(default=0)
    since = models.DateTimeField(db_index=True)
