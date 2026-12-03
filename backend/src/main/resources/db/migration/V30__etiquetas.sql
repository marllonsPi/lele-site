-- Etiquetas (marcadores) que as socias cadastram e que marcam processos e agendamentos (ex.: Estrategico, Sensivel).
-- Catalogo nunca e apagado: desativar some dos combos, mas o vinculo antigo continua legivel.
CREATE TABLE etiqueta (
    id        BIGSERIAL PRIMARY KEY,
    nome      VARCHAR(40) NOT NULL,
    cor       VARCHAR(7)  NOT NULL,
    ativo     BOOLEAN     NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_etiqueta_nome UNIQUE (nome),
    CONSTRAINT ck_etiqueta_nome CHECK (length(btrim(nome)) > 0),
    CONSTRAINT ck_etiqueta_cor CHECK (cor ~ '^#[0-9a-fA-F]{6}$')
);

INSERT INTO etiqueta (nome, cor) VALUES
    ('Estratégico', '#2563eb'),
    ('Sensível', '#dc2626'),
    ('Cliente-chave', '#0891b2'),
    ('Prioridade alta', '#d97706');

CREATE TABLE processo_etiqueta (
    processo_id BIGINT NOT NULL REFERENCES processo (id),
    etiqueta_id BIGINT NOT NULL REFERENCES etiqueta (id),
    PRIMARY KEY (processo_id, etiqueta_id)
);
CREATE INDEX ix_processo_etiqueta_etiqueta ON processo_etiqueta (etiqueta_id);

CREATE TABLE agendamento_etiqueta (
    agendamento_id BIGINT NOT NULL REFERENCES agendamento (id),
    etiqueta_id    BIGINT NOT NULL REFERENCES etiqueta (id),
    PRIMARY KEY (agendamento_id, etiqueta_id)
);
CREATE INDEX ix_agendamento_etiqueta_etiqueta ON agendamento_etiqueta (etiqueta_id);
