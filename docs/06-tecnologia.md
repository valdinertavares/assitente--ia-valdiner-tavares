# Tecnologia do assistente bibliotecário

## Interface e referência visual

A interface usa navegação lateral, barra superior, cards e formulários responsivos, adaptados ao fluxo de catalogação e consulta.

## Abordagem implementada

O sistema apoia o registro e a consulta de dados bibliográficos, os cadastros locais de alunos e servidores e o controle de empréstimos por uma interface web, servidor Python próprio e SQLite.

O Ollama classifica mensagens ambíguas do chat bibliotecário em intenções permitidas. Não gera metadados nem confirma gravações. Os livros e alunos são cadastrados por formulários, validados pelo servidor e gravados no SQLite. A ajuda do formulário de alunos usa respostas determinísticas no navegador e não chama o Ollama.

## Persistência

O catálogo e os cadastros de alunos são mantidos em `dados/catalogo.db`, criado automaticamente no primeiro início. Usa o módulo `sqlite3` da biblioteca padrão do Python, sem pacote externo. É possível configurar outro caminho local por `CATALOG_DB_PATH` no arquivo `.env`. Faça cópias de segurança do banco com o servidor parado.

## Plataforma e modelo

- **Interface:** HTML, CSS e JavaScript servidos pelo servidor Python.
- **Servidor:** Python com servidor HTTP próprio no protótipo atual.
- **Classificação:** Ollama local, acessado pela API local `/api/chat`.
- **Modelo inicial:** `llama3.2`, configurável por `OLLAMA_MODEL`.
- **Endereço padrão do Ollama:** `http://127.0.0.1:11434`, configurável por `OLLAMA_BASE_URL`.

Somente mensagens ambíguas enviadas ao chat bibliotecário são encaminhadas ao Ollama configurado. A ajuda de cadastro de alunos é resolvida no navegador; os campos do formulário são enviados apenas ao servidor local para gravação no SQLite, não ao Ollama. Evite inserir dados pessoais no chat bibliotecário.

## Cadastro de alunos e proteção dos dados

O SQLite armazena nome, matrícula/código, turma, turno, nome do responsável e, opcionalmente, seu contato. Não há autenticação nem permissões: a área administrativa e seus endpoints ficam acessíveis a quem alcançar o servidor. A página do aluno consulta metadados públicos do acervo, situação e previsão de devolução, sem retornar localização física, tombo ou dados de estudantes. O banco local não é criptografado. Restrinja o acesso ao computador e ao arquivo do banco, mantenha `HOST=127.0.0.1` por padrão e não exponha o servidor HTTP diretamente à internet.

## Comparação das opções

| Opção | Como funciona | Custo | Facilidade | Controle | Quando usar |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Baseada em regras** | Respostas prontas para cada intenção | Baixo | Fácil | Total | Ideal para orientar formulários e dúvidas frequentes |
| **Generativa (LLM)** | Cria a resposta na hora | Médio / Alto | Média | Baixo, pode inventar | Bom para conversa livre, ruim para informação oficial |
| **Dialogflow** | Plataforma do Google, com regras + IA | Baixo no início | Fácil | Alto | Fluxos gerenciados no Google Cloud |
| **Rasa** | Código aberto, você hospeda | Baixo de licença, alto de manutenção | Difícil | Total | Bom para quem sabe programar e quer controle total |
| **API de LLM em nuvem** | Um modelo hospedado gera respostas | Paga por uso | Fácil | Baixo | Quando se prefere não hospedar o modelo |
| **Ollama local** | Executa modelos abertos no próprio servidor | Sem cobrança por chamada; requer hardware e energia | Média | Maior controle sobre onde os dados são processados | Protótipo local e ambientes com modelo instalado |

## Justificativa

Manter o **Ollama local** como abordagem de classificação é compatível com a arquitetura existente porque:

1.  **Executa localmente:** não precisa enviar as mensagens a uma API de LLM na nuvem quando o Ollama está no mesmo computador.
2.  **Não exige chave de API:** o projeto conversa com a API local do Ollama.
3.  **Permite trocar o modelo:** o nome é configurável sem alterar o código.
4.  **Evita metadados inventados:** o modelo classifica intenções, enquanto os dados bibliográficos devem vir de uma fonte do catálogo e passar por revisão.

O classificador pode identificar uma intenção incorretamente; por isso, o sistema bibliotecário deve validar os dados e manter revisão humana. Metadados do catálogo são responsabilidade da fonte bibliográfica e da equipe da biblioteca, não do modelo.

## Canais

- **Disponível:** aplicação web local responsiva.
- **Não incluídos:** canais externos de mensagem ou sincronização em nuvem.

## Riscos e como reduzir

| Risco | Como reduzir |
| :--- | :--- |
| **Classificação incorreta da intenção** | Validar a intenção contra uma lista fechada e responder apenas com mensagens predefinidas |
| **Metadados incorretos** | Validar os campos e exigir revisão humana antes de confirmar a gravação |
| **Usuário não ser entendido** | Oferecer opções de esclarecimento e indicar quando é necessária revisão humana, sem alegar transferência não implementada |
| **Ollama fora do ar ou modelo ausente** | Exibir erro claro; iniciar o Ollama e baixar o modelo configurado |
| **Vazamento de dados** | Não enviar dados pessoais ou registros bibliográficos ao modelo sem necessidade |
| **Desempenho ou uso de recursos** | Escolher um modelo compatível com o hardware disponível |

**Resumo:** a interface web consulta livros e alunos no SQLite local por meio do servidor Python. O Ollama classifica mensagens ambíguas do chat bibliotecário e não recebe os campos dos formulários nem produz metadados. Integrações bibliográficas externas ainda não estão conectadas.