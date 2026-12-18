from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import Group, Message

User = get_user_model()

class UserParticipantSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'email', 'full_name']

    def get_full_name(self, obj):
        # Tenta pegar a property full_name. Se não houver, tenta juntar o nome. 
        # Em último caso, usa parte do e-mail.
        if hasattr(obj, 'full_name') and obj.full_name:
            return obj.full_name
        elif getattr(obj, 'first_name', ''):
            return f"{obj.first_name} {getattr(obj, 'last_name', '')}".strip()
        return obj.email.split('@')[0]


class GroupSerializer(serializers.ModelSerializer):
    participants_count = serializers.IntegerField(source='participants.count', read_only=True)
    participants_list = UserParticipantSerializer(source='participants', many=True, read_only=True)
    is_owner = serializers.SerializerMethodField()
    owner_name = serializers.SerializerMethodField()

    class Meta:
        model = Group
        fields = [
            'id', 'name', 'description', 'code', 'owner', 'owner_name', 
            'is_owner', 'participants_count', 'participants_list', 'created_at'
        ]
        read_only_fields = ['code', 'owner', 'created_at']

    def get_is_owner(self, obj):
        request = self.context.get('request')
        if request and hasattr(request, 'user'):
            return obj.owner == request.user
        return False

    def get_owner_name(self, obj):
        if hasattr(obj.owner, 'full_name') and obj.owner.full_name:
            return obj.owner.full_name
        elif getattr(obj.owner, 'first_name', ''):
            return f"{obj.owner.first_name} {getattr(obj.owner, 'last_name', '')}".strip()
        return obj.owner.email.split('@')[0]


class MessageSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    is_me = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = ['id', 'text', 'created_at', 'author_name', 'is_me']

    def get_author_name(self, obj):
        if hasattr(obj.author, 'full_name') and obj.author.full_name:
            return obj.author.full_name
        elif getattr(obj.author, 'first_name', ''):
            return f"{obj.author.first_name} {getattr(obj.author, 'last_name', '')}".strip()
        return obj.author.email.split('@')[0]

    def get_is_me(self, obj):
        request = self.context.get('request')
        if request and hasattr(request, 'user'):
            return obj.author == request.user
        return False
