# Fluxos do assistente bibliotecário

**Assistente:** Assistente Bibliotecário Virtual
**Objetivo:** apoiar catalogação bibliográfica e consulta do acervo.

## Intenções

| Intenção | Finalidade | Exemplo |
| --- | --- | --- |
| `greeting` | Iniciar a conversa | “Olá” |
| `catalog_help` | Orientar sobre catalogação | “Como registro este livro?” |
| `catalog_fields` | Explicar campos bibliográficos | “O que é o tombo?” |
| `catalog_search` | Orientar a busca do acervo | “Como encontro um livro?” |
| `capabilities` | Informar os recursos do sistema | “O que você pode fazer?” |
| `greeting` / `farewell` | Iniciar ou encerrar a conversa | “Olá” / “Obrigado” |
| `unclear` | Solicitação não compreendida | Mensagem ambígua |

Regras locais reconhecem saudações, pedidos sobre cadastro, campos e busca. Mensagens restantes são classificadas pelo Ollama em uma intenção permitida. A resposta final é sempre controlada pelo servidor.

## Fluxo de registro

1. **Abrir catalogação:** o usuário seleciona “Catalogação técnica”.
2. **Preencher:** informar título obrigatório e, quando disponíveis, tombo, autoria, responsabilidade secundária, edição, dados de publicação, descrição física, ISBN, CDD, CDU, assunto, localização e situação.
3. **Validar:** o servidor verifica tipos, limites, situação permitida e unicidade do tombo.
4. **Gravar:** SQLite cria ou atualiza o registro em uma transação.
5. **Confirmar:** a interface informa sucesso somente após a gravação ser confirmada.

## Fluxo de edição e remoção

1. Pesquisar ou abrir a lista de registros.
2. Selecionar “Editar” para carregar os dados no formulário ou “Remover” para excluir.
3. A remoção exige confirmação do usuário.
4. A interface atualiza a lista e os totais após sucesso; falhas são exibidas.

## Fluxo de consulta

1. Digitar um termo na seção “Busca de acervos”.
2. O servidor procura em título, autoria, responsabilidade secundária, dados editoriais, assunto, ISBN, tombo, CDD, CDU e localização.
3. A busca ignora caixa e acentos e apresenta os registros correspondentes.
4. No portal do aluno, a busca pode ser feita por título ou autor; os resultados indicam se o exemplar está disponível ou emprestado e mostram a previsão de devolução quando cadastrada.

## Tratamento de falhas

- **Informação incompleta:** pedir o campo faltante ou indicar que a confirmação humana é necessária.
- **Dados inconsistentes:** explicar qual valor precisa de revisão; não alterar silenciosamente.
- **Fonte de catálogo indisponível:** informar que a busca ou gravação não foi concluída.
- **Intenção não compreendida:** pedir esclarecimento e oferecer opções de catalogação ou busca.
- **Operação não suportada:** informar que ainda não está implementada, sem simular sucesso.

## Diagrama

O diagrama atualizado está em [05-fluxograma-atual.svg](./05-fluxograma-atual.svg). O arquivo [05fluxograma.jpg](./05fluxograma.jpg) é um fluxo antigo do ServiConect e não representa o sistema atual.
