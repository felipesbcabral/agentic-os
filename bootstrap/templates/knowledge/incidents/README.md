# Incidentes

Um arquivo por incidente: `AAAA-MM-DD-<titulo-curto>.md`. O incidente só fecha quando gera uma
regra com teste ou uma mudança no gate.

## Formato

```
# AAAA-MM-DD. <Título do incidente>

- Severidade: critica | alta | normal
- Detectado por: <quem ou o quê>
- Duração: <do início à correção>

## Impacto
<quem foi afetado, quantos, com que dado>

## Linha do tempo
<fatos com horário, do primeiro sinal à correção>

## Causa raiz
<a causa provada, com arquivo:linha ou evidência. Sintoma não é causa raiz>

## Correção
<o que foi feito e a prova de que funcionou>

## O que impediria de novo
<regra criada (ID), teste, mudança de gate ou de processo>
```

Sem dado pessoal de cliente e sem credencial nestes arquivos.
