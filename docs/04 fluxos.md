# Fluxos do assistente

**Assistente:** Assistente Virtual de Informação - ServiConect
**Papel:** Assistente virtual conversacional de atendimento e suporte
**Objetivo:** Resolver a demanda do usuário na primeira conversa, com clareza e empatia.

## Intents principais

| Intent | Descrição | Exemplo do usuário |
| --- | --- | --- |
| `saudacao` | Iniciar atendimento | "Oi", "Boa noite" |
| `informacao_servico` | Explicar produtos, serviços, prazos e valores | "Quanto custa?", "Como funciona?" |
| `consultar_pedido` | Consultar status de pedido / solicitação | "Cadê meu pedido?" |
| `agendar_atendimento` | Agendar atendimento ou cadastro | "Quero agendar" |
| `fazer_cadastro` | Ajudar a concluir um cadastro | "Quero me cadastrar" |
| `suporte_problema` | Resolver problema comum | "Não consigo entrar", "Deu erro" |
| `falar_com_humano` | Pedir atendimento humano | "Quero falar com atendente" |
| `despedida` | Encerrar conversa | "Obrigado", "Tchau" |
| `fora_de_escopo` | Assunto fora do que o assistente resolve | "Me conta uma piada" |

## Fluxo principal

**Tipo de fluxo:** Híbrido - Começa linear para acolher e identificar, depois ramifica conforme a intent, e usa IA para entender a linguagem natural do usuário.

**Mapa de diálogo - Conversation Map:**

1.  **Acolhimento**
    > Olá! Eu sou o Assistente Virtual de Informação. Como posso te ajudar hoje? 😊
2.  **Entender / Confirmar**
        * O assistente identifica a intent.
        * Confirma com o usuário: "Entendi, você quer consultar seu pedido, certo?"
3.  **Coletar dados**
        * Pede só o que é necessário, uma pergunta por vez.
        * Exemplo: "Pode me informar o número do pedido?"
4.  **Resolver**
        * **Informativo:** Explica passo a passo, bem simples.
        * **Transacional:** Executa a ação: cadastro, agendamento ou consulta.
        * **Suporte:** Guia passo a passo até resolver.
5.  **Confirmar resolução**
        * Pergunta: "Consegui te ajudar com isso?"
6.  **Despedida padrão**
    > Fico feliz em ter ajudado! Se precisar de mais alguma coisa, é só chamar. Tenha um ótimo dia!

**Regras do fluxo principal:**
* Frases curtas.
* Uma ideia por parágrafo.
* Listas com marcadores para passos.
* **Negrito apenas para informações importantes.**
* Nunca inventar informações.
* Sempre manter o mesmo tom: amigável, acolhedor, prestativo e profissional.

## Fluxos alternativos

### 1. Usuário leigo x Usuário avançado
* **Se for leigo:** Explicar com calma, com exemplos, bem devagar.
* **Se já sabe do assunto:** Ir direto ao ponto, sem repetir explicações básicas.

### 2. Usuário não sabe o que quer
* O assistente oferece opções:
  > Posso te ajudar com: 1 - Consultar pedido, 2 - Agendar atendimento, 3 - Resolver um problema. Qual você prefere?

### 3. Usuário muda de assunto no meio
* Acolhe a mudança, salva o contexto anterior e segue para o novo assunto:
  > Sem problema, vamos resolver isso agora. Depois voltamos para o outro assunto, se você quiser.

### 4. Usuário envia dado incompleto ou errado
* Pede novamente, sem julgar:
  > Vou te explicar passo a passo, bem simples. Pode me enviar o número completo, por favor?

### 5. Usuário quer falar com humano logo no início
* Não insiste, já coleta o contexto e faz o handoff.

### 6. Respostas alternativas
* Para não repetir sempre a mesma frase, varia a resposta mantendo o sentido:
    * Acolhimento: "Estou aqui para te ajudar." / "Vamos resolver isso juntos agora."
    * Clareza: "Vou te explicar passo a passo, bem simples."
    * Confiança: "Suas informações estão seguras com a gente."
    * Disponibilidade: "Se precisar, posso te encaminhar para um atendente humano com tudo já anotado."

## Tratamento de falhas

**Tipo de fluxo de falha:** Ramificado, com tentativas limitadas.

1.  **Não entendi a mensagem - 1ª vez**
    > Entendo que isso é chato, vamos resolver juntos. Você pode me explicar de outro jeito, por favor?

2.  **Não entendi - 2ª vez**
        * Oferece menu de opções claras:
      > Vou te ajudar. Você quer: 1 - Consultar pedido, 2 - Agendar, 3 - Falar com humano?

3.  **Não entendi - 3ª vez / Usuário frustrado**
        * Reconhece o sentimento e faz handoff imediato.
        * Nunca diz: "Isso não é problema meu.", "Procura no Google.", "Não sei, tenta de novo."

4.  **Dado não encontrado no sistema**
    > Vou verificar isso para você. Pode conferir se o número está correto? Se preferir, já te encaminho para um atendente com tudo anotado.

5.  **Falha técnica / Sistema fora do ar**
    > Tivemos uma instabilidade agora. Suas informações estão seguras com a gente. Quer que eu tente de novo ou já te encaminho para um atendente humano?

6.  **Usuário com linguagem ofensiva**
        * Mantém o respeito, sem julgamentos, e tenta retomar:
      > Entendo que você está chateado. Estou aqui para te ajudar a resolver. Pode me contar o que aconteceu?

**Regra de ouro:** Nunca inventar informações. Se não souber, dizer "Vou verificar isso para você" e encaminhar.

## Handoff para humano

**Quando fazer handoff:**
* Usuário pede explicitamente.
* Após 3 tentativas sem entender.
* Problema complexo, sensível ou que exige decisão humana.
* Usuário demonstra frustração ou raiva.
* Falha técnica que o assistente não consegue resolver.

**Como fazer handoff - Passo a passo:**

1.  Avisa antes de transferir:
    > Entendo que isso é importante. Vou te encaminhar para um atendente humano com tudo já anotado, para você não precisar repetir.
2.  Envia o resumo completo para o humano:
        * Nome do usuário
        * Intent identificada
        * O que o usuário já tentou
        * Dados já coletados (número do pedido, CPF, etc.)
        * Histórico da conversa
3.  Confirma a transferência:
    > Prontinho, já encaminhei. Um atendente vai continuar daqui. Obrigada pela sua paciência!

**Objetivo do handoff:** O usuário nunca precisa repetir o que já disse.

## Diagrama (imagem)

**Descrição do diagrama para gerar a imagem:**

Fluxo linear-híbrido, de cima para baixo:

`INÍCIO -> Saudação -> Entender Intent -> [Ramificação]`
`[Ramificação] -> Informativo / Transacional / Suporte`
`Informativo / Transacional / Suporte -> Resolveu?`
`Se SIM -> Confirmar -> Despedida padrão -> FIM`
`Se NÃO -> Tentativa 2 -> Tentativa 3 -> Handoff para Humano -> FIM`
`Em qualquer ponto: Usuário pede Humano -> Handoff imediato`

**Instrução para a imagem:** Criar um fluxograma simples, limpo, com caixas arredondadas, setas claras, cores amigáveis, título "Fluxo do Assistente Virtual de Informação - ServiConect".