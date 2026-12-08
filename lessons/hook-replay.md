# Regra que o modelo esquece vira hook, e hook que bloqueia passa por replay

Casos reais: a regra "sem heredoc para Python e Node" estava escrita no brief e foi violada pela
própria sessão duas vezes; a regra "meça script de navegador antes de passar de 30 s" foi violada
quatro vezes; uma skill pedia "menor arquitetura" em prosa, mas o padrão, o checker e o template
contradiziam, e o resultado foi um documento de 15 mil palavras, resolvido trocando o padrão e
criando um checker que cobra tamanho; um hook que bloqueia a abertura de PR com URL de um host
que o app não aceita passou no replay (10 de 10 chamadas com esse host falharam no histórico, 1
de 1 com o host aceito passou) e entrou; já os hooks propostos para bloquear heredoc e
`grep` composto, ao serem repetidos contra o histórico de transcripts, bloqueariam cerca de 10
mil chamadas, das quais 96% tinham dado certo, e foram rejeitados.

**Why:** o agente segue o que é cobrado mecanicamente; prosa vira contexto e perde para default,
template e checker. Mas um bloqueio mal calibrado custa mais que o erro que evita: o
denominador (quantas chamadas boas ele pararia) é parte da prova.

**How to apply:** (1) regra em prosa violada duas vezes vira candidata a mecanismo: default,
checker ou hook; (2) hook que apenas avisa ou injeta contexto entra com teste; hook que BLOQUEIA
só entra depois de replay contra o histórico de transcripts, reportando bloqueadas-ruins,
bloqueadas-boas e o denominador total; (3) cada proposta passa por um cético que tenta matá-la,
e as rejeitadas vão para um registro, para a ideia não voltar sem fato novo; (4) hook com
entrada inválida sai com 0 sem saída, para nunca travar a sessão.
