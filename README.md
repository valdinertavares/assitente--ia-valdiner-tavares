# Assistente Bibliotecário Virtual

Aplicação web local para cadastrar, editar, remover e pesquisar registros bibliográficos e cadastros de alunos. O sistema usa servidor Python próprio e SQLite local, com Ollama para classificar mensagens ambíguas do chat bibliotecário.

## Recursos

- Cadastro bibliográfico com tombo, título, autoria, responsabilidade secundária, edição, dados de publicação, descrição física, ISBN, CDD, CDU, assunto e localização.
- Edição e remoção de registros.
- Pesquisa por título, autoria, responsabilidade secundária, dados editoriais, assunto, tombo, ISBN, classificação e localização, sem diferenciar acentos ou caixa.
- Acesso direto à gestão local e uma página exclusiva do aluno em `/aluno`.
- Assistente do aluno com consulta de livros disponíveis ou emprestados, previsão de devolução e solicitações encaminhadas à biblioteca para confirmação.
- Busca pública do aluno com seleção por autor ou título, indicando a disponibilidade e a data prevista dos empréstimos ativos.
- Assistente com orientações controladas sobre catalogação.
- Cadastro e busca local de alunos e servidores, com endereço separado em rua, número, CEP e bairro.
- No chat, ficha cadastral do aluno com telefone, responsável e endereço, além de fluxos confirmados para empréstimo e devolução.
- Consulta de livros disponíveis no fluxo de empréstimo, com confirmação/correção dos dados e encaminhamento de dúvidas ao bibliotecário cadastrado.
- Caixa de atendimentos na área de servidores para o bibliotecário responder ao aluno pelo chat; o telefone cadastrado também é mostrado como alternativa.
- Ajuda contextual para o formulário de alunos processada no navegador, sem enviar perguntas ou campos ao Ollama.
- Dados armazenados localmente em SQLite.
- Exportação do acervo e dos cadastros de alunos em arquivos CSV para uso no Excel.

O sistema não exige login: quem puder acessar o servidor poderá usar a gestão e as APIs administrativas. O servidor usa `127.0.0.1` por padrão; mantenha-o local e restrinja o acesso ao computador e ao arquivo SQLite. O contato e o endereço do aluno não aparecem na listagem nem na exportação CSV. As mensagens de atendimento e os telefones dos servidores são armazenados localmente. A página `/aluno` mostra somente o assistente e metadados públicos do acervo, incluindo a situação do livro e, quando emprestado, a previsão de devolução; não revela localização física, tombo ou dados de alunos. Faça cópias de segurança do banco. Esta versão não controla multas, backup automático ou consultas externas de ISBN. A equipe da biblioteca deve conferir os metadados.

## Requisitos

- Python 3.10 ou superior.
- Ollama local e modelo `llama3.2` para classificar mensagens ambíguas do chat. O cadastro e a busca do catálogo funcionam sem Ollama.
- Não são necessários pacotes Python externos.

## Executar

1. Opcionalmente copie `.env.example` para `.env` para personalizar as configurações.
2. Opcionalmente instale o Ollama e baixe o modelo:

   ```powershell
   ollama pull llama3.2
   ```

3. Na raiz do projeto, inicie o servidor:

   ```powershell
   python server.py
   ```

4. Abra [http://localhost:8000](http://localhost:8000) para a interface de gestão. Alunos podem usar [http://localhost:8000/aluno](http://localhost:8000/aluno).

Não há login nem diferenciação de permissões entre usuários; mantenha o servidor acessível apenas no computador local. O banco `dados/catalogo.db` é criado automaticamente. Configure `CATALOG_DB_PATH` para escolher outro caminho local. Faça cópias de segurança do banco com o servidor parado.

`HOST` e `PORT` podem ser alterados no `.env`. O padrão é `127.0.0.1:8000`. Não exponha o servidor HTTP diretamente à internet.

## Testes

```powershell
python -m unittest discover -s tests
```
