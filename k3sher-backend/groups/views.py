from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from django.shortcuts import get_object_or_404
from django.contrib.auth import get_user_model

from .models import Group, Message
from .serializers import GroupSerializer, MessageSerializer

from django.db import transaction
from .push_notifications import send_group_message_push

User = get_user_model()

class GroupViewSet(viewsets.ModelViewSet):
    serializer_class = GroupSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        # Apenas os grupos que o usuário faz parte aparecem para ele
        return Group.objects.filter(participants=self.request.user).order_by('-created_at')

    def perform_create(self, serializer):
        # Associa o usuário logado como dono e como participante automaticamente
        group = serializer.save(owner=self.request.user)
        group.participants.add(self.request.user)

    def check_owner(self, group):
        if group.owner != self.request.user:
            raise PermissionDenied("Apenas o dono do grupo pode realizar esta ação.")

    def update(self, request, *args, **kwargs):
        self.check_owner(self.get_object())
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        self.check_owner(self.get_object())
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['post'])
    def join(self, request):
        code = request.data.get('code', '').strip().upper()
        if not code:
            return Response({'detail': 'Código de convite não fornecido.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            group = Group.objects.get(code=code)
        except Group.DoesNotExist:
            return Response({'detail': 'Grupo não encontrado com este código.'}, status=status.HTTP_404_NOT_FOUND)

        if request.user in group.participants.all():
            return Response({'detail': 'Você já participa deste grupo.'}, status=status.HTTP_400_BAD_REQUEST)

        group.participants.add(request.user)
        serializer = self.get_serializer(group)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def leave(self, request, pk=None):
        group = self.get_object()
        
        if group.owner == request.user:
            return Response({'detail': 'O dono não pode sair do grupo. Você precisa excluir o grupo nas configurações.'}, status=status.HTTP_400_BAD_REQUEST)

        group.participants.remove(request.user)
        return Response({'detail': 'Você saiu do grupo com sucesso.'}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['delete'], url_path=r'members/(?P<user_id>\d+)')
    def remove_member(self, request, pk=None, user_id=None):
        group = self.get_object()
        self.check_owner(group)

        if str(request.user.id) == str(user_id):
            return Response({'detail': 'Você não pode remover a si mesmo por esta ação.'}, status=status.HTTP_400_BAD_REQUEST)

        member = get_object_or_404(User, id=user_id)

        if member not in group.participants.all():
            return Response({'detail': 'O usuário não é participante deste grupo.'}, status=status.HTTP_400_BAD_REQUEST)

        group.participants.remove(member)
        return Response({'detail': 'Membro removido com sucesso.'}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get', 'post'])
    def messages(self, request, pk=None):
        group = self.get_object()

        if request.method == 'GET':
            # Retorna as mais recentes primeiro, compatível com FlatList inverted.
            messages = group.messages.all().order_by('created_at')
            
            page = self.paginate_queryset(messages)
            if page is not None:
                serializer = MessageSerializer(page, many=True, context={'request': request})
                return self.get_paginated_response(serializer.data)

            serializer = MessageSerializer(messages, many=True, context={'request': request})
            return Response({"results": serializer.data})

        elif request.method == 'POST':
            text = request.data.get('text', '').strip()
            if not text:
                return Response({'detail': 'A mensagem não pode estar vazia.'}, status=status.HTTP_400_BAD_REQUEST)

            message = Message.objects.create(
                group=group,
                author=request.user,
                text=text,
            )

            transaction.on_commit(
                lambda: send_group_message_push(group, message)
            )

            serializer = MessageSerializer(
                message,
                context={'request': request},
            )

            return Response(
                serializer.data,
                status=status.HTTP_201_CREATED,
            )
