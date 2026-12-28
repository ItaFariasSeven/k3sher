
from rest_framework import serializers
from .models import PrayerRequest, PrayerIntercession, Thankfulness


class PrayerRequestSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)

    intercessions_count = serializers.IntegerField(
        source='intercessions.count',
        read_only=True
    )

    class Meta:
        model = PrayerRequest
        fields = [
            'id',
            'user',
            'title',
            'description',
            'category',
            'prayer_time',
            'enable_notification',
            'is_answered',
            'is_private',
            'is_public',
            'is_anonymous',
            'intercessions_count',
            'created_at',
            'updated_at',
            'answered_at',
        ]

        read_only_fields = [
            'id',
            'user',
            'is_answered',
            'is_public',
            'is_anonymous',
            'intercessions_count',
            'created_at',
            'updated_at',
            'answered_at',
        ]


class PublicPrayerRequestSerializer(serializers.ModelSerializer):
    author_display = serializers.SerializerMethodField()

    intercessions_count = serializers.IntegerField(
        source='intercessions.count',
        read_only=True
    )

    class Meta:
        model = PrayerRequest
        fields = [
            'id',
            'title',
            'description',
            'category',
            'prayer_time',
            'is_anonymous',
            'author_display',
            'intercessions_count',
            'created_at',
        ]

        read_only_fields = fields

    def get_author_display(self, obj):
        if obj.is_anonymous:
            return 'Anônimo'

        full_name = (obj.user.full_name or '').strip()

        return full_name or obj.user.email or 'Participante'


class PrayerIntercessionSerializer(serializers.ModelSerializer):
    prayer_request_id = serializers.IntegerField(
        source='prayer_request.id',
        read_only=True
    )

    title = serializers.CharField(
        source='prayer_request.title',
        read_only=True
    )

    description = serializers.CharField(
        source='prayer_request.description',
        read_only=True
    )

    category = serializers.CharField(
        source='prayer_request.category',
        read_only=True
    )

    is_anonymous = serializers.BooleanField(
        source='prayer_request.is_anonymous',
        read_only=True
    )

    author_display = serializers.SerializerMethodField()

    answered_at = serializers.DateTimeField(
        source='completed_at',
        read_only=True
    )

    is_intercession = serializers.SerializerMethodField()

    class Meta:
        model = PrayerIntercession
        fields = [
            'id',
            'prayer_request_id',
            'title',
            'description',
            'category',
            'prayer_time',
            'is_anonymous',
            'author_display',
            'is_intercession',
            'created_at',
            'completed_at',
            'answered_at',
        ]

        read_only_fields = fields

    def get_author_display(self, obj):
        if obj.prayer_request.is_anonymous:
            return 'Anônimo'

        owner = obj.prayer_request.user
        full_name = (owner.full_name or '').strip()

        return full_name or owner.email or 'Participante'

    def get_is_intercession(self, obj):
        return True


class ThankfulnessSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)

    class Meta:
        model = Thankfulness
        fields = [
            'id',
            'user',
            'prayer_request',
            'title',
            'description',
            'created_at',
            'answered_at',
        ]

        read_only_fields = ['id', 'user', 'created_at', 'answered_at']
