-- Anotacoes do que ja foi feito no processo, para outro advogado se inteirar. Somente insercao (como as observacoes).
CREATE TABLE nota_processo (
    id          BIGSERIAL PRIMARY KEY,
    processo_id BIGINT      NOT NULL REFERENCES processo (id),
    autor_id    BIGINT      NOT NULL REFERENCES usuario (id),
    texto       TEXT        NOT NULL,
    criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_nota_processo_texto CHECK (length(btrim(texto)) > 0)
);
CREATE INDEX ix_nota_processo ON nota_processo (processo_id, criado_em);

CREATE FUNCTION nota_processo_imutavel() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'nota_processo e somente de insercao';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_nota_processo_imutavel
    BEFORE UPDATE OR DELETE ON nota_processo
    FOR EACH ROW EXECUTE FUNCTION nota_processo_imutavel();
