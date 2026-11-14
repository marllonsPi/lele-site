package br.com.crispimcampos.gestao.relatorios;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Escritor minimo de .xlsx (zip + XML) para os relatorios internos: titulo, subtitulo, cabecalho em negrito com filtro e
 * linhas de texto. Sem dependencia externa (a VM tem 1 GB), simetrico ao leitor da importacao.
 */
final class XlsxEscritor {

	private XlsxEscritor() {
	}

	static byte[] gerar(RelatorioDados d) {
		ByteArrayOutputStream saida = new ByteArrayOutputStream();
		try (ZipOutputStream zip = new ZipOutputStream(saida, StandardCharsets.UTF_8)) {
			parte(zip, "[Content_Types].xml", """
					<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
					<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\
					<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\
					<Default Extension="xml" ContentType="application/xml"/>\
					<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>\
					<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>\
					<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>\
					</Types>""");
			parte(zip, "_rels/.rels", """
					<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
					<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\
					<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>\
					</Relationships>""");
			parte(zip, "xl/workbook.xml", """
					<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
					<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">\
					<sheets><sheet name="Relatorio" sheetId="1" r:id="rId1"/></sheets></workbook>""");
			parte(zip, "xl/_rels/workbook.xml.rels", """
					<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
					<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\
					<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>\
					<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>\
					</Relationships>""");
			parte(zip, "xl/styles.xml", """
					<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
					<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">\
					<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font>\
					<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>\
					<font><b/><sz val="14"/><name val="Calibri"/></font></fonts>\
					<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>\
					<fill><patternFill patternType="solid"><fgColor rgb="FF100C08"/><bgColor indexed="64"/></patternFill></fill></fills>\
					<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>\
					<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>\
					<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>\
					<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>\
					<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>\
					</styleSheet>""");
			parte(zip, "xl/worksheets/sheet1.xml", planilha(d));
		} catch (IOException e) {
			throw new IllegalStateException("Nao foi possivel gerar a planilha", e);
		}
		return saida.toByteArray();
	}

	private static String planilha(RelatorioDados d) {
		int colunas = Math.max(1, d.colunas().size());
		int[] largura = new int[colunas];
		for (int c = 0; c < colunas; c++) {
			largura[c] = Math.max(10, d.colunas().get(c).length() + 2);
		}
		for (List<String> l : d.linhas()) {
			for (int c = 0; c < colunas && c < l.size(); c++) {
				largura[c] = Math.min(60, Math.max(largura[c], texto(l.get(c)).length() + 2));
			}
		}
		StringBuilder b = new StringBuilder("""
				<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
				<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">""");
		b.append("<sheetViews><sheetView workbookViewId=\"0\"><pane ySplit=\"4\" topLeftCell=\"A5\" activePane=\"bottomLeft\" state=\"frozen\"/></sheetView></sheetViews>");
		b.append("<cols>");
		for (int c = 0; c < colunas; c++) {
			b.append("<col min=\"").append(c + 1).append("\" max=\"").append(c + 1).append("\" width=\"").append(largura[c]).append("\" customWidth=\"1\"/>");
		}
		b.append("</cols><sheetData>");
		linha(b, 1, List.of(d.titulo()), 2);
		linha(b, 2, List.of(d.subtitulo() == null ? "" : d.subtitulo()), 0);
		linha(b, 3, List.of(d.geradoEm() == null ? "" : "Gerado em " + d.geradoEm()), 0);
		linha(b, 4, d.colunas(), 1);
		int n = 5;
		for (List<String> l : d.linhas()) {
			linha(b, n++, l, 0);
		}
		b.append("</sheetData>");
		b.append("<autoFilter ref=\"A4:").append(coluna(colunas - 1)).append(Math.max(4, n - 1)).append("\"/></worksheet>");
		return b.toString();
	}

	private static void linha(StringBuilder b, int numero, List<String> celulas, int estilo) {
		b.append("<row r=\"").append(numero).append("\">");
		for (int c = 0; c < celulas.size(); c++) {
			b.append("<c r=\"").append(coluna(c)).append(numero).append("\" t=\"inlineStr\"");
			if (estilo != 0) {
				b.append(" s=\"").append(estilo).append('"');
			}
			b.append("><is><t xml:space=\"preserve\">").append(escapar(texto(celulas.get(c)))).append("</t></is></c>");
		}
		b.append("</row>");
	}

	/** 0 -> A, 25 -> Z, 26 -> AA. */
	static String coluna(int indice) {
		StringBuilder s = new StringBuilder();
		for (int i = indice; i >= 0; i = i / 26 - 1) {
			s.insert(0, (char) ('A' + i % 26));
		}
		return s.toString();
	}

	private static String texto(String s) {
		return s == null ? "" : s;
	}

	/** Escapa XML e remove caracteres de controle invalidos no formato. */
	private static String escapar(String s) {
		StringBuilder b = new StringBuilder(s.length());
		for (char ch : s.toCharArray()) {
			switch (ch) {
				case '&' -> b.append("&amp;");
				case '<' -> b.append("&lt;");
				case '>' -> b.append("&gt;");
				case '"' -> b.append("&quot;");
				default -> {
					if (ch >= 0x20 || ch == '\t' || ch == '\n' || ch == '\r') {
						b.append(ch);
					}
				}
			}
		}
		return b.toString();
	}

	private static void parte(ZipOutputStream zip, String nome, String conteudo) throws IOException {
		zip.putNextEntry(new ZipEntry(nome));
		zip.write(conteudo.getBytes(StandardCharsets.UTF_8));
		zip.closeEntry();
	}
}
