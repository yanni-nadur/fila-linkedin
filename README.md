# Fila LinkedIn

Extensão de navegador que monta uma **mesa diária de sugestões de conexão** e deixa **um clique seu** em cada convite. Não envia sozinha, não escreve nota, não guarda senha e não tem servidor. Tudo fica em `chrome.storage.local`, na sessão do LinkedIn que você já abriu.

A extensão usa três **posições** editáveis, em ordem de prioridade. O padrão continua sendo **Tech Recruiter / Talent Acquisition** (sem exigir stack na headline), com peso extra para **São Paulo**, mais recrutadores LATAM/remote e **liderança tech** (CTO, Tech Lead, Engineering Manager, Head/VP de engenharia). Dá para trocar os termos, o lugar e o grau e usar a mesma lógica em outras áreas. Sinais de hiring no card (ex.: “Actively hiring”) sobem na pontuação. A extensão só lê o card da busca; não abre o perfil sozinha nem varre posts.

## O que o painel tem

- **Sugestões** — mesa de até 5 pessoas. Quem recebe convite some daqui e vai para Pedidos. Enquanto a cota do dia não acabar, **Mais sugestões** completa a mesa de novo.
- **Posições** — as três buscas (prioridade 1 → 3), com termos, lugar e opção de só 2º grau.
- **Pedidos** — histórico dos convites, com status pendente / aceito / sem resposta.

## Requisitos

- Node.js 18 ou mais novo (para build)
- Conta no LinkedIn já logada no navegador
- Navegador com suporte a extensões Manifest V3 e Side Panel:
  - Google Chrome 116+
  - Microsoft Edge 116+
  - Brave (versão atual baseada em Chromium)
  - Outros Chromium compatíveis (Arc, Vivaldi, Opera) em geral funcionam do mesmo jeito

Firefox e Safari não estão no escopo desta versão.

## Instalar a partir do código

### 1. Abrir um terminal

Você vai digitar os comandos abaixo num terminal (não na barra de endereço do navegador).

**Windows**

1. Pressione `Win` e digite `PowerShell` ou `Terminal`.
2. Abra **Windows PowerShell** ou **Terminal**.
3. (Opcional) Vá até a pasta onde quer clonar o projeto, por exemplo:
   ```powershell
   cd $HOME\Documents
   ```

Também dá para abrir pelo Explorador de Arquivos: na pasta desejada, clique com o botão direito → **Abrir no Terminal** (ou *Open in Terminal*).

**macOS**

1. Abra o **Spotlight** com `Cmd + Espaço`.
2. Digite `Terminal` e pressione Enter.
3. (Opcional) Vá até a pasta onde quer clonar, por exemplo:
   ```bash
   cd ~/Documents
   ```

No Finder: pasta desejada → clique com o botão direito → **Serviços** → **Nova Terminal na Pasta** (se estiver habilitado), ou arraste a pasta para o ícone do Terminal.

**Linux**

1. Na maioria dos desktops: `Ctrl + Alt + T`.
2. Ou abra o app **Terminal** pelo menu de aplicativos.
3. (Opcional) Entre na pasta onde quer clonar:
   ```bash
   cd ~/Documents
   ```

Confirme que `git` e `node` existem antes de seguir:

```bash
git --version
node --version
npm --version
```

