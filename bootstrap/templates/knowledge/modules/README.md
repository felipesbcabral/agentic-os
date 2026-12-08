# Módulos

Um arquivo por módulo ou área do sistema: `<modulo>.md`. Descreve como o módulo funciona hoje, não
como deveria funcionar. Peça que existe mas não está ligada (stub, tipo sem uso) é marcada como
fantasma: não se implementa contra ela.

## Formato sugerido

```
# <Módulo>

Verificado em <AAAA-MM-DD>, commit <hash curto>, com citações `caminho:linha`. Sem data = não verificado.

## Responsabilidade
<o que o módulo faz, em 2 frases; se o nome no produto difere do nome no código, diga os dois>

## Limites
<o que o módulo NÃO faz e quem faz>

## Pontos de entrada
<arquivos e funções onde começar a ler>

## Se mudar isto
- Atinge: <o que muda junto, só a primeira ordem>
- Não atinge: <o vizinho óbvio que NÃO muda>
- Consumidores de fora: <CI, job, outro repo ou config com caminho fixo; pergunte ao dono>

## Regras que o governam
<IDs de knowledge/rules/>

## Armadilhas
<o que já deu errado aqui>
```

Módulo e regra discordam? A regra (e o teste que a prova) vence. Comentário e código discordam? O
código vence, e a ficha diz isso.
