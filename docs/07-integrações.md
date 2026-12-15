# Integrações do assistente bibliotecário

## Integrações disponíveis

### Catálogo SQLite local

- Banco: `dados/catalogo.db`, criado automaticamente pelo servidor.
- Operações: listar e pesquisar registros, cadastrar, editar e remover.
- API HTTP: `GET` e `POST /api/books`, `PUT` e `DELETE /api/books/{id}`.
- Configuração opcional: `CATALOG_DB_PATH` no arquivo `.env`.
- O número de tombo é único quando preenchido.

O banco está no computador que executa o servidor. Não há sincronização ou backup automático.

### Cadastro de alunos

- Banco: tabela `students` no mesmo SQLite local.
- Operações: listar, pesquisar, consultar para edição, cadastrar, editar e remover.
- API HTTP: `GET` e `POST /api/students`, `GET`, `PUT` e `DELETE /api/students/{id}`.
- Pesquisa: nome, matrícula/código ou turma/ano; a matrícula é única quando informada.
- Privacidade: a listagem e a busca omitem o contato do responsável; a consulta individual para edição inclui todos os campos.
- Ajuda contextual: executada no navegador com respostas fixas; não faz chamadas ao endpoint de chat nem ao Ollama.

O nome completo é obrigatório; os demais campos são opcionais. O portal do aluno não expõe o cadastro interno, mas as APIs administrativas não exigem autenticação. O banco SQLite não é criptografado. Restrinja o acesso ao computador e ao arquivo SQLite e mantenha o servidor local.

### Ollama local

- **Uso:** classificar mensagens ambíguas do chat bibliotecário.
- **Configuração:** `OLLAMA_BASE_URL` e `OLLAMA_MODEL`.
- **Dados enviados:** a mensagem ambígua submetida ao chat bibliotecário. Não inclua dados pessoais nessa conversa.
- **Dados não enviados automaticamente:** campos dos formulários de livros e alunos; a ajuda contextual de alunos é independente do Ollama.
- **Limite:** não gera metadados nem realiza operações do catálogo.

### Interface e servidor

O servidor Python próprio fornece a interface estática, a API do catálogo e `/api/health`, que informa o estado do banco e do classificador.

## Integrações não incluídas

- APIs externas de ISBN ou importação de metadados.
- Sistemas bibliotecários institucionais ou catálogos compartilhados.
- Integração com provedores de login ou sistemas de permissões.
- Integração acadêmica para importar ou validar matrículas, turmas e responsáveis.
- Empréstimos, devoluções, multas, notificações ou sincronização em nuvem.

## Requisitos para integrações futuras

1. Definir fonte de dados oficial e regras de sincronização.
2. Validar metadados importados antes de gravá-los.
3. Distinguir ausência de registro de falha de consulta.
4. Proteger credenciais e restringir acessos.
5. Planejar backup, recuperação e resolução de conflitos.

## Referência de interface

O backend desta aplicação usa Python, SQLite e Ollama local para classificar mensagens ambíguas; a interface e os dados não dependem de serviços externos de catalogação.
