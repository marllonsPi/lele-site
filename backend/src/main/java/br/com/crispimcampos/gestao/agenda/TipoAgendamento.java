package br.com.crispimcampos.gestao.agenda;

/** Siglas da spec (item 5) mais RZF razoes finais, CSE cumprimento de sentenca, MPR manifestacao de prova, REP replica, EMI emenda a inicial, DSP despacho, ACJ acordo judicial e ACE acordo extrajudicial (todos seguem a regra de prazo). MAN e a manifestacao comum. Prazos seguem a regra dos 3 dias uteis; AUD e ATD tem data e hora proprias (Fase 4). */
public enum TipoAgendamento {
	CTR("preto"), INI("rosa"), CON("laranja"), MAN("cinza"), AUD("roxo"), REC("marrom"), ATD("azul"),
	RZF("verde-escuro"), CSE("turquesa"), MPR("bege"), REP("amarelo"), EMI("vinho"), DSP("cinza-claro"), ACJ("verde"),
	ACE("verde-claro");

	private final String cor;

	TipoAgendamento(String cor) {
		this.cor = cor;
	}

	public String cor() {
		return cor;
	}

	public boolean ehPrazo() {
		return this != AUD && this != ATD;
	}
}
