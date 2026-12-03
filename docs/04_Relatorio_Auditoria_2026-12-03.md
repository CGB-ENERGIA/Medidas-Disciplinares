# Auditoria e correções de 03/12/2026

Testes feitos em ambiente isolado, com uma cópia do banco. Nenhum dado real foi alterado e o site não foi publicado. Depois, com autorização, o npm run db:schema criou as tabelas novas em produção.

Resultado: 70 itens, 46 aprovados, 10 reprovados e 14 pendentes.

## 1. Problemas encontrados
- **Segurança e acesso · Cookie de sessão malformado**: Dava erro 500.
- **Segurança e acesso · Tabelas de auditoria, acessos, permissões e perfis no banco de produção**: As tabelas não existiam em produção; o schema.sql falhava por recusar cargas bancodin.
- **Segurança e acesso · Administrador com "Ver" retirado abre a Central completa**: A carga completa ignorava a restrição.
- **Segurança e acesso · Administrador desfaz a própria restrição**: Sem administrador principal definido, qualquer administrador remove restrições.
- **Segurança e acesso · Arquivo .env fora de pasta compartilhada**: Quem tem acesso à pasta lê a senha do banco.
- **Segurança e acesso · Pedido com usuário já existente**: Permite descobrir logins.
- **Usuários · Excluir usuário que fez carga, criou link ou deu permissões**: Dava erro 500.
- **Usuários · Alterar ou excluir com identificador inválido**: Dava erro 500.
- **Gestão Administrativa · Formulário sem desvio, sem relato, com medida ou desvio inexistente**: O servidor aceitava.
- **Gestão Administrativa · Data futura ou inexistente (31/02)**: Data futura era aceita; 31/02 dava erro 500.
- **Gestão Administrativa · Registro com desvio desconhecido**: Um registro ruim derrubava o Início e o Painel de todos.
- **Gestão Administrativa · Supervisor altera medida e texto ao aplicar**: Era possível adulterar a medida já autorizada.
- **Gestão Administrativa · Coordenador troca o colaborador ao autorizar**: Era possível trocar o colaborador.
- **Gestão Administrativa · Apagar o histórico ao gravar**: A tela podia enviar histórico vazio e apagar o anterior.
- **Gestão Administrativa · Edição do DP fica registrada**: A edição não ficava no histórico do banco.
- **Gestão Administrativa · Cancelar ou recusar sem motivo**: O servidor aceitava.
- **Gestão Administrativa · Outro supervisor cancela ou aplica solicitação alheia**: A regra vale por perfil, não por pessoa.
- **Gestão Administrativa · Medidas de colaboradores desligados**: A documentação diz que o histórico fica; o código mostra só colaboradores atuais.
- **Gestão Administrativa · Texto da tela de login sobre a visão do supervisor**: Documentação desatualizada.
- **Gestão Administrativa · Qualidade do histórico importado**: Dados de origem incompletos.
- **Contratações · Solicitante baixa currículo de outra vaga**: Baixava qualquer arquivo pelo identificador.
- **Contratações · Lote com uma operação recusada**: As primeiras operações ficavam gravadas.
- **Contratações · Gestor cria candidato já concluído ou no banco**: Contorna a ação restrita de 27/11.
- **Contratações · Gestor de Recrutamento remove vaga**: A restrição só cita candidatos.
- **Contratações · Candidatos repetidos**: Cadastros duplicados.
- **Contratações · Vínculo da vaga com a pessoa**: Homônimos podem ver vagas um do outro.
- **Horas Extras · Lote com data inexistente**: Dava erro 500.
- **Horas Extras · Período com data inválida**: Dava erro 500.
- **Horas Extras · Batidas atualizadas**: Base desatualizada e incompleta.
- **Horas Extras · Premissas de processo e base**: O alerta de banco sai sem processo e base.
- **Horas Extras · Sigla PDT e PDS**: A tabela de Horas Extras contradiz o restante do site.
- **Financeiro · Base enviada em 30/11**: Planilha de 29/11 tem 69.545 linhas; falta confirmar se a diferença são repetidas.
- **Financeiro · Total de hospedagem nos primeiros segundos**: O total aparece antes de os lançamentos manuais entrarem.
- **Financeiro · Diárias fora do padrão**: Erro de digitação. Os totais estão certos; distorce a maior diária.
- **Financeiro · Alteração e exclusão ficam registradas**: Não havia registro.
- **Patrimônio · Valores e placas**: Dados de origem incompletos.
- **Atendimento · Resposta do colaborador enquanto o atendimento salva**: A mensagem era perdida.
- **Atendimento · Excluir protocolo**: Excluía sem registro.
- **Tecnologia (TI) · Outra área baixa nota do TI**: Patrimônio, Atendimento e Financeiro baixavam pelo identificador.
- **Tecnologia (TI) · Confirmar recebimento com "Ver" retirado**: Ignorava a restrição.
- **Infraestrutura · Financeiro, Início em 1366 px**: Detalhe visual.
- **Infraestrutura · Comandos central:site e central:banco**: Rodar os comandos sobrescreve a tela atual e os dados com a versão velha.
- **Infraestrutura · Separação de dados entre áreas na carga**: A preparação da carga deixa nomes residuais.

