package br.com.crispimcampos.gestao.relatorios;

import br.com.crispimcampos.gestao.agenda.TipoAgendamento;

/** Texto em linguagem simples para o cliente, sem jargao nem sigla interna. */
final class Linguagem {

	private Linguagem() {
	}

	static String feito(TipoAgendamento t) {
		return switch (t) {
			case INI -> "Peticao inicial protocolada";
			case CON -> "Contestacao protocolada";
			case MAN -> "Manifestacao protocolada nos autos";
			case REC -> "Recurso protocolado";
			case RZF -> "Razoes finais protocoladas";
			case CSE -> "Cumprimento de sentenca iniciado";
			case MPR -> "Manifestacao sobre provas protocolada";
			case REP -> "Replica protocolada";
			case EMI -> "Emenda a peticao inicial protocolada";
			case DSP -> "Despacho cumprido";
			case ACJ -> "Acordo judicial firmado";
			case ACE -> "Acordo extrajudicial firmado";
			case AUD -> "Audiencia realizada";
			default -> "Providencia realizada";
		};
	}

	static String providencia(TipoAgendamento t) {
		return switch (t) {
			case INI -> "Elaboracao e protocolo da peticao inicial";
			case CON -> "Elaboracao e protocolo da contestacao";
			case MAN -> "Elaboracao e protocolo de manifestacao nos autos";
			case REC -> "Elaboracao e protocolo de recurso";
			case RZF -> "Elaboracao e protocolo das razoes finais";
			case CSE -> "Elaboracao e protocolo do cumprimento de sentenca";
			case MPR -> "Elaboracao e protocolo de manifestacao sobre provas";
			case REP -> "Elaboracao e protocolo da replica";
			case EMI -> "Elaboracao e protocolo da emenda a inicial";
			case DSP -> "Cumprimento de despacho do juizo";
			case ACJ -> "Formalizacao de acordo judicial";
			case ACE -> "Formalizacao de acordo extrajudicial";
			default -> "Providencia prevista";
		};
	}
}
