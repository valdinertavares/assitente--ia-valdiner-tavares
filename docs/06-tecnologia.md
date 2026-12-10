# Tecnologia do assistente

## Abordagem escolhida
A abordagem escolhida para o Assistente Virtual de Informação do ServiConect é **híbrida: baseada em regras, com apoio generativo limitado**.

Isso significa que o assistente responde a partir de respostas prontas e validadas para as dúvidas mais comuns. O modelo generativo só é usado para entender melhor o que o usuário escreveu e deixar a resposta mais natural, nunca para inventar informações novas.

Como o assistente é apenas informativo, ele não pode criar dados, agendar ou confirmar nada sozinho.

## Plataforma e modelo
**Plataforma escolhida:** Dialogflow ES / CX para o fluxo principal.
**Modelo de apoio:** API de LLM (ex: Gemini) apenas para interpretar a intenção do usuário.

O Dialogflow controla o fluxo: saudação, menu, respostas e handoff para humano. A API de LLM ajuda a entender quando o usuário escreve de um jeito diferente, como "que horas abre?" ou "tem eletricista aí?".

## Comparação das opções

| Opção | Como funciona | Custo | Facilidade | Controle | Quando usar |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Baseada em regras** | Respostas prontas para cada intenção | Baixo | Fácil | Total | Ideal para FAQ, horários, serviços |
| **Generativa (LLM)** | Cria a resposta na hora | Médio / Alto | Média | Baixo, pode inventar | Bom para conversa livre, ruim para informação oficial |
| **Dialogflow** | Plataforma do Google, com regras + IA | Baixo no início | Fácil | Alto | Melhor opção para começar |
| **Rasa** | Código aberto, você hospeda | Baixo de licença, alto de manutenção | Difícil | Total | Bom para quem sabe programar e quer controle total |
| **API de LLM pura** | Só o ChatGPT / Gemini responde | Paga por uso | Fácil | Baixo | Não recomendada sozinha para informação oficial |

## Justificativa
Escolhemos **regras + Dialogflow** porque:

1.  **Não inventa informação:** O assistente só responde o que já está cadastrado.
2.  **É mais barato e simples:** Não precisa de servidor próprio como o Rasa.
3.  **É mais seguro:** Se o usuário perguntar algo fora do escopo, o assistente diz que não sabe e passa para um humano.
4.  **É fácil de manter:** Para mudar um horário ou serviço, basta trocar o texto da resposta.

O modelo generativo entra só como ajudante, para entender o usuário, não para decidir a resposta.

## Canais previstos
1.  **WhatsApp:** Canal principal, onde a maioria dos clientes do ServiConect está.
2.  **Site do ServiConect:** Widget de chat na página inicial.
3.  **Instagram:** Respostas automáticas nas mensagens diretas (futuro).

Todos os canais vão usar o mesmo fluxo e as mesmas respostas.

## Riscos e como reduzir

| Risco | Como reduzir |
| :--- | :--- |
| **IA inventar um preço ou horário** | Usar só respostas prontas, LLM nunca cria dados |
| **Usuário não ser entendido** | Ter botão de menu e opção "Falar com humano" sempre visível |
| **API fora do ar** | Ter mensagem de erro amigável + Plano B (ver arquivo 07) |
| **Vazamento de dados** | Não pedir CPF, senha ou dados sensíveis |
| **Custo subir** | Limitar o uso do LLM só para entender a intenção |

**Resumo em 3 linhas:**
Usamos regras para garantir respostas certas. O Dialogflow controla o fluxo. O LLM só ajuda a entender o usuário, sem inventar nada.