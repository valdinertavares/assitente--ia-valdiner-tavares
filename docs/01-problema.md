# Assistente Bibliotecário Virtual — problema e objetivo

## 1. Cenário

Bibliotecas escolares precisam manter registros bibliográficos organizados e facilitar a localização de livros pela comunidade. A catalogação manual pode exigir tempo, conhecimento de campos técnicos e conferência cuidadosa para manter dados consistentes.

O Assistente Bibliotecário Virtual propõe uma interface digital para apoiar o registro e a consulta do acervo bibliográfico, com informações organizadas e revisão humana antes de considerar um registro concluído.

## 2. Público-alvo

- Bibliotecários e responsáveis pela organização do acervo.
- Servidores escolares que apoiam o registro e a busca de livros.
- Estudantes e comunidade escolar que consultam o acervo.

## 3. Necessidade

Disponibilizar um fluxo acessível para registrar dados bibliográficos, conferir campos importantes e encontrar itens do acervo. O assistente deve orientar o operador e apoiar tarefas de catalogação sem substituir a validação de quem é responsável pela biblioteca.

## 4. Objetivo

Apoiar a catalogação e a consulta do acervo bibliográfico da biblioteca escolar, tornando o registro mais claro, consistente e simples de utilizar em computadores e celulares.

## 5. Referência visual

A interface web usa navegação lateral, barra superior, cards e formulários responsivos para apoiar o uso do assistente bibliotecário. A arquitetura e as integrações seguem as definições descritas em [06-tecnologia.md](./06-tecnologia.md) e [07-integrações.md](./07-integrações.md).

## 6. Escopo do assistente

O sistema oferece gestão do acervo, cadastros locais de alunos e servidores, registro de empréstimos e devoluções e um portal do aluno para consulta pública e solicitações encaminhadas à biblioteca.

## 7. Situação da implementação

O sistema oferece cadastro, edição, remoção e busca local de registros bibliográficos em SQLite, fluxos de empréstimo e devolução e respostas controladas para dúvidas de catalogação. A busca pública permite pesquisar por título ou autor e indica a disponibilidade; para livros emprestados, informa a previsão de devolução cadastrada. O Ollama local é usado apenas para classificar mensagens ambíguas; os dados bibliográficos não são enviados ao modelo.

A versão não integra fontes externas nem oferece backup automático. Não há login: a gestão fica disponível a quem acessar o servidor local. Alunos podem usar somente a página do assistente para consultar o acervo, conferir a situação dos livros e ver a previsão de devolução; mantenha o servidor restrito ao computador da biblioteca.
