# Requisitos do Assistente Bibliotecário Virtual

Este documento define o sistema de catalogação bibliográfica, empréstimos e cadastros locais de alunos e servidores. A aplicação usa servidor Python próprio, SQLite local e Ollama para classificação de mensagens ambíguas do assistente bibliotecário.

## 1. Problema e público-alvo

Bibliotecas escolares precisam cadastrar dados do acervo com consistência e localizar livros por informações bibliográficas e físicas.

Público-alvo:

- Bibliotecários e responsáveis pelo acervo;
- Servidores escolares que apoiam a catalogação;
- Estudantes e comunidade escolar que consultam os registros.

## 2. Requisitos funcionais implementados

1. Cadastrar registros bibliográficos com tombo, título, autoria, responsabilidade secundária, edição, local e ano de publicação, editora, descrição física, ISBN, CDD, CDU, assunto, localização e situação do exemplar.
2. Exigir título; permitir tombo vazio, mas garantir que todo tombo informado seja único.
3. Editar e remover registros existentes.
4. Pesquisar por título, autoria, responsabilidade secundária, dados editoriais, assunto, ISBN, tombo, CDD, CDU ou localização, sem diferenciar maiúsculas/minúsculas ou acentos.
5. Exibir totais do catálogo e contagens por situação registrada.
6. Orientar sobre catalogação e campos usando respostas controladas; classificar mensagens ambíguas com Ollama local.
7. Validar entradas e apresentar erros de duplicidade ou dados inválidos.
8. Cadastrar, editar, remover e pesquisar alunos por nome, matrícula/código ou turma/ano.
9. Exigir o nome completo; manter matrícula/código, turma, turno, responsável e contato opcionais, validando a unicidade da matrícula quando informada.
10. Oferecer ajuda contextual e determinística sobre o formulário de alunos, executada no navegador sem chamar o Ollama.
11. Omitir o contato do responsável das respostas da listagem e da busca; disponibilizá-lo apenas ao consultar um cadastro para edição.
12. Permitir que o aluno pesquise o acervo por autor ou título e informar a previsão de devolução quando o exemplar estiver emprestado.

## 3. Campos bibliográficos

- **Tombo:** opcional, único quando informado.
- **Título:** obrigatório.
- **Autor ou autores:** opcional.
- **Responsabilidade secundária, edição, local de publicação, editora, ano de publicação e descrição física:** opcionais.
- **ISBN:** opcional.
- **CDD e CDU:** opcionais.
- **Assunto:** opcional.
- **Localização física:** opcional.
- **Situação:** disponível ou emprestado; empréstimos e devoluções atualizam o estado do exemplar.

## 4. Requisitos não funcionais

1. **Usabilidade e responsividade:** navegação simples em celular e computador.
2. **Integridade:** validação no servidor, consultas parametrizadas e transações SQLite.
3. **Privacidade:** cadastros de alunos ficam no SQLite local; a ajuda contextual não transmite perguntas ou campos ao Ollama. O contato do responsável é opcional e não aparece na listagem nem na busca.
4. **Confiabilidade:** o assistente não inventa metadados nem simula salvamento.
5. **Segurança:** limite de tamanho das solicitações, política de segurança da página e servidor local por padrão.
6. **Acessibilidade:** rótulos, mensagens de estado e controles navegáveis.

## 5. Limites da versão

- O sistema não integra provedores externos de ISBN ou catálogos bibliográficos.
- O sistema registra empréstimos, datas previstas e devoluções; não controla multas, avisos de atraso ou renovação automática.
- O cadastro de alunos não é um sistema acadêmico, não controla matrículas escolares nem valida a relação entre aluno, turma e responsável.
- Não há login nem permissões: alunos acessam o assistente e os dados públicos do acervo, incluindo a situação do livro e a previsão de devolução, enquanto a gestão local fica acessível a quem alcançar o servidor. Mantenha o servidor restrito ao computador da biblioteca. Não há sincronização em nuvem ou backup automático.
- O arquivo SQLite contém dados locais sem criptografia; restrinja o computador e o arquivo à equipe autorizada. Não exponha o servidor HTTP diretamente à internet.
- A equipe da biblioteca deve conferir autoria, edição, ISBN e classificação.

## 6. Critérios de aceitação

1. Um livro com título válido pode ser criado e persiste após reiniciar o servidor.
2. Tombo duplicado é recusado com mensagem clara.
3. Registros podem ser editados, removidos e encontrados por qualquer campo pesquisável.
4. A busca ignora diferenças de acentos e caixa.
5. O status das operações só indica sucesso após confirmação do SQLite.
6. Perguntas conhecidas recebem resposta fixa; mensagens ambíguas usam somente classificação local e respostas permitidas.
7. Um aluno com nome válido pode ser criado, editado, removido e localizado por nome, código ou turma.
8. Código de matrícula duplicado é recusado; campos opcionais podem ficar vazios.
9. A listagem de alunos não contém contato do responsável; a edição recupera o cadastro completo.
10. A ajuda de cadastro explica campos sem enviar a pergunta ao endpoint `/api/chat` ou ao Ollama.
