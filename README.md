# Gestão de Escalas e Férias

Aplicação web full stack para montar a escala de trabalho de uma equipe e controlar as férias no mesmo lugar. Os colaboradores são cadastrados uma única vez, e quem está de férias aparece automaticamente na escala e sai da contagem de efetivo do dia.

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

### Dados
- Persistência em PostgreSQL, com gravação em transação.
- Validação dos dados na API, incluindo datas inexistentes (como 31 de fevereiro).
- Sem login: cada navegador recebe um espaço próprio, identificado por um cookie `HttpOnly`. Se o cookie for apagado, o acesso aos dados daquele espaço é perdido.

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

2. Crie o arquivo `.env` a partir do modelo:

   ```bash
   # Linux e macOS
   cp .env.example .env

   # Windows (PowerShell)
   Copy-Item .env.example .env
   ```

3. Abra o `.env` e troque o valor de `POSTGRES_PASSWORD`.

4. Suba os containers:

   ```bash
   docker compose up -d --build
   ```

5. Acesse [http://localhost:8080](http://localhost:8080).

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
| GET | `/api/schedules` | Lista as escalas |
| POST | `/api/schedules` | Cria uma escala |
| GET | `/api/schedules/:id` | Retorna uma escala com os colaboradores |
| PUT | `/api/schedules/:id` | Atualiza uma escala |
| DELETE | `/api/schedules/:id` | Exclui uma escala |

## Estrutura

```text
├── src/              # Front-end React
│   └── lib/          # Regras de datas, escala e férias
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
- Adicionar autenticação de usuários.


