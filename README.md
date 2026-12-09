# Fila LinkedIn

Extensão de Chrome que monta uma fila diária de conexões e deixa **um clique seu** em cada convite. Não envia sozinha, não escreve nota, não guarda senha e não tem servidor. Tudo fica em `chrome.storage.local`, na sessão do LinkedIn que já está aberta.

A fila prioriza **Tech Recruiter / Talent Acquisition** (sem exigir stack na headline), com peso extra para **São Paulo**, mais recrutadores LATAM/remote e **liderança tech** (CTO, Tech Lead, Engineering Manager, Head/VP de engenharia) — não outros devs IC. Sinais de hiring no card (ex.: “Actively hiring”) sobem na pontuação. A extensão só lê o card da busca; não abre perfil nem varre posts recentes.

## Instalar

1. `npm install`
2. `npm run build`
3. Chrome → `chrome://extensions` → ative o modo desenvolvedor → **Carregar sem compactação** → escolha a pasta `dist`.
4. Abra o LinkedIn já logado e clique no ícone da extensão. O painel abre ao lado.

`npm test` cobre cota, pontuação do card, parser e a trava de volume.

## Rotina do dia

1. Abra o painel e clique em **Montar fila de hoje**. A extensão abre no máximo três páginas de busca (recrutador no Brasil, recrutador fora, liderança tech) e lê só o card. Não abre perfil.
2. A fila respeita o aquecimento, contado a partir do primeiro dia em que você abre o painel:
   - dias 1–7: 5 convites (3 BR, 1 fora, 1 liderança), teto de 40 na semana
   - dias 8–14: 8 (4, 2, 2), teto de 50
   - dia 15 em diante: 10 (5, 2, 3), teto de 50
3. Clique em **Conectar** uma vez por pessoa. O próximo botão só libera depois de 15 segundos. No modal do LinkedIn a extensão aperta enviar sem nota e não preenche texto.
4. **Pular** tira a pessoa da fila para sempre.
5. **Atualizar aceites** abre a lista de convites enviados. Quem já apareceu como pendente e saiu da lista conta como aceite. Quem continua pendente depois de três semanas conta como ignorado. A extensão não cancela convite.

As três buscas mudam de um dia para o outro. No mesmo dia elas não são reabertas depois que a fila já tem gente: isso é o que segura a conta Free longe do limite de uso comercial. Se a montagem não achar ninguém (ou falhar ao ler os cards), o cupom do dia não é consumido e dá para tentar de novo.

## Quando parar

- Se o LinkedIn mostrar limite de convite, a fila trava por 7 dias e o teto seguinte desce um degrau (10 volta para 8, 8 para 5, e a semana perde 10 do teto, com piso de 25).
- Depois de 30 envios, se o convite mais antigo tiver pelo menos 14 dias e a taxa de aceite (aceitos ÷ enviados, com a lista já atualizada) ficar abaixo de 25%, a fila para. Ajuste a busca antes de subir o volume. Pendente ainda não conta como aceite.
- Se **Atualizar aceites** não achar nenhum card e a página não disser que a lista está vazia, o histórico não muda. Os seletores estão isolados em `src/content/search-parser.ts`, `src/content/invitations-parser.ts` e `src/content/connect-action.ts`.

Rode **Atualizar aceites** uma vez enquanto os convites ainda aparecem como pendentes, e de novo depois. Só quem foi visto na lista e depois sumiu vira aceite. Assim um recorte incompleto da página não marca aceite por engano.

## Antes de passar de 5 para 10

O headline e o About do LinkedIn mudam a taxa de aceite mais do que a busca. Vale alinhá-los ao que a fila promete (fullstack .NET, Node, React, Next, TypeScript, no momento atual) antes de sair do primeiro degrau. Isso é manual, fora da extensão.
