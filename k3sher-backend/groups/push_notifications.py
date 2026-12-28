
import json
import logging

from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from accounts.models import PushDevice


logger = logging.getLogger(__name__)

EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'


def send_group_message_push(group, message):
    """
    Envia uma notificação aos participantes do grupo,
    exceto ao autor da mensagem.
    """

    try:
        recipient_ids = group.participants.exclude(
            pk=message.author_id
        ).values_list('pk', flat=True)

        tokens = list(
            PushDevice.objects.filter(
                user_id__in=recipient_ids,
                is_active=True,
            ).values_list('expo_push_token', flat=True)
        )

        if not tokens:
            logger.info(
                '[Group Push] Nenhum dispositivo ativo para o grupo %s.',
                group.pk,
            )
            return

        author_name = (
            message.author.get_full_name().strip()
            or message.author.get_username()
            or 'Participante'
        )

        notifications = [
            {
                'to': token,
                'title': f'Nova mensagem em {group.name}',
                'body': f'{author_name} enviou uma nova mensagem.',
                'sound': 'default',
                'priority': 'high',
                'channelId': 'group-messages',
                'data': {
                    'type': 'group_message',
                    'groupId': str(group.pk),
                    'groupName': group.name,
                },
            }
            for token in tokens
        ]

        # A API Expo aceita até 100 notificações por requisição.
        for start in range(0, len(notifications), 100):
            batch = notifications[start:start + 100]
            batch_tokens = tokens[start:start + 100]

            request = Request(
                EXPO_PUSH_URL,
                data=json.dumps(
                    batch,
                    ensure_ascii=False,
                ).encode('utf-8'),
                headers={
                    'Accept': 'application/json',
                    'Content-Type': 'application/json',
                },
                method='POST',
            )

            try:
                with urlopen(request, timeout=8) as response:
                    result = json.loads(
                        response.read().decode('utf-8')
                    )

                tickets = result.get('data', [])

                if isinstance(tickets, dict):
                    tickets = [tickets]

                for token, ticket in zip(batch_tokens, tickets):
                    if ticket.get('status') == 'ok':
                        continue

                    error = (
                        ticket.get('details') or {}
                    ).get('error')

                    logger.warning(
                        '[Group Push] Expo recusou uma notificação. '
                        'Grupo: %s. Erro: %s',
                        group.pk,
                        error or ticket.get('message'),
                    )

                    # Tokens definitivamente inválidos deixam
                    # de receber novas tentativas.
                    if error == 'DeviceNotRegistered':
                        PushDevice.objects.filter(
                            expo_push_token=token
                        ).update(is_active=False)

                if len(tickets) != len(batch):
                    logger.warning(
                        '[Group Push] Quantidade inesperada de tickets. '
                        'Grupo: %s.',
                        group.pk,
                    )

            except HTTPError as error:
                logger.error(
                    '[Group Push] Erro HTTP %s. Resposta: %s',
                    error.code,
                    error.read().decode('utf-8', errors='replace'),
                )

            except (URLError, TimeoutError, OSError, ValueError):
                logger.exception(
                    '[Group Push] Falha de comunicação com Expo. '
                    'Grupo: %s.',
                    group.pk,
                )

    except Exception:
        # A falha do push nunca deve impedir o envio da mensagem.
        logger.exception(
            '[Group Push] Erro inesperado no grupo %s.',
            group.pk,
        )
