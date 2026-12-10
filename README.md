# Fila LinkedIn

A Fila LinkedIn ajuda você a pedir conexão no LinkedIn com calma, um pouco por dia, sem ficar caçando gente na busca na hora.

Ela sugere até 5 pessoas por vez. Você lê o nome, abre o perfil se quiser, e envia o convite só em quem fizer sentido. Dá para mandar **sem nota** ou **com nota**. A nota abre preenchida com o texto que você salvou, e você pode editar antes de cada envio. Também dá para **enviar todos da mesa sem nota** de uma vez, com 15 segundos entre cada pedido. A ferramenta não guarda a sua senha.

Tudo fica só no seu computador, na conta do LinkedIn em que você já está logado.

## Para quem serve

Serve para quem quer manter um ritmo de networking e não quer decidir, todo dia, “quem eu busco agora?”.

De fábrica, as buscas olham para três tipos de pessoa, nesta ordem:

1. Recrutador de tecnologia no Brasil, com preferência por São Paulo e região.
2. Recrutador de tecnologia na América Latina ou remoto.
3. Liderança de tecnologia (CTO, Tech Lead, gerente ou head de engenharia).

Você pode trocar esses textos e usar a mesma ferramenta para outra área. Um card que mostra que a pessoa está contratando sobe na lista.

## O que você vê no painel

O painel abre do lado da janela do LinkedIn e tem três abas.

**Sugestões** é a mesa do dia. Aparecem até 5 pessoas. Quando você conecta alguém, essa pessoa sai da mesa e vai para Pedidos. As que sobraram continuam. O botão **Mais sugestões** traz gente nova até a mesa voltar a ter 5, enquanto ainda couber convite naquele dia.

Exemplo: a mesa começa com 5. Você conecta 3. Ficam 2. Você aperta **Mais sugestões** e entram até 3 novas, junto com as 2 que já estavam.

**Filtros** é onde você escreve o que está procurando: os cargos ou termos, se a busca é exata ou aproximada, o lugar e se quer só gente de 2º grau (alguém que conhece alguém que você conhece).

**Pedidos** é o histórico. Dá para ver quem ainda não respondeu, quem aceitou e quem ficou sem resposta.

No topo, o número grande é quantos convites você **já enviou hoje**, por exemplo `2/5`. O cartão “Na mesa” é outra conta: quantas sugestões ainda estão na sua frente, por exemplo `3/5`.

## O que você precisa antes

- Uma conta no LinkedIn, já com login feito no navegador.
- Google Chrome, Microsoft Edge ou Brave. São os navegadores em que isso foi pensado.
- Dois programas grátis no computador: **Git** (para baixar o projeto) e **Node.js** (para montar a extensão). Se você nunca ouviu esses nomes, tudo bem: o passo a passo abaixo diz onde baixar e o que digitar.

Firefox e Safari ainda não funcionam com esta versão.

## Como instalar

A instalação é feita uma vez. Depois disso, o uso do dia a dia é só abrir o LinkedIn e clicar no ícone.

### 1. Instalar o Git e o Node.js