## 2. Correções realizadas
Corrigidas no código e retestadas no ambiente de testes. Falta publicar.
- **Segurança e acesso · Cookie de sessão malformado**: Devolve 401.
- **Segurança e acesso · Tabelas de auditoria, acessos, permissões e perfis no banco de produção**: Criadas em 03/12, sem mudança nas 32 tabelas anteriores.
- **Segurança e acesso · Administrador com "Ver" retirado abre a Central completa**: Devolve 403.
- **Usuários · Excluir usuário que fez carga, criou link ou deu permissões**: Saiu da lista com o histórico mantido.
- **Usuários · Alterar ou excluir com identificador inválido**: Devolve 404.
- **Gestão Administrativa · Formulário sem desvio, sem relato, com medida ou desvio inexistente**: Devolve 400.
- **Gestão Administrativa · Data futura ou inexistente (31/02)**: Devolve 400.
- **Gestão Administrativa · Registro com desvio desconhecido**: Mostra "Desvio a definir".
- **Gestão Administrativa · Supervisor altera medida e texto ao aplicar**: Medida e texto permaneceram os gravados.
- **Gestão Administrativa · Coordenador troca o colaborador ao autorizar**: O colaborador permaneceu.
- **Gestão Administrativa · Apagar o histórico ao gravar**: Histórico preservado.
- **Gestão Administrativa · Edição do DP fica registrada**: Registra de/para.
- **Gestão Administrativa · Cancelar ou recusar sem motivo**: Devolve 400.
- **Contratações · Solicitante baixa currículo de outra vaga**: Devolve 404.
- **Contratações · Lote com uma operação recusada**: Nada foi gravado.
- **Horas Extras · Lote com data inexistente**: Devolve 400.
- **Horas Extras · Período com data inválida**: Devolve 400.
- **Financeiro · Alteração e exclusão ficam registradas**: Fica na auditoria.
- **Atendimento · Resposta do colaborador enquanto o atendimento salva**: Mensagem preservada e protocolo reaberto.
- **Atendimento · Excluir protocolo**: Fica na auditoria.
- **Tecnologia (TI) · Outra área baixa nota do TI**: Devolve 403.
- **Tecnologia (TI) · Confirmar recebimento com "Ver" retirado**: Devolve 403.

