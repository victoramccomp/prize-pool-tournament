# Premiação TCG — divisão da pool de torneios

Calculadora para dividir a pool de inscrições de **League Cup** e **League Challenge** de Pokémon Estampas Ilustradas, separada por categoria (Junior, Senior e Masters).

Feita só com HTML, CSS e JavaScript puros: sem frameworks, sem build e funciona offline.

## O que calcula

- Arrecadação por categoria, com valor de inscrição único ou diferente por categoria.
- Retenção da loja em **%**, **R$ por jogador** ou **R$ fixo no total**, além de custos fixos e bônus da loja.
- Rodadas suíças e top cut de cada categoria, e o aviso de **Age-Modified Swiss** quando uma categoria tem menos de 6 jogadores.
- Prêmio de cada colocação, com modelos de divisão prontos ou pesos personalizados, arredondamento (R$ 1, R$ 5, R$ 10 ou booster inteiro) e destino da sobra.
- Equivalência em boosters, texto pronto para copiar e versão para impressão.

## Regras oficiais usadas

Play! Pokémon Tournament Rules Handbook (revisão de 04/12/2024): seções 3.3.1, 3.7, 4.2, 4.3.1, 4.3.1.1 e 4.6.3.2.
Categorias da temporada 2027: Junior nascidos em 2015 ou depois, Senior de 2011 a 2014, Masters em 2010 ou antes.

O número automático de colocações premiadas e os modelos de divisão são **sugestões**, não regra oficial. Confira sempre a versão vigente do handbook em [pokemon.com](https://www.pokemon.com/us/play-pokemon/about/tournaments-rules-and-resources).

## Rodar localmente

```bash
python -m http.server 5680
```

Depois abra http://localhost:5680.

## Atualizar para uma nova temporada

No topo de `js/app.js`:

- `TEMPORADAS`: adicione o ano da nova temporada.
- `ESTRUTURA`: confira as tabelas de rodadas e top cut se o handbook mudar.

## Licenças

Código sob licença MIT (veja `LICENSE`). A fonte Montserrat em `fontes/` segue a SIL Open Font License (`fontes/OFL.txt`).
Pokémon e Pokémon Estampas Ilustradas são marcas de seus respectivos donos; este projeto não é oficial nem afiliado.
