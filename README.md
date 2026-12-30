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

### Dados
- Persistência em PostgreSQL, com gravação em transação.
- Validação dos dados na API, incluindo datas inexistentes (como 31 de fevereiro).
- Login com e-mail e senha: a senha é guardada como hash (scrypt), a sessão usa cookie `HttpOnly` e expira em 8 horas, e há limite de tentativas.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Front-end | React 18, Vite 5, CSS |
| Back-end | Node.js 20, Express 4, Zod |
| Banco de dados | PostgreSQL 16 |
| Infraestrutura | Docker Compose, Nginx 1.27 |
| Testes | Vitest |

## Como rodar

É preciso ter o [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado e em execução.

1. Clone o repositório:

   ```bash
   git clone https://github.com/Pedroh93/Gestao_Negocio.git
   cd Gestao_Negocio
   ```

2. Crie um arquivo `.env` na raiz do projeto, com uma senha sua:

   ```env
   POSTGRES_PASSWORD=troque-por-uma-senha
   WEB_PORT=8081
   ```

3. Salve o arquivo. Ele não é enviado ao Git.

4. Suba os containers:

   ```bash
   docker compose up -d --build
   ```

5. Acesse [http://localhost:8081](http://localhost:8081) e crie sua conta.

Para parar a aplicação, use `docker compose down`. Os dados são mantidos; o comando `docker compose down -v` apaga também o banco.

## Testes

Com o Node.js 20 instalado:

```bash
npm install
npm test
```

Os testes cobrem as regras de datas, férias e conflitos em `src/lib`.

## API

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/api/health` | Verifica a API e o banco |
| POST | `/api/auth/register` | Cria uma conta |
| POST | `/api/auth/login` | Entra na conta |
| GET | `/api/auth/me` | Retorna o usuário logado |
| POST | `/api/auth/logout` | Encerra a sessão |
| GET | `/api/schedules` | Lista as escalas |
| POST | `/api/schedules` | Cria uma escala |
| GET | `/api/schedules/:id` | Retorna uma escala com os colaboradores |
| PUT | `/api/schedules/:id` | Atualiza uma escala |
| DELETE | `/api/schedules/:id` | Exclui uma escala |
| GET, POST | `/api/schedules/:scheduleId/people` | Lista e cadastra colaboradores |
| GET, PUT, DELETE | `/api/schedules/:scheduleId/people/:id` | Consulta, atualiza e exclui um colaborador |
| GET, POST | `/api/receivables` | Lista e cadastra cobranças |
| PUT, DELETE | `/api/receivables/:id` | Atualiza e exclui uma cobrança |
| PUT | `/api/receivables/:id/payment` | Marca ou desfaz o recebimento |

As rotas de escalas, colaboradores e cobranças exigem login.

## Estrutura

```text
├── src/              # Front-end React
│   └── lib/          # Regras de datas, escala e férias
├── public/           # Tela de cobranças (HTML)
├── server/
│   ├── src/          # API Express
│   └── sql/          # Criação das tabelas
├── docker-compose.yml
├── Dockerfile        # Build do front-end e Nginx
└── nginx.conf
```

## Próximos passos

- Validar saldo e sobreposição de períodos do mesmo colaborador no registro de férias.
- Usar na interface as regras de `src/lib`, já cobertas por testes.
- Recuperação de senha.
- Testes automatizados da API.