## 3. Testes aprovados
- Segurança e acesso · Acesso sem login às rotas: Todas devolveram 401.
- Segurança e acesso · Matriz de 18 perfis contra as rotas do sistema: Nenhum vazamento entre módulos.
- Segurança e acesso · Bloqueio por senha errada: Bloqueou na 6ª tentativa.
- Segurança e acesso · Cookie de sessão malformado: Devolve 401.
- Segurança e acesso · Alterar ou apagar auditoria, acessos e históricos: Recusou nas 5 tabelas.
- Segurança e acesso · Tabelas de auditoria, acessos, permissões e perfis no banco de produção: Criadas em 03/12, sem mudança nas 32 tabelas anteriores.
- Segurança e acesso · Administrador com "Ver" retirado abre a Central completa: Devolve 403.
- Usuários · Excluir usuário que fez carga, criou link ou deu permissões: Saiu da lista com o histórico mantido.
- Usuários · Alterar ou excluir com identificador inválido: Devolve 404.
- Usuários · Retirar uma permissão e tentar usar: Devolve 403.
- Gestão Administrativa · Fluxo completo pela tela: solicitar, autorizar, elaborar, aplicar, devolver, reaplicar e arquivar: Todas as etapas gravaram, com histórico completo.
- Gestão Administrativa · Formulário sem desvio, sem relato, com medida ou desvio inexistente: Devolve 400.
- Gestão Administrativa · Data futura ou inexistente (31/02): Devolve 400.
- Gestão Administrativa · Registro com desvio desconhecido: Mostra "Desvio a definir".
- Gestão Administrativa · Supervisor altera medida e texto ao aplicar: Medida e texto permaneceram os gravados.
- Gestão Administrativa · Coordenador troca o colaborador ao autorizar: O colaborador permaneceu.
- Gestão Administrativa · Apagar o histórico ao gravar: Histórico preservado.
- Gestão Administrativa · Edição do DP fica registrada: Registra de/para.
- Gestão Administrativa · Cancelar ou recusar sem motivo: Devolve 400.
- Gestão Administrativa · Cancelar medida concluída: Devolve 409.
- Gestão Administrativa · Supervisor autoriza ou conclui a própria solicitação: Devolve 403.
- Gestão Administrativa · Medidas, suspensões, advertências, pessoas, dias, reincidentes e bases: 1.130 medidas, 150 suspensões, 980 advertências, 555 pessoas, 467 dias e 183 reincidentes: iguais.
- Gestão Administrativa · Total de documentos assinados pendentes: 312, igual.
- Gestão Administrativa · Desvios, municípios, frota, gestores, modelos, colaboradores e histórico contra os CSV: 47, 217, 317, 15, 21, 1.136 ativos e 2.314: iguais.
- Contratações · Candidatos por situação: 102 em andamento, 45 no banco, 367 cancelados, 297 concluídos e 6 suspensos: iguais.
- Contratações · Gestor exclui, encerra ou edita dados (ação restrita): Devolve 403.
- Contratações · Solicitante altera candidato de outra pessoa: Devolve 403.
- Contratações · Solicitante baixa currículo de outra vaga: Devolve 404.
- Contratações · Lote com uma operação recusada: Nada foi gravado.
- Horas Extras · Lote com data inexistente: Devolve 400.
- Horas Extras · Período com data inválida: Devolve 400.
- Horas Extras · Fórmulas do banco dinâmico: Fórmulas conferem.
- Financeiro · Linhas e valor contra a planilha: 11.256 linhas = 11.124 + 131 repetidas + 1 vazia; valor igual até os centavos.
- Financeiro · Base, mês, gerência e centro de custo: Iguais nos 4 filtros, combinado e limpo.
- Financeiro · Linhas e valor contra a planilha de 19/11: 67.374 = 67.019 + 355 repetidas; R$ 1.795.403,26.
- Financeiro · Imóveis, ativos e valor mensal: 127 imóveis, 116 ativos e R$ 242.204,44: iguais.
- Financeiro · Alteração e exclusão ficam registradas: Fica na auditoria.
- Patrimônio · Resultado mensal contra a planilha: 3.160 conformes, 556 não conformes e 194 não encontrados: iguais.
- Patrimônio · Base e mês: 3.911 + 4 sem base = 3.915.
- Atendimento · Resposta do colaborador enquanto o atendimento salva: Mensagem preservada e protocolo reaberto.
- Atendimento · Excluir protocolo: Fica na auditoria.
- Atendimento · Base, coordenador, assunto, área e supervisor: 74; um registro sem coordenador, área e supervisor.
- Atendimento · Atendimentos contra a planilha de 18/11: 74 na tela e 74 na planilha; a carga inicial tem 68.
- Tecnologia (TI) · Outra área baixa nota do TI: Devolve 403.
- Tecnologia (TI) · Confirmar recebimento com "Ver" retirado: Devolve 403.
- Infraestrutura · Varredura de todas as páginas em computador e celular: Sem erro de script, sem valor inválido e sem página quebrada.