Se algum comando não for encontrado, instale o [Git](https://git-scm.com/downloads) e o [Node.js 18+](https://nodejs.org/) (a instalação LTS do Node já inclui o `npm`).

### 2. Clonar e buildar

No terminal aberto:

```bash
git clone https://github.com/yanni-nadur/fila-linkedin.git
cd fila-linkedin
npm install
npm run build
```

Isso gera a pasta `dist/`. É ela que o navegador carrega — não carregue a raiz do repositório.

Para achar o caminho completo da `dist` no Windows (útil na hora de carregar a extensão):

```powershell
cd fila-linkedin
Resolve-Path .\dist
```

No macOS/Linux:

```bash
cd fila-linkedin
pwd
# a pasta dist fica em: $(pwd)/dist
```

Opcional: `npm test` cobre cota, pontuação do card, parser e a trava de volume.

### 3. Carregar no Google Chrome

1. Abra uma nova aba e digite `chrome://extensions` na barra de endereço (Enter).
2. Ative **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** (ou *Load unpacked*).
4. Selecione a pasta `dist` do projeto (não a pasta `fila-linkedin` inteira).
5. Confirme que **Fila LinkedIn** aparece na lista e está ativada.
6. (Opcional) Fixe o ícone na barra: quebra-cabeça → pin da extensão.

### 4. Carregar no Microsoft Edge

1. Abra `edge://extensions` na barra de endereço.
2. Ative **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação**.
4. Selecione a pasta `dist`.
5. Abra o LinkedIn e use o ícone da extensão para abrir o painel lateral.

### 5. Carregar no Brave

1. Abra `brave://extensions` na barra de endereço.
2. Ative **Modo do desenvolvedor**.
3. **Carregar sem compactação** → pasta `dist`.
4. Use o ícone da extensão com o LinkedIn aberto.

### 6. Outros Chromium (Arc, Vivaldi, Opera)

O caminho é o mesmo: página de extensões do navegador → modo desenvolvedor → carregar pasta `dist` sem compactar. Se o navegador não tiver Side Panel no mesmo formato do Chrome, o painel pode não abrir; prefira Chrome, Edge ou Brave.

### 7. Depois de puxar atualizações do GitHub

Abra o terminal de novo, entre na pasta do projeto e rode:

```bash
cd fila-linkedin
git pull
npm install
npm run build
```

Em seguida, em `chrome://extensions` (ou equivalente), clique em **Atualizar** na extensão — ou remova e carregue a `dist` de novo.

## Como usar

### Antes de começar

1. Abra o LinkedIn e faça login normalmente.
2. Clique no ícone **Fila LinkedIn**. O painel abre ao lado.
3. Vá na aba **Posições** e revise os três filtros (termos, lugar, só 2º grau). As alterações salvam sozinhas.

### Rotina do dia (aba Sugestões)

1. Clique em **Buscar sugestões** (ou **Mais sugestões**, se a mesa já tiver gente).
2. A extensão abre buscas no LinkedIn, lê só os cards e monta uma mesa de até **5** pessoas.
3. Para cada pessoa:
   - **Conectar** — abre a busca, confirma o convite **sem nota** e marca o pedido. Espere **15 segundos** entre um e outro.
   - **Pular** — tira da mesa e não volta.
   - **Perfil** — abre o LinkedIn da pessoa numa guia nova (só leitura; o convite continua sendo pelo botão Conectar).
4. Quem foi conectado sai da mesa e aparece em **Pedidos**.
5. Se sobrarem vagas na mesa e ainda houver cota do dia, clique em **Mais sugestões** para completar de novo (ex.: enviou 3 → ficam 2 → o botão traz até 3 novas).

A mesa fica em 5 por vez mesmo quando a cota diária sobe para 8 ou 10. O que muda é quantos convites ainda cabem no dia.

### Cota e aquecimento

O aquecimento começa no primeiro dia em que você abre o painel. A cota diária segue a ordem das posições (1, 2 e 3):

| Fase | Dias | Convites / dia | Mix (pos. 1 / 2 / 3) | Teto semanal |
| --- | --- | --- | --- | --- |
| 1 | 1–7 | 5 | 3 / 1 / 1 | 40 |
| 2 | 8–14 | 8 | 4 / 2 / 2 | 50 |
| 3 | 15+ | 10 | 5 / 2 / 3 | 50 |

Os termos de cada posição **rotacionam** de um dia para o outro (um termo por linha no campo Termos).

### Aba Pedidos

1. Veja quem está **pendente**, **aceito** ou **sem resposta**.
2. Use os filtros no topo da aba se quiser focar num status.
3. Clique em **Atualizar status**. A extensão lê a lista de convites enviados do LinkedIn:
   - sumiu da lista = **aceito**
   - ainda pendente depois de **3 semanas** = **sem resposta**
4. A extensão **não cancela** convite.

Rode a atualização com a lista de enviados carregada. Se a página não mostrar cards e também não disser que está vazia, o histórico não muda (evita marcar aceite por engano).

### Quando a fila para

- Se o LinkedIn mostrar **limite de convite**, a fila trava por **7 dias** e o teto seguinte desce um degrau (10 → 8 → 5; a semana perde 10 do teto, com piso de 25).
- Depois de **30 envios**, se o convite mais antigo tiver pelo menos **14 dias** e a taxa de aceite (aceitos ÷ enviados, com a lista já atualizada) ficar **abaixo de 25%**, a fila pausa. Ajuste as posições antes de subir o volume. Pendente ainda não conta como aceite.

### Antes de passar de 5 para 10

O headline e o About do LinkedIn mudam a taxa de aceite mais do que a busca. Vale alinhá-los ao que a fila promete antes de sair do primeiro degrau. Isso é manual, fora da extensão.

## Desenvolvimento

```bash
npm install
npm run build   # gera dist/
npm test        # vitest
npm run dev     # Vite + CRX em modo desenvolvimento
```

Seletores do LinkedIn ficam isolados em:

- `src/content/search-parser.ts`
- `src/content/invitations-parser.ts`
- `src/content/connect-action.ts`

## Privacidade e limites

- Sem backend, sem analytics e sem senha guardada pela extensão.
- Usa a aba do LinkedIn em que você já está logado.
- Cada **Conectar** exige o seu clique; o intervalo mínimo entre pedidos é 15s.
- A extensão não escreve mensagem no convite.

## Licença / uso

Projeto pessoal. Use por sua conta e risco e respeite os termos do LinkedIn.
