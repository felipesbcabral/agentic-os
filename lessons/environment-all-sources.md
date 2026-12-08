# Ambiente: olhe todas as fontes, e teste a credencial de verdade

Casos reais: a listagem de execuções do pipeline de deploy devolveu só as concluídas; "o deploy
não disparou" foi concluído e uma execução manual do mesmo commit foi enfileirada, deixando
dois deploys de produção na fila (cancelado antes de rodar); num rollback, só as execuções da
branch de homologação foram conferidas, e o pipeline também publica a branch de desenvolvimento
num ambiente de teste sem aprovação, levando migrations e jobs agendados para lá; um desenho de
fluxo de escrita se apoiou na documentação da API ("aceita `user_id` de agente ou usuário"), e
a chave real do projeto recebeu 403, sinal que um 403 em outro endpoint administrativo já tinha
dado; um bug foi investigado e corrigido por completo sem saber que um colega tinha branch e PR
ativo mergeável havia 3 dias, descoberto por acidente.

**Why:** cada fonte (lista da CLI, tela do portal, documentação, histórico de branches) cobre
um recorte. Todo deploy muda banco e jobs de todo ambiente que o recebe, e a documentação
descreve o que a API faz para quem tem o privilégio, não o que a sua chave pode.

**How to apply:** (1) antes de enfileirar deploy manual, procure a execução pelos ids vizinhos
(`runs show --id <último+1..5>`) ou peça a tela de execuções, e espere o CI em lote; (2) antes
de afirmar "não chegou ao ambiente X", liste as execuções SEM filtro de branch e abra a timeline
de cada uma cujo commit contém a mudança para ver qual estágio de deploy rodou; revert de PR com
migration ou job agendado lista o que sobra em cada ambiente; (3) antes de desenhar fluxo de
escrita sobre API externa, rode a chamada mínima com a chave real em objeto de teste (com ok
para a escrita) ou marque a premissa como não verificada; (4) antes de corrigir bug de
chamado, liste PRs ativos e branches do assunto (leva cerca de 10 segundos).
