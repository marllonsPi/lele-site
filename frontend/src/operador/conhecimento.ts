export interface Verbete {
  id: string
  titulo: string
  /** Perguntas e palavras com que a pessoa costuma chegar aqui. */
  gatilhos: string[]
  resposta: string
  passos?: string[]
  /** Comando do assistente que faz (ou abre) o que o verbete explica. */
  comando?: string
  /** Vazio = todos os perfis; o assistente nao ensina o que a pessoa nao pode fazer. */
  perfis?: string[]
  /** So o acesso mestre (suporte). */
  mestre?: boolean
}

/** Tudo o que o assistente sabe sobre o sistema (fonte: docs/00-especificacao.md e as telas). */
export const VERBETES: Verbete[] = [
  {
    id: 'prazo-lancar',
    titulo: 'Como lançar um prazo',
    gatilhos: ['lancar prazo', 'novo prazo', 'criar prazo', 'cadastrar prazo', 'prazo fatal', 'prazo interno', 'intimacao'],
    resposta: 'Todo prazo é ligado a um processo e tem três datas: início (data da intimação), prazo interno (3 dias úteis antes do fatal; é a data de trabalho que aparece na agenda) e prazo fatal.',
    passos: ['Abra Prazos.', 'Escolha o processo, o tipo (CTR, INI, CON, MAN, REC) e o responsável.', 'Informe início e prazo fatal; o interno é calculado em dias úteis.', 'Salve: o prazo fica "Aguardando conferência" até outra pessoa validar.'],
    comando: 'ir:/prazos',
  },
  {
    id: 'prazo-conferencia',
    titulo: 'Dupla conferência de prazos',
    gatilhos: ['conferir prazo', 'conferencia', 'quem confere', 'aguardando conferencia', 'validar prazo', 'estagiario confere'],
    resposta: 'Quem lança o prazo não pode ser quem confirma: outra pessoa valida a contagem, e o sistema registra quem lançou e quem conferiu. Estagiários não conferem prazos.',
    passos: ['Abra Conferência.', 'Confira a contagem de cada prazo lançado por outra pessoa.', 'Confirme ou devolva.'],
    comando: 'ir:/conferencia',
  },
  {
    id: 'tipos',
    titulo: 'Tipos de agendamento e cores',
    gatilhos: ['tipos', 'siglas', 'ctr', 'ini', 'con', 'man', 'aud', 'rec', 'atd', 'bolinha', 'cores'],
    resposta: 'CTR controladoria (preto), INI petição inicial (rosa), CON contestação (laranja), MAN manifestação (cinza), AUD audiência (roxo), REC recurso (marrom), ATD atendimento (azul). Na agenda: vermelho = vencido (até 30 dias), amarelo = do dia, verde = dia seguinte; o ícone marca URGENTE.',
    comando: 'ir:/agenda',
  },
  {
    id: 'audiencia',
    titulo: 'Audiências e atendimentos',
    gatilhos: ['audiencia', 'atendimento', 'marcar', 'compromisso', 'conflito de agenda', 'sobreposicao', 'horario'],
    resposta: 'Audiências (AUD) e atendimentos (ATD) têm data e hora próprias e não seguem a regra dos 3 dias úteis. Audiência pede modalidade (presencial/online) e local ou link, e avisa 10 dias antes e na véspera. O sistema alerta sobreposição para o mesmo advogado e entre audiências do escritório.',
    passos: ['Abra Agenda ou Atendimento.', 'Informe data, hora, duração, modalidade e local/link.', 'Atendimento concluído gera o registro em Atendimento.'],
    comando: 'ir:/agenda',
  },
  {
    id: 'publicacoes-fila',
    titulo: 'Fila "A classificar"',
    gatilhos: ['publicacoes', 'a classificar', 'classificar', 'fila', 'intimacoes', 'descartar publicacao', 'djen'],
    resposta: 'Toda publicação capturada entra na fila "A classificar". Uma sócia a classifica (define tipo, responsável e datas, e o prazo nasce aguardando conferência) ou a descarta com motivo obrigatório. Nada some sem registro. Ao classificar, o sistema já sugere tipo, prazo e datas lendo o texto; confira antes de salvar.',
    passos: ['Abra Publicações.', 'Se o processo não estiver cadastrado, use "Cadastrar processo automaticamente".', 'Clique em Classificar, confira o que foi preenchido e salve.'],
    comando: 'ir:/publicacoes',
  },
  {
    id: 'cadastro-auto',
    titulo: 'Cadastro automático de processo e cliente',
    gatilhos: ['cadastrar processo automaticamente', 'cadastro automatico', 'processo nao cadastrado', 'cliente automatico', 'partes'],
    resposta: 'Para publicações do DJEN o sistema guarda classe, órgão, tipo de comunicação, link e partes. "Cadastrar processo automaticamente" cria o processo com esses dados, reaproveita ou cria o cliente que você escolher e registra as demais partes como parte contrária.',
    comando: 'ir:/publicacoes',
  },
  {
    id: 'captura',
    titulo: 'Como funciona a captura',
    gatilhos: ['captura', 'capturar', 'buscar publicacoes', 'fontes', 'domicilio judicial', 'gmail', 'email push', 'executar captura'],
    resposta: 'As fontes são: DJEN (busca por número de OAB, automática), e-mail via Gmail (de quem conectou a conta Google; padrão "from:jus.br") e Domicílio Judicial (sem conector: só entra por importação manual). Os itens passam pelos filtros, são cruzados pelo número do processo (sem duplicar) e entram na fila.',
    passos: ['Em Captura, use "Executar captura agora" para buscar já.', 'Ou ligue a captura diária (6h, últimos 3 dias; vem desligada).'],
    comando: 'ir:/captura',
  },
  {
    id: 'captura-diaria',
    titulo: 'Captura diária automática',
    gatilhos: ['captura diaria', 'ligar captura', 'desligar captura', 'automatica', 'agendar', '6h'],
    resposta: 'Fica desligada por padrão. Quando ligada, roda todo dia às 6h (horário de Brasília) olhando os últimos 3 dias; repetir é seguro porque cada passada é idempotente. Liga e desliga na tela Captura, sem reiniciar nada.',
    comando: 'captura-ligar',
  },
  {
    id: 'filtros',
    titulo: 'Filtros de captura',
    gatilhos: ['filtro', 'filtros', 'ignorar', 'ignorados', 'trt', 'excecao', 'excecoes', 'prefixo'],
    resposta: 'Um filtro tem fonte, prefixo de tribunal e exceções. Ex.: prefixo "TRT" com exceção "TRT-10" ignora todos os TRT, menos o TRT-10. Dá para editar, desativar/reativar e excluir. O que o filtro ignora fica no registro de ignorados; excluir o filtro não apaga esse registro.',
    passos: ['Contas e OABs → escolha a pessoa → aba Captura, ou a tela Captura.', 'Use editar, desativar ou excluir na linha do filtro.'],
    comando: 'ir:/captura',
  },
  {
    id: 'oab',
    titulo: 'OABs e contas',
    gatilhos: ['oab', 'nova oab', 'suplementar', 'criar usuario', 'nova conta', 'desativar usuario', 'perfil', 'senha', 'redefinir senha'],
    resposta: 'Só sócias gerenciam contas. Cada advogado pode ter várias OABs (principal e suplementares); ao incluir uma, a captura passa a monitorá-la sozinha. Contas desativadas não entram, mas o histórico é preservado. Perfis: Sócia, Advogado, Assistente e Estagiário (este com supervisor).',
    passos: ['Abra Contas e OABs.', 'Escolha a pessoa e use as abas: Dados e perfil, Contato e alertas, OABs, Captura, Acesso.'],
    comando: 'ir:/usuarios',
  },
  {
    id: 'visibilidade',
    titulo: 'Quem vê o quê',
    gatilhos: ['visibilidade', 'quem ve', 'permissao', 'permissoes', 'acesso', 'wendell', 'andressa', 'luana', 'titular'],
    resposta: 'A visibilidade é por titular da publicação e é configurável pelas sócias. Em regra: sócias veem o das sócias; Andressa e Wendell veem só o próprio (as sócias veem para conferência); Luana vê Leticia, Lorraynny e Andressa; estagiário vê só o que lhe for distribuído. O servidor é quem decide: esconder um menu não dá acesso a ninguém.',
    comando: 'ir:/visibilidade',
  },
  {
    id: 'processo',
    titulo: 'Processos e clientes',
    gatilhos: ['processo', 'cliente', 'cadastrar processo', 'novo cliente', 'cpf', 'cnpj', 'partes', 'vara', 'classe'],
    resposta: 'Cliente tem nome, CPF/CNPJ, contatos, endereço e observações. Processo tem número CNJ (validado), tribunal, vara/comarca, classe, partes, advogado responsável, situação e valor da causa. Todo agendamento é ligado a um processo, e todo processo a um cliente.',
    passos: ['Cadastre o cliente em Clientes.', 'Cadastre o processo em Processos, escolhendo o cliente e o advogado.'],
    comando: 'ir:/processos',
  },
  {
    id: 'alertas',
    titulo: 'Alertas automáticos',
    gatilhos: ['alerta', 'alertas', 'email', 'whatsapp', 'aviso', 'vespera', 'notificacao'],
    resposta: 'Os alertas por e-mail avisam na véspera do prazo interno e do fatal, 10 dias antes e na véspera das audiências, na véspera de atendimentos e trazem um resumo diário de vencidos, com cópia às sócias. WhatsApp depende de provedor ainda não ligado. Cada pessoa liga/desliga o e-mail e escolhe o endereço em Contato e alertas.',
    comando: 'ir:/seguranca',
  },
  {
    id: 'relatorios',
    titulo: 'Relatórios',
    gatilhos: ['relatorio', 'relatorios', 'pdf', 'relatorio ao cliente', 'aprovar relatorio', 'timbre'],
    resposta: 'Internos: agenda do dia, por pessoa, finalizados/pendentes/vencidos, atendimentos e financeiro por cliente. Ao cliente: o sistema gera um rascunho em linguagem simples, um advogado responsável ou sócia revisa e aprova, e só então sai em PDF com timbre. Nada informal vai ao cliente: observações, prazos internos, conferências e nomes de quem executou ficam de fora.',
    comando: 'ir:/relatorios',
  },
  {
    id: 'financeiro',
    titulo: 'Financeiro',
    gatilhos: ['financeiro', 'honorarios', 'parcela', 'custas', 'exito', 'sucumbencia', 'contrato'],
    resposta: 'Por cliente e processo: contrato de honorários, parcelas (a vencer, pagas, em atraso), custas e despesas, honorários de êxito e sucumbência. Acesso restrito às sócias.',
    comando: 'ir:/financeiro',
  },
  {
    id: 'modelos',
    titulo: 'Modelos de peças',
    gatilhos: ['modelo', 'modelos', 'peca', 'pecas', 'minuta', 'biblioteca'],
    resposta: 'A biblioteca de modelos é organizada por tipo (INI, CON, MAN, REC) e área do direito. Anexos de peças e documentos ficam no agendamento e no processo.',
    comando: 'ir:/modelos',
  },
  {
    id: 'conclusao',
    titulo: 'Concluir tarefa e conferência das sócias',
    gatilhos: ['concluir', 'finalizar', 'finalizado', 'devolver', 'conferido', 'devolvido', 'observacao'],
    resposta: 'Ao finalizar, o agendamento vai ao relatório do responsável e às sócias para conferência; a sócia marca "Conferido" ou "Devolvido" com motivo. Estagiário passa antes pelo supervisor. Cada agendamento tem observações em texto livre com histórico (quem escreveu e quando).',
    comando: 'ir:/agenda',
  },
  {
    id: 'painel',
    titulo: 'Painel das sócias',
    gatilhos: ['painel', 'carga de trabalho', 'atrasos', 'semana', 'visao geral'],
    resposta: 'Visão exclusiva das sócias: tarefas por pessoa, atrasos, carga de trabalho, prazos da semana, audiências e atendimentos próximos, itens aguardando conferência e a fila "A classificar".',
    comando: 'ir:/painel',
  },
  {
    id: 'google',
    titulo: 'Conectar o Gmail (Google)',
    gatilhos: ['google', 'conectar gmail', 'conexao google', 'oauth', 'email nao captura'],
    resposta: 'A captura por e-mail só funciona para quem conectou a própria conta Google. Sem conexão, o Gmail dessa pessoa não é lido. Veja a conexão na sua conta.',
    comando: 'ir:/seguranca',
  },
  {
    id: 'seguranca',
    titulo: 'Minha conta e segurança',
    gatilhos: ['minha conta', 'dois fatores', '2fa', 'trocar senha', 'seguranca', 'login', 'sair'],
    resposta: 'Em Minha conta você altera contato, e-mail de alertas, assinatura e segurança (senha e verificação em duas etapas). Acesso mestre é para quem administra o sistema.',
    comando: 'ir:/seguranca',
  },
  {
    id: 'atalhos',
    titulo: 'Atalhos do assistente',
    gatilhos: ['o que voce faz', 'atalho', 'ctrl k', 'comandos', 'como usar o assistente'],
    resposta: 'Abra o assistente com Ctrl+K ou clicando no ✦. Digite o que quer: ele responde dúvidas sobre o sistema, abre telas e executa ações (com confirmação). Ele também avisa o que está pendente, como publicações a classificar e prazos para conferir.',
  },
  {
    id: 'tour',
    titulo: 'Tour guiado e Central de ajuda',
    gatilhos: ['tour', 'tutorial', 'primeiros passos', 'comecar', 'sou nova', 'sou novo', 'nao sei usar', 'treinamento', 'central de ajuda', 'manual'],
    resposta: 'O tour apresenta o sistema em poucos passos, do menu ao assistente, adaptado ao seu perfil. Ele abre sozinho no primeiro acesso e pode ser refeito quando quiser. A Central de ajuda reúne guias por tarefa, o significado das cores e siglas e as perguntas mais comuns.',
    passos: ['Abra Ajuda e tour no menu (grupo Conta).', 'Clique em "Fazer o tour" para o passo a passo.', 'Ou digite "tour" aqui no assistente.'],
    comando: 'tour',
  },
  {
    id: 'area',
    titulo: 'Área de atuação e cadastro incompleto',
    gatilhos: ['area', 'area de atuacao', 'cadastro incompleto', 'area pendente', 'sem area', 'civel', 'familia', 'trabalhista', 'criminal'],
    resposta: 'Todo cliente precisa de pelo menos uma área de atuação (pode ter várias); processo e contrato têm uma. Sem área o cadastro aparece como "incompleto" e o processo como "área pendente". Clientes criados a partir de publicação nascem incompletos: complete a área depois. Clientes, processos, painel e financeiro têm filtro por área.',
    passos: ['Abra Clientes: o aviso no topo conta os cadastros incompletos (a ordem "Cadastro incompleto primeiro" os traz para cima).', 'Edite o cliente e escolha a(s) área(s).', 'Em Processos, resolva os de "área pendente".'],
    comando: 'ir:/clientes',
  },
  {
    id: 'audiencia-publicacao',
    titulo: 'Audiência a partir de uma publicação',
    gatilhos: ['audiencia publicacao', 'publicacao audiencia', 'classificar como audiencia', 'intimada audiencia', 'aud publicacao'],
    resposta: 'Se a publicação intima para uma audiência, classifique-a como Audiência (AUD): informe data, hora, duração, modalidade e local ou link. A agenda nasce com a data da audiência, sem a regra do prazo interno de 3 dias úteis. O processo continua obrigatório e a classificação é das sócias.',
    passos: ['Abra Publicações e clique em Classificar.', 'Escolha o tipo Audiência (AUD).', 'Preencha data, hora, duração, modalidade e local/link e salve.'],
    comando: 'ir:/publicacoes',
    perfis: ['SOCIA'],
  },
  {
    id: 'atendimento-proposta',
    titulo: 'Atendimento, proposta e contrato',
    gatilhos: ['atendimento', 'proposta', 'orcamento', 'reuniao com cliente', 'fechar contrato', 'assinatura', 'assinar contrato', 'minuta', 'contrato de honorarios', 'quanto cobrar'],
    resposta: 'No atendimento o advogado escolhe a seccional, a área e os serviços e o sistema mostra o mínimo da OAB, o valor da tabela do escritório, o valor sugerido, o êxito e o parcelamento. A proposta guarda o sugerido e o fechado. Gera a minuta do contrato em .docx; quando uma sócia marca como assinada, o contrato e as parcelas entram no financeiro.',
    passos: ['Abra Atendimento e registre ou abra o atendimento do cliente.', 'No quadro de sugestão, escolha seccional, área e serviços.', 'Informe o valor fechado (abaixo do mínimo da OAB exige motivo e justificativa).', 'Gere a minuta; a sócia registra a assinatura.'],
    comando: 'ir:/atendimento',
  },
  {
    id: 'honorarios-tabela',
    titulo: 'Tabelas de honorários (OAB e escritório)',
    gatilhos: ['tabela de honorarios', 'tabela oab', 'urh', 'minimo da oab', 'abaixo do minimo', 'desconto pacote', 'valor sugerido', 'importar tabela', 'seccional'],
    resposta: 'Em Honorários as sócias mantêm a tabela da OAB (por seccional, DF e SP) e a do escritório, separadas e versionadas: cada importação cria uma versão nova e a anterior vira histórico. Dá para editar itens, atualizar a URH (recalcula os mínimos) e ajustar a política (fator, descontos). Fechar abaixo do mínimo da OAB pede justificativa e entra no relatório. A tabela da OAB/SP ainda precisa ser enviada.',
    comando: 'ir:/honorarios',
    perfis: ['SOCIA'],
  },
  {
    id: 'financeiro-painel',
    titulo: 'Painel financeiro e parcelas vencidas',
    gatilhos: ['recebido', 'em aberto', 'parcela vencida', 'inadimplencia', 'atraso de pagamento', 'despesa', 'painel financeiro', 'faturamento por area', 'a vencer', 'pago'],
    resposta: 'O painel mostra recebido e em aberto por mês, parcelas vencidas com dias de atraso, o que vence em 7 e 30 dias e a receita por área. As sócias recebem um alerta diário de parcelas vencidas (sem nome de cliente na mensagem). Cada parcela aparece como a vencer, em atraso, paga ou cancelada. O contrato aceita valor zero quando só há êxito.',
    passos: ['Abra o Painel (bloco financeiro) para o resumo.', 'Abra Financeiro para lançar contrato, parcela, custa ou despesa e atualizar a situação das parcelas.'],
    comando: 'ir:/financeiro',
    perfis: ['SOCIA'],
  },
  {
    id: 'comentarios-site',
    titulo: 'Comentários do site',
    gatilhos: ['comentario', 'comentarios', 'depoimento', 'moderar', 'aprovar comentario', 'site publico', 'avaliacao'],
    resposta: 'Os comentários enviados pelo site chegam por e-mail às sócias, com um link de moderação, e também ficam na fila de Comentários. Abrir o link não decide nada: é preciso clicar em Aprovar e publicar ou Rejeitar, e a primeira decisão vale. O aprovado aparece no site na hora. Sem e-mail configurado, o comentário fica só na fila.',
    comando: 'ir:/comentarios',
    perfis: ['SOCIA'],
  },
  {
    id: 'drive-escritorio',
    titulo: 'Drive do escritório e anexos',
    gatilhos: ['drive', 'google drive', 'pasta do cliente', 'anexo', 'anexos', 'documento do cliente', 'documentos', 'upload', 'enviar arquivo'],
    resposta: 'Anexos novos vão para a pasta do cliente e do processo no Drive do escritório (se não houver Drive conectado, ficam guardados no servidor). Em Drive do escritório a sócia conecta a conta Google, escolhe a pasta raiz e associa arquivos que já existem; um número CNJ no nome do arquivo ou da pasta sugere o processo. No cartão do cliente há a aba Documentos. Limite de 20 MB por arquivo.',
    passos: ['Abra Drive do escritório e conecte sua conta Google.', 'Escolha a pasta raiz do escritório.', 'Associe os arquivos sugeridos aos clientes e processos.'],
    comando: 'ir:/drive',
  },
  {
    id: 'importacao',
    titulo: 'Importação da planilha e do Drive (suporte)',
    gatilhos: ['importar', 'importacao', 'planilha', 'previa', 'divergencia', 'xlsx', 'migrar dados'],
    resposta: 'A importação lê a planilha financeira e as pastas de clientes do Drive e gera uma prévia com divergências. Cada item recebe uma decisão e nada é sobrescrito sem confirmação; no fim sai um relatório. É repetível sem duplicar. Fica restrita ao acesso mestre (suporte).',
    comando: 'ir:/importacao',
    perfis: ['SOCIA'],
    mestre: true,
  },
  {
    id: 'ordem-e-modal',
    titulo: 'Ordenar listas e janelas de edição',
    gatilhos: ['ordenar', 'ordem', 'classificar lista', 'alfabetica', 'editar', 'janela', 'modal', 'salvar', 'cancelar', 'esc'],
    resposta: 'Criar e editar abre uma janela com Salvar e Cancelar; Esc, o X ou clicar fora fecham sem salvar. As listas (clientes, processos, prazos, contas) têm um seletor de ordem que o sistema lembra por tela neste navegador. Listas de nomes saem em ordem alfabética, sem diferenciar acento ou maiúscula.',
  },
  {
    id: 'calendario',
    titulo: 'Calendário e dias úteis',
    gatilhos: ['calendario', 'feriado', 'feriados', 'dia util', 'dias uteis', 'recesso', 'suspensao', 'contagem de prazo'],
    resposta: 'O prazo interno é calculado em dias úteis, descontando fins de semana, feriados e suspensões cadastrados no Calendário. Hoje o sistema cobre feriados nacionais de 2026 e 2027 e a suspensão de 20/12 a 20/01; feriados locais e recessos de tribunais devem ser acrescentados. Fora dos anos cobertos, o cálculo recusa em vez de errar em silêncio.',
    comando: 'ir:/calendario',
  },
  {
    id: 'dados-sigilo',
    titulo: 'Sigilo, LGPD e auditoria',
    gatilhos: ['lgpd', 'sigilo', 'auditoria', 'historico', 'quem alterou', 'privacidade', 'anonimizar', 'dados pessoais'],
    resposta: 'Ações importantes ficam registradas com quem fez e quando (auditoria). Dados de clientes são tratados conforme a LGPD, e o servidor decide o acesso: esconder um menu não libera nem bloqueia ninguém sozinho. Mensagens de alerta não levam nomes de clientes. Nunca compartilhe sua senha: cada pessoa usa a própria conta.',
  },
  {
    id: 'problemas',
    titulo: 'Algo deu errado ou não aparece',
    gatilhos: ['erro', 'nao aparece', 'nao consigo', 'sumiu', 'nao abre', 'acesso negado', 'sem permissao', 'travou', 'problema', 'suporte'],
    resposta: 'Se um menu ou botão não aparece, o seu perfil provavelmente não tem acesso a essa função: peça a uma sócia. Se uma lista parece vazia, confira o filtro de área e a ordem. Se aparecer uma mensagem de erro, leia-a: ela diz o que falta. Persistindo, avise o suporte informando a tela e o que você tentava fazer.',
  },
  {
    id: 'tarefas-lista-calendario',
    titulo: 'Tela de Tarefas: lista e calendário',
    gatilhos: ['tarefas', 'lista de tarefas', 'calendario da agenda', 'ver o mes', 'ver a semana', 'periodo', 'filtrar tarefas', 'tarefas filtradas'],
    resposta: 'Em Agenda abre a tela de Tarefas: escolha o período (de/até ou os atalhos), use Filtros (tipo, situação, etiqueta, só urgentes, busca) e veja quantas tarefas sobraram. "Calendário" mostra o mês ou a semana com a bolinha da cor de cada tipo; clicar no número do dia abre a semana, clicar na tarefa abre a ficha. A tela lembra se você prefere lista ou calendário.',
    comando: 'ir:/agenda',
  },
  {
    id: 'tarefa-ficha',
    titulo: 'Ficha da tarefa',
    gatilhos: ['ficha da tarefa', 'id da tarefa', 'publicacao de origem', 'tramitacao', 'historico da tarefa', 'documentos da tarefa'],
    resposta: 'A ficha mostra à esquerda a tarefa (tipo, providência, prazo fatal em vermelho, situação, etiquetas), as informações do processo, a publicação de origem e a tramitação; à direita, os prazos, o aviso de atualizar o cliente, as observações e os anexos. Embaixo ficam os atalhos Documentos e Histórico. Concluído e Reagendamento continuam no rodapé da tarefa.',
    comando: 'ir:/agenda',
  },
  {
    id: 'etiquetas',
    titulo: 'Etiquetas e marcadores',
    gatilhos: ['etiqueta', 'etiquetas', 'marcador', 'marcadores', 'estrategico', 'sensivel', 'cliente-chave', 'prioridade alta'],
    resposta: 'Etiquetas (Estratégico, Sensível, Cliente-chave, Prioridade alta e outras) marcam processos e tarefas e servem de filtro em Tarefas e em Processos. As sócias cadastram em Tarefas › Etiquetas e marcam os processos; a tarefa é marcada por quem vai resolvê-la ou por uma sócia. Desativar uma etiqueta não apaga: ela só sai dos combos.',
    comando: 'ir:/agenda',
  },
  {
    id: 'alteracao-em-massa',
    titulo: 'Alteração em massa',
    gatilhos: ['alteracao em massa', 'varias tarefas', 'trocar responsavel', 'redistribuir', 'reagendar varias', 'ferias'],
    resposta: 'Só sócias. Em Tarefas, ligue "Alteração em massa", marque as tarefas e clique em Alterar: escolha o novo responsável e/ou a nova data e escreva o motivo, que fica nas observações de cada tarefa. É tudo ou nada: se uma não puder mudar (por exemplo, data depois do prazo fatal), nenhuma muda e o aviso diz qual. Prazos mudam só a data de trabalho; audiências e atendimentos mantêm a hora.',
    comando: 'ir:/agenda',
    perfis: ['SOCIA'],
  },
  {
    id: 'painel-vencimentos',
    titulo: 'Painel de vencimentos no Início',
    gatilhos: ['tarefas atrasadas', 'vence hoje', 'vence em 1 dia', 'vencimentos', 'minhas ou equipe'],
    resposta: 'No Início, o quadro escuro lista as tarefas atrasadas (role para o lado) e os contadores mostram o que vence hoje, em 1 dia, em 2 dias e em 3 dias ou mais. As sócias alternam entre "Minhas" e "Equipe".',
    comando: 'ir:/',
  },
]

