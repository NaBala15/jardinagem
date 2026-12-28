-- ==========================================================================
-- Esquema do banco da gestão da jardinagem — Cloudflare D1
--
-- NÃO precisa colar isto em lugar nenhum: o Worker cria tudo sozinho no
-- primeiro pedido à API. Está aqui para ninguém estranhar uma tabela que
-- "apareceu", e para dar onde olhar quando algo não bater.
--
-- O padrão é o mesmo do painel de clientes: uma coluna `dados` com o registro
-- inteiro em JSON, mais as colunas que a consulta de fato usa (id e data).
-- Colunas separadas para cada campo dariam uma migração a cada campo novo.
-- ==========================================================================

CREATE TABLE IF NOT EXISTS clientes (
  id    TEXT PRIMARY KEY,   -- c-xxxxx
  dados TEXT NOT NULL       -- nome, frequência, valor por visita, jardim, resíduo...
);

CREATE TABLE IF NOT EXISTS visitas (
  id         TEXT PRIMARY KEY,  -- v-xxxxx
  data       TEXT NOT NULL,     -- 2027-01-15 (usada para ordenar e filtrar o mês)
  cliente_id TEXT,              -- nulo = serviço avulso
  dados      TEXT NOT NULL      -- horários, valor, extra, recebido, anotação
);
CREATE INDEX IF NOT EXISTS visitas_data ON visitas (data);

CREATE TABLE IF NOT EXISTS gastos (
  id    TEXT PRIMARY KEY,       -- g-xxxxx
  data  TEXT NOT NULL,
  dados TEXT NOT NULL           -- categoria, valor, detalhe, cliente
);
CREATE INDEX IF NOT EXISTS gastos_data ON gastos (data);

CREATE TABLE IF NOT EXISTS config (
  chave TEXT PRIMARY KEY,       -- gasolina_por_dia, reserva_equipamento...
  valor TEXT NOT NULL           -- em JSON, para guardar número e texto igual
);