## 4. Pendências não resolvidas
- Reprovado · **Segurança e acesso · Arquivo .env fora de pasta compartilhada**: O arquivo está em pasta sincronizada do OneDrive. Como resolver: Mover o .env e trocar a senha do banco. (Decisão administrativa)
- Reprovado · **Gestão Administrativa · Qualidade do histórico importado**: 14 suspensões sem dias, 639 registros sem item e 4 linhas repetidas. Como resolver: Corrigir na planilha de origem.
- Reprovado · **Contratações · Candidatos repetidos**: 27 nomes repetidos e 2 arquivos sem vínculo. Como resolver: Conferir com o Recrutamento.
- Reprovado · **Horas Extras · Batidas atualizadas**: Param em 19/11; 1.103 dias com número ímpar de batidas; 55 chapas sem cadastro. Como resolver: Carregar a base nova e completar o cadastro.
- Reprovado · **Financeiro · Total de hospedagem nos primeiros segundos**: Até cerca de 4 segundos aparece R$ 2.698.500,28; depois R$ 2.843.925,21. Como resolver: Mostrar "Carregando" até terminar.
- Reprovado · **Financeiro · Diárias fora do padrão**: Duas diárias com vírgula errada (R$ 11.250 e R$ 1.500 onde o total é R$ 112,50 e R$ 150). Como resolver: Corrigir os dois lançamentos (NF 3097 e NF 2992).
- Reprovado · **Patrimônio · Valores e placas**: 88 de 976 valores em R$ 0,01; 1 placa repetida; 3 linhas sem situação. Como resolver: Completar no cadastro.
- Reprovado · **Infraestrutura · Financeiro, Início em 1366 px**: Passa 6 px. Como resolver: Ajustar a largura.
- Reprovado · **Infraestrutura · Comandos central:site e central:banco**: A cópia de origem está mais antiga que o site publicado. Como resolver: Não rodar até igualar a origem. (Exige autorização)
- Reprovado · **Infraestrutura · Separação de dados entre áreas na carga**: Restam campos de nomes de outras áreas. Como resolver: Ajustar publicar.mjs e republicar a carga. (Exige autorização)
- Pendente · **Segurança e acesso · Administrador desfaz a própria restrição**: Consegue desfazer enquanto não há administrador principal. Como resolver: Definir o administrador principal. (Decisão administrativa)
- Pendente · **Segurança e acesso · Pedido com usuário já existente**: A resposta revela que o login existe. Como resolver: Trocar por mensagem neutra, se desejado. (Decisão administrativa)
- Pendente · **Gestão Administrativa · Outro supervisor cancela ou aplica solicitação alheia**: É permitido. Como resolver: Definir se só quem solicitou pode. (Decisão administrativa)
- Pendente · **Gestão Administrativa · Medidas de colaboradores desligados**: 21 medidas (14 nos últimos 12 meses) não entram nos indicadores; solicitações em andamento de desligado somem da fila. Como resolver: Definir se os desligados contam. (Decisão administrativa)
- Pendente · **Gestão Administrativa · Texto da tela de login sobre a visão do supervisor**: A documentação e o login dizem que vê só a equipe. Como resolver: Atualizar ou restringir a visão. (Decisão administrativa)
- Pendente · **Contratações · Gestor cria candidato já concluído ou no banco**: É permitido pela API. Como resolver: Definir se deve bloquear. (Decisão administrativa)
- Pendente · **Contratações · Gestor de Recrutamento remove vaga**: É permitido. Como resolver: Definir a regra. (Decisão administrativa)
- Pendente · **Contratações · Vínculo da vaga com a pessoa**: Compara parte do nome. Como resolver: Vincular pelo usuário. (Decisão administrativa)
- Pendente · **Horas Extras · Comparação com a planilha BANCO DE HORAS127**: Não comparado linha a linha. Como resolver: Conferir com a planilha atual.
- Pendente · **Horas Extras · Premissas de processo e base**: Tabela vazia. Como resolver: Carregar as premissas.
- Pendente · **Horas Extras · Sigla PDT e PDS**: A padronização usa o inverso. Como resolver: Confirmar qual vale nas planilhas de Horas Extras. (Decisão administrativa)
- Pendente · **Financeiro · Base enviada em 30/11**: 69.190 linhas no banco. Como resolver: Conferir a próxima carga.
- Pendente · **Infraestrutura · Envio de planilhas novas pelas telas de atualização**: Não executado até o fim em todas as bases. Como resolver: Testar com planilha de exemplo de cada base.
- Pendente · **Infraestrutura · Word, PDF e PowerPoint**: Conteúdo não conferido. Como resolver: Conferir um arquivo de cada tipo.

