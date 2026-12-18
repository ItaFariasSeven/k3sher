from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import GroupViewSet

# Cria o roteador automático do Django Rest Framework
router = DefaultRouter()
router.register(r'', GroupViewSet, basename='group')

urlpatterns = [
    path('', include(router.urls)),
]
