# Gestão de Escalas e Férias

Aplicação web full stack para montar a escala de trabalho de uma equipe, controlar as férias e acompanhar cobranças no mesmo lugar. Os colaboradores são cadastrados uma única vez, e quem está de férias aparece automaticamente na escala e sai da contagem de efetivo do dia.

## Funcionalidades

### Escala
- **Grade semanal:** um clique alterna entre trabalho e folga. As folgas definidas se repetem toda semana.
- **Visão mensal:** mostra trabalho (T), folga (F) e férias (V) dia a dia, com o total de dias trabalhados por pessoa.
- **Carga semanal:** soma as horas de cada colaborador conforme a duração do turno de cada dia.
- **Cobertura mínima:** compara quantas pessoas trabalham em cada dia com o mínimo definido e destaca os dias abaixo dele.
- **Indicadores:** efetivo ativo, folgas na semana, pessoas em férias hoje e conflitos de férias.

### Colaboradores
- Cadastro, edição e exclusão, com matrícula, cargo, departamento, data de admissão e situação (ativo ou inativo).
- Busca por nome, matrícula ou cargo.
- Filtros por departamento e situação.

### Férias
- Registro de períodos com abono e observação.
- Cálculo do saldo a partir da cota anual, descontando dias gozados e abono.
- Limite de abono por lançamento.
- Alerta quando colaboradores ativos do mesmo departamento têm férias sobrepostas.
- Painel com quem está em férias hoje, quem sai nos próximos 30 dias e quem ainda tem saldo.

### Regras configuráveis
- Nome da unidade.
- Cota anual de férias (padrão: 30 dias) e limite de abono (padrão: 10 dias).
- Meta de folgas por pessoa.
- Efetivo mínimo e máximo e duração do turno para cada dia da semana.

### Cobranças e recebimentos
- Cadastro, edição e exclusão de cobranças por cliente.
- Vencimento por data ou por prazo em dias.
- Marcação de recebido, com opção de desfazer.
- Totais de valores atrasados, a receber e recebidos.

### Dados e segurança
- Persistência em PostgreSQL, com gravação em transação.
- Validação de formato e calendário na API com Zod, barrando datas inexistentes (como 31 de fevereiro).
- Login com e-mail e senha: a senha é guardada como hash (`scrypt`), a sessão usa cookie `HttpOnly` e expira em 8 horas, e há limite de tentativas.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Front-end | React 18, Vite 5, CSS |
| Back-end | Node.js 20, Express 4, Zod |
| Banco de dados | PostgreSQL 16 |
| Infraestrutura | Docker Compose, Nginx 1.27 |
| Testes | Vitest |

## Arquitetura

O Nginx atua como ponto de entrada único da aplicação: serve os arquivos estáticos do front-end React (`/`) e a tela de cobranças (`public/`), além de fazer proxy reverso das requisições de `/api` para o servidor Express conectado ao PostgreSQL.

## Capturas de tela

<!-- Substitua pelos caminhos reais das suas imagens ou GIFs -->
<!-- ![Grade semanal e indicadores](docs/escala-semanal.png) -->
<!-- ![Painel de férias](docs/painel-ferias.png) -->

## Como rodar

É preciso ter o [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado e em execução.

1. Clone o repositório:

   ```bash
   git clone [https://github.com/Pedroh93/Gestao_Negocio.git](https://github.com/Pedroh93/Gestao_Negocio.git)
   cd Gestao_Negocio