1. Baixe o Git em [https://git-scm.com/downloads](https://git-scm.com/downloads) e instale com as opções padrão. O Git é o programa que copia este projeto da internet para o seu computador.
2. Baixe o Node.js LTS em [https://nodejs.org/](https://nodejs.org/) e instale com as opções padrão. Ele inclui o `npm`, que monta a extensão. Use a versão 18 ou mais nova. A versão marcada como LTS é a recomendada.

Feche e abra o terminal de novo se ele já estava aberto antes da instalação.

### 2. Abrir o terminal

O terminal é uma janela preta ou azul em que você escreve comandos e aperta Enter. Não é a barra de endereço do Chrome.

**No Windows**

1. Aperte a tecla Windows.
2. Digite `PowerShell`.
3. Abra **Windows PowerShell** ou **Terminal**.

Se preferir: abra a pasta Documentos no Explorador de Arquivos, clique com o botão direito e escolha **Abrir no Terminal**.

**No Mac**

1. Aperte `Command + Espaço`.
2. Digite `Terminal` e aperte Enter.

**No Linux**

1. Aperte `Ctrl + Alt + T`, ou abra o aplicativo Terminal no menu.

### 3. Conferir se a instalação deu certo

Cole estes três comandos, um por vez, e aperte Enter depois de cada um:

```bash
git --version
node --version
npm --version
```

Cada um deve mostrar um número de versão. Se aparecer “não é reconhecido” ou “command not found”, o programa não instalou ou o terminal foi aberto antes da instalação. Feche o terminal, abra de novo e tente outra vez.

### 4. Baixar o projeto e montar a extensão

Ainda no terminal, entre na pasta onde você quer guardar o projeto. No Windows, este exemplo usa Documentos:

```powershell
cd $HOME\Documents
```

No Mac ou Linux:

```bash
cd ~/Documents
```

Depois cole estes comandos, um por vez:

```bash
git clone https://github.com/yanni-nadur/fila-linkedin.git
cd fila-linkedin
npm install
npm run build
```

O que cada um faz:

- `git clone` copia o projeto para uma pasta chamada `fila-linkedin`.
- `cd fila-linkedin` entra nessa pasta.
- `npm install` baixa as peças necessárias para montar a extensão. Pode demorar um pouco.
- `npm run build` cria a pasta `dist`. Essa pasta `dist` é a extensão pronta. É ela que o navegador vai carregar.

Para ver o caminho completo da pasta no Windows:

```powershell
Resolve-Path .\dist
```

No Mac ou Linux, `pwd` mostra a pasta atual. A extensão está na subpasta `dist`.

### 5. Colocar a extensão no navegador

Escolha o navegador que você usa.

**Google Chrome**

1. Abra uma nova aba.
2. Na barra de endereço, digite `chrome://extensions` e aperte Enter.
3. Ligue **Modo do desenvolvedor** no canto superior direito. Isso só libera a instalação de uma extensão que ainda não está na loja.
4. Clique em **Carregar sem compactação**.
5. Escolha a pasta `dist` que acabou de ser criada. Não escolha a pasta `fila-linkedin` inteira.
6. **Fila LinkedIn** deve aparecer na lista, ligada.
7. Se quiser o ícone sempre visível: clique no quebra-cabeça ao lado da barra de endereço e fixe a Fila LinkedIn.

**Microsoft Edge**

1. Na barra de endereço, digite `edge://extensions` e aperte Enter.
2. Ligue **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação**.
4. Escolha a pasta `dist`.

**Brave**

1. Na barra de endereço, digite `brave://extensions` e aperte Enter.
2. Ligue **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta `dist`.

Em outros navegadores parecidos com o Chrome (Arc, Vivaldi, Opera), o caminho é o mesmo: página de extensões, modo do desenvolvedor, carregar a pasta `dist`. Se o painel lateral não abrir, use Chrome, Edge ou Brave.

## Como usar no dia a dia

1. Abra o LinkedIn e confira se você está logado.
2. Clique no ícone da Fila LinkedIn. O painel abre ao lado.
3. Na primeira vez, abra a aba **Filtros** e leia as três buscas. Se os termos servirem, deixe como está. Se quiser outra área, apague e escreva os seus. Um termo por linha. Em cada filtro, escolha busca exata ou aproximada. A alteração salva sozinha.
4. Volte para **Sugestões** e clique em **Buscar sugestões**.
5. O LinkedIn vai abrir as buscas sozinho. Espere. Quando terminar, a mesa mostra até 5 pessoas.
6. Para cada pessoa:
   - **Perfil** abre o LinkedIn dela em uma guia nova, para você ler com calma. Isso não envia convite.
   - **Envio sem nota** envia o pedido de conexão sem texto. **Envio com nota** abre a mensagem preenchida para você editar e, se ela tiver mais de 100 caracteres, enviar. No Free são 3 notas por mês; no LinkedIn Premium, ilimitadas. Depois disso a pessoa sai da mesa e aparece em Pedidos.
   - **Pular** tira a pessoa da mesa. Ela não volta.
7. Se quiser esvaziar a mesa sem escolher um a um, use **Enviar todos sem nota**. A fila percorre quem está na mesa agora, espera 15 segundos entre cada pedido e para se a cota do dia acabar, o LinkedIn travar ou você clicar em **Interromper envio**. Não busca gente nova sozinha e não manda nota.
8. Entre um envio manual e o próximo, espere 15 segundos. O painel mostra a contagem. Avisos do painel somem sozinhos depois de 15 segundos.
9. Se a mesa ficou com menos de 5 e você ainda pode enviar convite hoje, clique em **Mais sugestões**.

O número do topo (`2/5`, por exemplo) é o limite de convites do dia, não o tamanho da mesa. A mesa continua mostrando 5 opções para você escolher, até esse limite acabar.

## Quantos convites por dia

O ritmo começa baixo de propósito, para o LinkedIn não tratar a conta como automatizada. A contagem começa no primeiro dia em que você abre o painel.

| Quando | Convites por dia | Como eles se repartem | Máximo na semana |
| --- | --- | --- | --- |
| Primeira semana (dias 1 a 7) | 5 | 3 do filtro 1, 1 do filtro 2, 1 do filtro 3 | 40 |
| Segunda semana (dias 8 a 14) | 8 | 4, 2 e 2 | 50 |
| Da terceira semana em diante | 10 | 5, 2 e 3 | 50 |

A mesa mostra 5 pessoas por vez em qualquer fase. O que muda é quantos convites ainda cabem no dia.

Cada filtro tem uma lista de termos, um por linha. A ferramenta usa um termo por dia e, no dia seguinte, passa para o próximo da lista.

## A aba Pedidos

Aqui ficam as pessoas para quem você já pediu conexão.

- **Pendente** significa que o convite foi enviado e a pessoa ainda não aceitou.
- **Aceito** significa que a pessoa sumiu da lista de “enviados” do LinkedIn. Na prática, ela aceitou.
- **Sem resposta** significa que o convite ficou parado por 3 semanas.

O LinkedIn não avisa com um botão “recusou”. Por isso a ferramenta não usa a palavra recusado.

De vez em quando, com o LinkedIn aberto, clique em **Atualizar status**. A ferramenta lê a página de convites enviados e atualiza esses rótulos. Ela não cancela convite.

Se a página não carregar direito, o histórico não muda. Isso evita marcar alguém como aceito por engano. Espere a lista aparecer e tente de novo.

Você pode filtrar a lista em Todos, Pendentes, Aceitos ou Sem resposta. O botão **Perfil** também abre a pessoa numa guia nova.

## Quando a ferramenta pede para parar

Duas travas existem para proteger a conta.

Se o LinkedIn mostrar que você atingiu o limite de convites, a fila trava por 7 dias. Na volta, o teto desce um degrau: 10 convites por dia passam a 8, 8 passam a 5. O máximo da semana também desce 10, e não fica abaixo de 25.

Se você já enviou pelo menos 30 convites, o mais antigo tem pelo menos 14 dias, e menos de 1 em cada 4 pessoas aceitou, a fila pausa. Vale ajustar os filtros (os termos da busca) antes de aumentar o volume. Pendente não conta como aceite.

## Antes de aumentar o volume

Nos primeiros 7 dias o limite é 5 convites por dia. Antes de deixar subir para 8 e depois 10, vale olhar o seu próprio perfil: o título (a linha embaixo do nome) e o texto Sobre. Eles influenciam mais o aceite do que a busca. Alinhe esse texto com o tipo de pessoa que a fila está chamando. Isso é manual, fora da extensão.

## Como atualizar depois

Quando sair uma versão nova, abra o terminal, entre na pasta do projeto e rode:

```bash
cd $HOME\Documents\fila-linkedin
git pull
npm install
npm run build
```

No Mac ou Linux, troque a primeira linha por `cd ~/Documents/fila-linkedin` se foi lá que você baixou.

Depois abra a página de extensões do navegador e clique em **Atualizar** no cartão da Fila LinkedIn. Se o botão não aparecer, remova a extensão e carregue a pasta `dist` de novo, como na instalação.

## Privacidade

- A senha do LinkedIn não é pedida nem guardada pela extensão. Ela usa a sessão que você já abriu.
- Não existe um servidor nosso recebendo nomes, perfis ou convites.
- Cada convite sai do seu clique em **Envio sem nota**, **Envio com nota** ou **Enviar todos sem nota**.
- No envio automático, o convite sai sem nota. A extensão não inventa mensagem por você.

Use com bom senso e dentro das regras do LinkedIn. Este é um projeto pessoal.

## Se você mexe com código

`npm test` roda os testes. `npm run dev` sobe o modo de desenvolvimento. A leitura da página do LinkedIn está em `src/content/search-parser.ts`, `src/content/invitations-parser.ts` e `src/content/connect-action.ts`.