/** Dicas por tela: o que da para fazer onde a pessoa esta. */
export const DICAS_DA_TELA: Record<string, string[]> = {
  '/': ['Veja a agenda do dia, o que está vencido e o que merece atenção primeiro.'],
  '/painel': ['Acompanhe carga de trabalho, atrasos e o financeiro; filtre por área.'],
  '/agenda': [
    'Cores: vermelho vencido, amarelo hoje, verde amanhã. Clique no item para detalhes, observações e concluir.',
    'Alterne entre Lista e Calendário; use Filtros e o período para achar as tarefas.',
  ],
  '/prazos': ['Lance prazos ligados a um processo; outra pessoa precisa conferir.', 'Use o seletor de ordem para ver primeiro o que vence antes.'],
  '/conferencia': ['Confirme ou devolva (com motivo) o que foi lançado ou finalizado por outra pessoa.'],
  '/publicacoes': ['Classifique ou descarte (com motivo) o que está na fila.', 'Sem processo? Use "Cadastrar processo automaticamente".', 'Intimação de audiência? Classifique como AUD.'],
  '/atendimento': ['Registre o atendimento e use o quadro de sugestão de honorários.', 'Abaixo do mínimo da OAB exige motivo e justificativa.'],
  '/captura': ['Ajuste filtros, rode a captura agora ou ligue a diária.'],
  '/clientes': ['Complete a área de atuação dos cadastros incompletos.', 'No cartão do cliente há a aba Documentos.'],
  '/processos': ['Cadastre o processo com cliente e advogado responsável.', 'Resolva os processos com "área pendente".'],
  '/modelos': ['Modelos organizados por tipo e área do direito.'],
  '/calendario': ['Mantenha feriados locais e suspensões em dia: eles definem o cálculo dos prazos.'],
  '/relatorios': ['Relatório ao cliente só sai em PDF depois de revisado e aprovado.'],
  '/financeiro': ['Lance contratos, parcelas, custas e despesas; atualize a situação das parcelas pagas.'],
  '/honorarios': ['Atualize a URH e a política aqui; as versões antigas ficam no histórico.'],
  '/comentarios': ['Aprovar publica no site na hora; a primeira decisão vale.'],
  '/drive': ['Conecte sua conta Google e escolha a pasta raiz do escritório.'],
  '/usuarios': ['Cada pessoa tem perfil, OABs e filtros de captura próprios.'],
  '/visibilidade': ['Defina quem enxerga o quê, por titular da publicação.'],
  '/seguranca': ['Ative a verificação em duas etapas e confira seu e-mail de alertas.'],
  '/importacao': ['Fluxo: prévia, decisão por item, confirmação e relatório. Nada é sobrescrito sem decisão.'],
  '/sistema': ['Área do acesso mestre: saúde do sistema e rotinas de apoio.'],
  '/ajuda': ['Refaça o tour quando quiser e consulte os guias por tarefa.'],
}

/** Verbetes que o perfil logado pode usar (o assistente nao ensina o que a pessoa nao faz). */
export function verbetesPara(eu: { perfil: string; mestre?: boolean }): Verbete[] {
  return VERBETES.filter((v) => (!v.perfis || v.perfis.includes(eu.perfil)) && (!v.mestre || eu.mestre === true))
}

/** Perguntas de exemplo para quem abre o assistente sem saber o que perguntar. */
export const EXEMPLOS = ['Como lanço um prazo?', 'O que significam as cores da agenda?', 'Quem pode conferir um prazo?', 'Como classifico uma publicação?', 'Como funciona o tour?']
