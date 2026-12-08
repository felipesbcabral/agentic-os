# Teste verde que não prova nada

Casos reais: teste de corrida que decide "o outro escritor gravou no meio?" com uma espera de
800 ms passou sem a trava, porque o outro lado só demorou (JIT na primeira execução do
contêiner); teste de filtro por id com a semente usando o mesmo valor (1) nas duas entidades,
e o filtro com o id trocado passou por coincidência (a falha chegou à produção); entrada
montada à mão (código e id mudando separados) enquanto o mapper real deriva os dois do mesmo
campo, e com a entrada real a troca nunca acontecia; regra invertida (bloqueio virou
permissão) declarada verde com o filtro da classe nova (78 de 78), e a suíte completa mostrou
1 de 2091 vermelho em outra classe, sem marcador, que afirmava a regra antiga; dependência
nova num serviço compilando e passando nos testes de integração, enquanto três classes que
montam o serviço na mão (mock solto, `new` direto) quebraram em rodadas seguintes; asserção
"não é nulo" que qualquer célula satisfaz.

**Why:** o teste prova o caminho que o autor imaginou, não o que chega em produção. Filtro por
nome, folga de tempo e semente simétrica só enxergam o que o autor já sabia.

**How to apply:** (1) teste de corrida espera o outro lado terminar OU aparecer na fila (view
de locks), nunca uma folga fixa, e todo RED de corrida precisa falhar em todos os casos; (2)
teste de filtro ou junção por id semeia ids DIFERENTES entre as entidades; (3) regra que
consome saída de leitor, mapper ou tradutor tem pelo menos um caso saindo do formato bruto, e
os helpers mantêm a invariante do produtor; (4) mudou o sentido de uma regra: grep pela
mensagem de erro e pelo nome do método antigos nos testes ANTES do RED, e verde só com a suíte
completa rodada sozinha; (5) dependência nova num serviço: grep em testes por `Create<Servico>`,
`new Servico(` e o `GetService` da dependência, e ajuste todos os setups de uma vez, sem `??`
no código de produção para calar o mock; (6) cada asserção nomeia o valor esperado, depois de
despejar a estrutura real.
