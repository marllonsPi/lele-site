-- Novos tipos de prazo/andamento (siglas de 3 letras) e marcacoes no processo:
-- concluido (sai da agenda e entra nos relatorios) e "cliente atualizado" (aviso de movimentacao).
ALTER TABLE agendamento DROP CONSTRAINT ck_agendamento_tipo;
ALTER TABLE agendamento ADD CONSTRAINT ck_agendamento_tipo CHECK (tipo IN
    ('CTR', 'INI', 'CON', 'MAN', 'AUD', 'REC', 'ATD', 'RZF', 'CSE', 'MPR', 'REP', 'EMI', 'DSP', 'ACJ', 'ACE'));

ALTER TABLE processo ADD COLUMN concluido_em TIMESTAMPTZ;
ALTER TABLE processo ADD COLUMN concluido_por BIGINT REFERENCES usuario (id);
ALTER TABLE processo ADD COLUMN cliente_atualizado_em TIMESTAMPTZ;
ALTER TABLE processo ADD COLUMN cliente_atualizado_por BIGINT REFERENCES usuario (id);
ALTER TABLE processo ADD CONSTRAINT ck_processo_concluido CHECK ((concluido_em IS NULL) = (concluido_por IS NULL));