## 5. Indicadores validados
- Gestão Administrativa · Indicadores do Painel, Medidas, suspensões, advertências, pessoas, dias, reincidentes e bases: 1.130 medidas, 150 suspensões, 980 advertências, 555 pessoas, 467 dias e 183 reincidentes: iguais.
- Gestão Administrativa · Documentos pendentes, Total de documentos assinados pendentes: 312, igual.
- Gestão Administrativa · Bases, Desvios, municípios, frota, gestores, modelos, colaboradores e histórico contra os CSV: 47, 217, 317, 15, 21, 1.136 ativos e 2.314: iguais.
- Contratações · Indicadores do Painel, Candidatos por situação: 102 em andamento, 45 no banco, 367 cancelados, 297 concluídos e 6 suspensos: iguais.
- Horas Extras · Banco de horas, Fórmulas do banco dinâmico: Fórmulas conferem.
- Financeiro · Hospedagem, Linhas e valor contra a planilha: 11.256 linhas = 11.124 + 131 repetidas + 1 vazia; valor igual até os centavos.
- Financeiro · Filtros, Base, mês, gerência e centro de custo: Iguais nos 4 filtros, combinado e limpo.
- Financeiro · Alimentação, Linhas e valor contra a planilha de 19/11: 67.374 = 67.019 + 355 repetidas; R$ 1.795.403,26.
- Financeiro · Locação, Imóveis, ativos e valor mensal: 127 imóveis, 116 ativos e R$ 242.204,44: iguais.
- Patrimônio · Inventário, Resultado mensal contra a planilha: 3.160 conformes, 556 não conformes e 194 não encontrados: iguais.
- Patrimônio · Filtros, Base e mês: 3.911 + 4 sem base = 3.915.
- Atendimento · Filtros, Base, coordenador, assunto, área e supervisor: 74; um registro sem coordenador, área e supervisor.

## 6. Funcionalidades que ainda precisam de atenção
- Publicação das correções do site e definição do administrador principal.
- Importações de planilhas e conteúdo de Word, PDF e PowerPoint: não testados até o fim.
- Banco de horas contra a planilha BANCO DE HORAS127: não comparado linha a linha.
- Abertura do Financeiro: total parcial nos primeiros segundos.
- Comandos central:site e central:banco: não rodar, a origem está mais antiga que o site.
