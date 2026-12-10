# Integrações do assistente

## Integrações previstas
1.  **API de Serviços do ServiConect:** Para consultar lista de serviços, prestadores, horários e preços base.
2.  **Webhook de FAQ / Base de Conhecimento:** Para buscar respostas prontas que estão em uma planilha ou site.
3.  **API do WhatsApp Business:** Para enviar e receber mensagens no WhatsApp.
4.  **Webhook de Handoff:** Para enviar o resumo da conversa para um atendente humano quando necessário.
5.  **Google Sheets / Sistema externo (futuro):** Para atualizar horários sem precisar mexer no código do bot.

## Primeira integração a implementar
**A primeira será a API de Serviços do ServiConect + Webhook de FAQ.**

É a mais simples e a mais importante, porque sem ela o assistente não consegue responder "quais serviços vocês têm?" ou "quanto custa?".

Vamos começar por ela antes de pensar em WhatsApp ou em sistemas complexos.

## Dados enviados e recebidos

**Exemplo: Usuário pergunta "Tem eletricista?"**

**O que o assistente ENVIA para a API:**
```json
{
  "intencao": "consultar_servico",
  "servico": "eletricista",
  "cidade": "Maués"
}