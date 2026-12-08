# Regras de filiação — módulo Horas Extras

Rascunho para aprovação (08/12/2026). Vale só para o módulo **Horas Extras**. A fonte é a planilha **base-resumo** (abas Pessoas alocadas, Pessoas não alocadas, Indiretos e Colaboradores).

## O que a planilha mostra (base-resumo de 08/12/2026)

- **Colaboradores** é o cadastro inteiro: 1.095 chapas, 758 diretos e 337 indiretos.
- Cada chapa está em **uma só** situação, nunca em duas:
  - **Pessoas alocadas** (752): só diretos, cada um numa equipe (prefixo), com base, tipo de equipe, setor, vaga, supervisor e coordenador.
  - **Pessoas não alocadas** (6): diretos fora de operação (afastamento ou desligamento), com a justificativa.
  - **Indiretos** (318): só indiretos, com setor, subsetor, base, função no setor e responsável.
  - **Sem nenhuma aba** (19): todos indiretos que não foram colocados na aba Indiretos.
- 233 equipes; em 5 delas há mais de um supervisor, coordenador ou tipo entre os membros.

## Regras definidas

1. **Grupo da chapa** (um só, nesta ordem de prioridade):
   1. **Alocado**: está em Pessoas alocadas.
   2. **Indireto**: está em Indiretos.
   3. **Não alocado**: está em Pessoas não alocadas (com o motivo: afastado ou desligamento, justificativa e data).
   4. **Sem vínculo**: está só em Colaboradores. Nesse grupo é possível **vincular** a pessoa (a uma equipe, se direto, ou a um setor e responsável, se indireto) sem sair da tela.
2. **Alocados (operação)**: filiação = base, prefixo da equipe, tipo de equipe, setor, vaga (padrão ou extra), supervisor e coordenador, exatamente como vêm na linha de cada pessoa. Quando a equipe tem mais de um supervisor, coordenador ou tipo, **vale o de cada pessoa**; a equipe é só um agrupamento pelo prefixo.
3. **Indiretos (administrativo)**: são tratados à parte da operação. Usa-se **apenas o campo Responsável**; não têm supervisor nem coordenador, e o chefe imediato não entra na filiação. Setor, subsetor, base e função no setor continuam gravados.
4. **Tudo da base-resumo é gravado**: todas as colunas das quatro abas, e não só as que a análise usa hoje (por exemplo função da vaga, vaga, seção, tipo de centro de custo, rateio, grupo de centro de custo, situação, admissão, observação, justificativa, quem alocou e quando).
5. **Edição à mão** continua protegida: a próxima carga do base-resumo não sobrescreve o que foi vinculado ou editado na tela, e cada edição fica registrada.
6. **Exportação**: a planilha exportada leva as informações de filiação e **acrescenta a escala conforme o período filtrado no site**, e o **período** vem escrito na própria planilha.

## Ainda por definir

- Como a escala entra na exportação (uma coluna por dia, um resumo do período, ou os dois).
- Em que tela fica o vínculo dos "Sem vínculo" (hoje existe a aba Cadastro, a lista da Carga da base e o cadastro do Controle de jornada).
