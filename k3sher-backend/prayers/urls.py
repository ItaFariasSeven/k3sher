
from django.urls import path

from .views import (
    PrayerRequestListCreateView,
    PrayerRequestDetailView,
    PrayerRequestAnswerView,
    ThankfulnessListCreateView,
    SharePrayerRequestView,
    UnsharePrayerRequestView,
    PublicPrayerRequestListView,
    AdoptPrayerRequestView,
    PrayerIntercessionListView,
    CompletePrayerIntercessionView,
    PrayerIntercessionHistoryView,
)

urlpatterns = [
    # Pedidos pessoais
    path(
        'requests/',
        PrayerRequestListCreateView.as_view(),
        name='prayer-list'
    ),
    path(
        'requests/<int:pk>/',
        PrayerRequestDetailView.as_view(),
        name='prayer-detail'
    ),
    path(
        'requests/<int:pk>/answer/',
        PrayerRequestAnswerView.as_view(),
        name='prayer-answer'
    ),

    # Compartilhamento
    path(
        'requests/<int:pk>/share/',
        SharePrayerRequestView.as_view(),
        name='prayer-share'
    ),
    path(
        'requests/<int:pk>/unshare/',
        UnsharePrayerRequestView.as_view(),
        name='prayer-unshare'
    ),
    path(
        'public/',
        PublicPrayerRequestListView.as_view(),
        name='prayer-public-list'
    ),
    path(
        'public/<int:pk>/adopt/',
        AdoptPrayerRequestView.as_view(),
        name='prayer-adopt'
    ),

    # Intercessões
    path(
        'intercessions/',
        PrayerIntercessionListView.as_view(),
        name='intercession-list'
    ),
    path(
        'intercessions/history/',
        PrayerIntercessionHistoryView.as_view(),
        name='intercession-history'
    ),
    path(
        'intercessions/<int:pk>/complete/',
        CompletePrayerIntercessionView.as_view(),
        name='intercession-complete'
    ),

    # Agradecimentos
    path(
        'thanks/',
        ThankfulnessListCreateView.as_view(),
        name='thanks-list'
    ),
]
