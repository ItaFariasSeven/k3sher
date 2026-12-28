
from django.shortcuts import get_object_or_404
from django.db import transaction
from django.utils import timezone

from rest_framework import generics, permissions, status, serializers
from rest_framework.views import APIView
from rest_framework.response import Response

from .models import PrayerRequest, PrayerIntercession, Thankfulness

from .serializers import (
    PrayerRequestSerializer,
    PublicPrayerRequestSerializer,
    PrayerIntercessionSerializer,
    ThankfulnessSerializer,
)


# ============================================================
# PEDIDOS PESSOAIS
# ============================================================

class PrayerRequestListCreateView(generics.ListCreateAPIView):
    serializer_class = PrayerRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PrayerRequest.objects.filter(
            user=self.request.user
        ).select_related('user')

    def perform_create(self, serializer):
        serializer.save(
            user=self.request.user,
            is_public=False,
            is_anonymous=False,
            is_answered=False,
        )


class PrayerRequestDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PrayerRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        # Um usuário somente acessa seus próprios pedidos.
        return PrayerRequest.objects.filter(
            user=self.request.user
        )


# ============================================================
# COMPARTILHAMENTO DE PEDIDOS
# ============================================================

class SharePrayerRequestView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        class ShareSerializer(serializers.Serializer):
            is_anonymous = serializers.BooleanField(default=False)

        input_serializer = ShareSerializer(data=request.data)
        input_serializer.is_valid(raise_exception=True)

        prayer = get_object_or_404(
            PrayerRequest,
            pk=pk,
            user=request.user
        )

        if prayer.is_answered:
            return Response(
                {'detail': 'Não é possível compartilhar um pedido já respondido.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if prayer.is_private:
            return Response(
                {'detail': 'Este pedido está marcado como privado.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        prayer.is_public = True
        prayer.is_anonymous = input_serializer.validated_data['is_anonymous']

        prayer.save(
            update_fields=['is_public', 'is_anonymous', 'updated_at']
        )

        return Response(
            PrayerRequestSerializer(prayer).data,
            status=status.HTTP_200_OK
        )


class UnsharePrayerRequestView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        prayer = get_object_or_404(
            PrayerRequest,
            pk=pk,
            user=request.user
        )

        prayer.is_public = False
        prayer.is_anonymous = False

        prayer.save(
            update_fields=['is_public', 'is_anonymous', 'updated_at']
        )

        return Response(
            {'detail': 'O pedido deixou de ser público.'},
            status=status.HTTP_200_OK
        )


class PublicPrayerRequestListView(generics.ListAPIView):
    serializer_class = PublicPrayerRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            PrayerRequest.objects
            .filter(
                is_public=True,
                is_private=False,
                is_answered=False,
            )
            .exclude(user=self.request.user)
            .exclude(intercessions__user=self.request.user)
            .select_related('user')
            .distinct()
        )


# ============================================================
# ADOÇÃO DE PEDIDOS
# ============================================================

class AdoptPrayerRequestView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):

        class AdoptSerializer(serializers.Serializer):
            prayer_time = serializers.TimeField(
                required=False,
                allow_null=True
            )

        input_serializer = AdoptSerializer(data=request.data)
        input_serializer.is_valid(raise_exception=True)

        prayer_time = input_serializer.validated_data.get('prayer_time')

        with transaction.atomic():

            prayer = get_object_or_404(
                PrayerRequest.objects.select_for_update(),
                pk=pk,
                is_public=True,
                is_private=False,
                is_answered=False,
            )

            if prayer.user_id == request.user.id:
                return Response(
                    {'detail': 'Você não pode adotar seu próprio pedido.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            intercession = PrayerIntercession.objects.filter(
                user=request.user,
                prayer_request=prayer
            ).first()

            if intercession:
                if intercession.completed_at:
                    return Response(
                        {'detail': 'Você já concluiu a intercessão deste pedido.'},
                        status=status.HTTP_409_CONFLICT
                    )

                if 'prayer_time' in input_serializer.validated_data:
                    intercession.prayer_time = prayer_time
                    intercession.save(update_fields=['prayer_time'])

                return Response(
                    PrayerIntercessionSerializer(intercession).data,
                    status=status.HTTP_200_OK
                )

            intercession = PrayerIntercession.objects.create(
                user=request.user,
                prayer_request=prayer,
                prayer_time=prayer_time,
            )

        return Response(
            PrayerIntercessionSerializer(intercession).data,
            status=status.HTTP_201_CREATED
        )


# ============================================================
# INTERCESSÕES PESSOAIS
# ============================================================

class PrayerIntercessionListView(generics.ListAPIView):
    serializer_class = PrayerIntercessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            PrayerIntercession.objects
            .filter(
                user=self.request.user,
                completed_at__isnull=True,
                prayer_request__is_answered=False,
            )
            .select_related(
                'prayer_request',
                'prayer_request__user'
            )
        )


class CompletePrayerIntercessionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        with transaction.atomic():

            intercession = get_object_or_404(
                PrayerIntercession.objects.select_for_update(),
                pk=pk,
                user=request.user
            )

            if intercession.completed_at:
                return Response(
                    PrayerIntercessionSerializer(intercession).data,
                    status=status.HTTP_200_OK
                )

            intercession.completed_at = timezone.now()

            intercession.save(
                update_fields=['completed_at']
            )

        return Response(
            PrayerIntercessionSerializer(intercession).data,
            status=status.HTTP_200_OK
        )


class PrayerIntercessionHistoryView(generics.ListAPIView):
    serializer_class = PrayerIntercessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            PrayerIntercession.objects
            .filter(
                user=self.request.user,
                completed_at__isnull=False,
                prayer_request__is_answered=False,
            )
            .select_related(
                'prayer_request',
                'prayer_request__user'
            )
        )


# ============================================================
# AGRADECIMENTOS DOS PEDIDOS ORIGINAIS
# ============================================================


class PrayerRequestAnswerView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        with transaction.atomic():

            prayer = get_object_or_404(
                PrayerRequest.objects.select_for_update(),
                pk=pk,
                user=request.user
            )

            if prayer.is_answered:
                return Response(
                    {'detail': 'Este pedido já foi marcado como respondido.'},
                    status=status.HTTP_409_CONFLICT
                )

            # Identifica todos que adotaram este pedido,
            # independentemente de já terem concluído sua intercessão.
            recipient_user_ids = set(
                PrayerIntercession.objects.filter(
                    prayer_request=prayer
                ).values_list('user_id', flat=True)
            )

            # O proprietário também recebe seu agradecimento.
            recipient_user_ids.add(prayer.user_id)

            # Encerra o pedido original e retira sua publicação.
            prayer.is_answered = True
            prayer.is_public = False
            prayer.is_anonymous = False
            prayer.answered_at = timezone.now()

            prayer.save(
                update_fields=[
                    'is_answered',
                    'is_public',
                    'is_anonymous',
                    'answered_at',
                    'updated_at',
                ]
            )

            # Cria um agradecimento individual para cada participante.
            # get_or_create evita duplicações para o mesmo usuário e pedido.
            for user_id in recipient_user_ids:
                Thankfulness.objects.get_or_create(
                    user_id=user_id,
                    prayer_request=prayer,
                    defaults={
                        'title': prayer.title,
                        'description': prayer.description,
                    }
                )

            # A resposta da API continua sendo o agradecimento do proprietário.
            owner_thankfulness = Thankfulness.objects.get(
                user=request.user,
                prayer_request=prayer
            )

        serializer = ThankfulnessSerializer(owner_thankfulness)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


class ThankfulnessListCreateView(generics.ListCreateAPIView):
    serializer_class = ThankfulnessSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Thankfulness.objects.filter(
            user=self.request.user
        )

    def perform_create(self, serializer):
        prayer = serializer.validated_data.get('prayer_request')

        if prayer and prayer.user_id != self.request.user.id:
            raise serializers.ValidationError(
                'Você não pode registrar agradecimento pelo pedido de outra pessoa.'
            )

        serializer.save(user=self.request.user)
