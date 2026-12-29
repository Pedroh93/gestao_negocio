# Gestão de Escalas e Férias

Aplicação web full-stack para **montar escalas semanais de trabalho** (como a 5x2 e variações) e **gerenciar férias de colaboradores de forma integrada**, com regras configuráveis, alertas de conflito e persistência em **PostgreSQL**.

Cada visitante possui um espaço isolado via cookie anônimo (`HttpOnly`), garantindo privacidade dos dados sem exigir login.

## Funcionalidades

### Escala Semanal
* **Grade interativa (pessoas × dias da semana):** clique em qualquer dia para alternar entre trabalho e folga.
* **Contagem real de efetivo:** exibe automaticamente quantas pessoas estão trabalhando em cada dia, desconsiderando colaboradores inativos e quem está em período de férias.
* **Marcação automática de férias:** datas cobertas por um período de férias aparecem destacadas diretamente na escala.
* **Navegação por semana:** selecione qualquer data de referência com validação de calendário real.

### Gestão Integrada de Férias
* **Cadastro unificado:** uma única lista de colaboradores compartilhada entre a escala e as férias — sem duplicar registros ou perder sincronia ao renomear alguém.
* **Dados completos no banco:** armazena matrícula, cargo, departamento, data de admissão, situação (ativo/inativo) e histórico de férias em JSONB no PostgreSQL[cite: 47].
* **Painel de indicadores:** acompanha **Em férias hoje**, **Saem em 30 dias** e **Com saldo**[cite: 47].
* **Filtros e busca:** pesquise por nome e filtre por departamento ou situação (todos, ativos, inativos, em férias hoje)[cite: 47].
* **Alertas de conflito:** identifica automaticamente quando dois colaboradores ativos do mesmo departamento possuem férias sobrepostas[cite: 47].
* **Datas em horário local:** cálculo de "hoje" e da semana baseado no fuso local (`America/Sao_Paulo`), evitando virada antecipada de dia em UTC[cite: 47].

### Regras Configuráveis
* **Cota anual de férias** (`vacationDaysPerYear`, padrão: 30 dias) e **limite de abono** (`maxAbonoDays`, padrão: 10 dias) editáveis na aba **Regras**[cite: 47].
* **Parâmetros da escala:** folgas por pessoa, carga semanal, limite de horas extras e duração do turno por dia.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Front-end | React 18, Vite 5, CSS puro |
| Back-end | Node.js 20, Express 4, Zod |
| Banco de dados | PostgreSQL 16 (driver `pg`) |
| Proxy e Build | Nginx 1.27, Docker Compose |
| Testes | Vitest |

[cite: 37, 38, 47]

## Como rodar com Docker

### Pré-requisitos
* [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado e em execução.

### Passo a passo

1. **Crie o arquivo `.env` a partir do modelo:**
   ```bash
   # Linux / macOS
   cp .env.example .env
