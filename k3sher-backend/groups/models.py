import string
import random
from django.db import models
from django.conf import settings

def generate_invite_code():
    # Gera um código estilo: 45RFKFF3TUV (11 caracteres de letras maiúsculas e números)
    chars = string.ascii_uppercase + string.digits
    return ''.join(random.choices(chars, k=11))

class Group(models.Model):
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    code = models.CharField(max_length=11, unique=True, default=generate_invite_code)
    
    # Dono do grupo
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='owned_groups')
    
    # Participantes (incluindo o dono)
    participants = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name='joined_groups')
    
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

class Message(models.Model):
    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name='messages')
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='group_messages')
    text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.author}: {self.text[:20]}"
