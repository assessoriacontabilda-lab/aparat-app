# MEMÓRIA TÉCNICA DO APP APARAT (para agentes de IA)

> Leia este arquivo ANTES de qualquer alteração. Ele substitui a releitura do histórico de conversas.
> Última atualização: 14/08/2026 (v51).

## O QUE É
PWA da APARAT Contabilidade (Daniel de Andrade Silva, Franca-SP, tel 16-98869-9203).
- App: https://assessoriacontabilda-lab.github.io/aparat-app/
- Link OFICIAL de instalação (Android e iPhone): https://assessoriacontabilda-lab.github.io/aparat-app/instalar/
- Repo: github.com/assessoriacontabilda-lab/aparat-app (branch main, GitHub Pages)
- Firebase projeto `aparat-contabilidade` (Firestore compat, Auth, FCM)
- Admin: assessoriacontabil.da@gmail.com · Conta Google pessoal/agenda: daniel16993542962@gmail.com
- PIX APARAT: chave e140ad9c-8e55-4fa4-853c-ebbc3a18c3c3 · Favorecido APARAT CONTABILIDADE LTDA

## COMO PUBLICAR (git push é BLOQUEADO por proxy)
1. Editar arquivo localmente (clonar repo, `git fetch && git reset --hard origin/main` antes!).
2. Upload pelo Chrome do Daniel (extensão Claude-in-Chrome): navegar
   `github.com/assessoriacontabilda-lab/aparat-app/upload/main[/pasta]`,
   find "file input for upload" → file_upload → JS: preencher input[name="message"] via native setter
   e clicar botão /Confirmar alterações|Commit changes/.
3. Trocar versão de script: criar workflow `.github/workflows/bump-*.yml` com
   `on: push: paths: [próprio arquivo]` que python-edita o index.html e commita (padrão já usado 20+ vezes).
4. Verificar: `git fetch origin && git show origin/main:arquivo`.
CUIDADO: conferir o cwd antes de `cat >>` (já quase subiu arquivo de 755 bytes no lugar do completo).
Se a extensão do Chrome não conectar: Daniel precisa abrir o Chrome e o painel da extensão pode estar deslogado (botão "Fazer login").

## VERSÕES ATUAIS (index.html carrega)
- aparat-fix.js?v=51 · nav-snippet.js?v=6 · client-pages.js?v=4
- sw.js ÚNICO (CACHE 'aparat-v49'): fetch network-first no-store + Firebase messaging.
  NUNCA registrar firebase-messaging-sw.js (2 SWs no mesmo escopo quebrou a instalação no passado).
  index usa `navigator.serviceWorker.ready` no initPush.

## LAYOUT DO CLIENTE (v41-43): QUADRADINHOS
Módulo `__APARAT_TILES__` (aparat-fix.js): home = 8 quadradinhos (grid 3col, estilo neutro azul-escuro):
hon(sec-hon), obr(sec-obr, "Minhas Guias"), fat(sec-fat, "Faturamento"), avisos(ap-blk-avisos+sec-inf),
dados(sec-dados+sec-docs+sec-doc), nota(sec-notas), extrato(ap-blk-arq), falar(ap-blk-falar).
- Página abre NO LUGAR (marca .ap-alvo + data-aphide nos irmãos; NADA é movido do view-cliente — mover quebra CSS).
- Cabeçalho #ap-pg-top: seta SVG grossa neon ← + título + nome cliente + logo A.
- Bolinhas vermelhas de novidade por contagem (localStorage apSeen2_<cliente>_tile_<k>).
- ap-blk-* são wrappers criados dividindo o .fbox-light do sec-sol pelos títulos .asec2.
- `__APARAT_PIX2__`: cartão PIX + botão copiar dentro do sec-hon.
- `__APARAT_FATFIX__`: renomeia #ap-financeiro→off (o módulo antigo de client-pages roubava o cli-fat) e devolve cli-fat ao sec-fat. Seletor "Ver mês" (#cli-fat-mes) permite ver meses antigos.
- `__APARAT_BOT2__`: assistente virtual ensina o layout novo (chip "❓ Como usar o app").
- `__APARAT_SECVAZIA__`: esconde seções vazias (texto "Nenhum...") sem formulário.
- Outros módulos ativos (flags __APARAT_*__): OBRIG_CONT, INAD, BAIXA, PIX, XLS, INSTALL, CAL2 (calendário FAB), CLIEDIT (editar cliente + renomear em cascata), PROXVENC (card próximo vencimento), WAFLUT/ap-wa-flut2 (WhatsApp), NOMES, ABADOT.

## ABA "DOCUMENTOS SOLICITADOS" (v49-v51, módulo `__APARAT_PEDIDOS__`)
Coleção Firestore `pedidos` {cliente,titulo,descricao,arquivoNome,arquivoUrl,arquivoPath,arquivoData,tamanho,data,ts,criadoEm,solicitacaoId}.
- ADMIN: menu "📨 Doc. Solicitados" (#ap-nav-ped) + página #pp-pedidos criada por JS depois de #pp-docs.
  Lista `solicitacoes` (botão "Responder com arquivo" → marca status "Atendida ✔"), formulário de envio, lista com Abrir/Editar/Excluir.
- CLIENTE: seção #sec-pedidos (criada em .cli-left depois de #sec-doc) + tile `pedidos` no `__APARAT_TILES__` (badge pela coleção).
- 3 formas de anexo: Storage até 25 MB (`documentos/pedidos/<cliente>/<ts>_<arquivo>`), arquivo ≤700 KB em base64 no próprio doc
  (campo arquivoData, via lerArquivoBase64) e link colado do Google Drive. `checarStorage()` testa o bucket 1x e mostra aviso se faltar.
- Excluir apaga o doc e o arquivo no Storage.
- FIREBASE (feito em 14/08/2026): regra do Firestore para /pedidos (admin escreve; cliente lê só onde
  resource.data.cliente == usuarios/{uid}.clienteNome) e Storage ATIVADO (bucket aparat-contabilidade.firebasestorage.app,
  US-EAST1 gratuito, regra: leitura/gravação só do e-mail admin; cliente baixa pelo token da URL).
- Push: `criadoEm` (serverTimestamp) é gravado no doc e "pedidos" entrou em ESCRITORIO_PARA_CLIENTE no notificador/enviar.js.

## ARMADILHAS CONHECIDAS
- IDs DUPLICADOS: form admin usa ids cli-* (cli-hon era duplicado → lista do cliente virou cli-hon-lista). Painel admin (pp-*) existe no DOM para todos.
- Fórmulas Google Sheets: locale pt-BR rejeita vírgula/AND em CUSTOM_FORMULA — usar fórmula simples '=$C2="PAGO"'.
- Redimensionar aba (resize) ANTES de setHeaderRow; 1º cabeçalho "●" (vazio some).
- referencia de honorário aceita "08/2026", "2026-08" E "Agosto/2026" (parser MESES_NOME).
- beforeinstallprompt não dispara em desktop automatizado — testar instalação no celular.
- Firebase console: inputs de hora precisam de native value setter.

## ROBÔS (GitHub Actions, notificador/, todos usam segredo FIREBASE_SA_JSON; SIMULACAO=1 = teste)
- enviar.js: carteiro a cada 5 min (push/WhatsApp/email dos docs novos).
- gerar-honorarios.js: dia 1º; copia último honorário; sem histórico → usa valor do cadastro.
- alerta-inadimplencia.js: dias úteis 9h. · backup.js: domingos (artifact 90d).
- lembretes-agenda.js: 7h30 (lembra agendamentos do dia).
- agenda-google.js: a cada 15 min sincroniza collection `agenda` → Google Agenda do daniel16993542962@gmail.com (compartilhada com firebase-adminsdk-fbsvc@aparat-contabilidade.iam.gserviceaccount.com; grava googleEventId no doc).
- planilha-honorarios.js: de hora em hora 8h-20h → planilha Google ID 1aAAilcSTH3-d7x21L8n7Ui6nnMG6gj2vHvmptbsFzTQ (abas Honorários + Painel de Clientes com cores; NÃO editar a planilha à mão, o app é o dono).
Segredos GitHub: FIREBASE_SA_JSON, CALLMEBOT_KEY/PHONE, GMAIL_USER (daniel16993542962@gmail.com), GMAIL_APP_PASS.
Executar workflow manual: Actions → workflow → "Run workflow" (2 cliques: dropdown ~x1276,y310 e botão verde).

## FIRESTORE (coleções e campos principais)
clientes{nome,cnpj,honorario,dia,regime,status}, honorarios{cliente,referencia,valor,vencimento,status,geradoAutomatico},
obrigacoes{cliente,tipo,valor,vencimento,status}, faturamento{cliente,mesRef,faturamento,despesa},
agenda{cliente,tipo,data,hora,desc,googleEventId}, agendaTipos, urgencias{dest|cliente|publico},
docs, notas, solicitacoes, usuarios{clienteNome,role}, tokens.
~22 clientes reais. Renomear cliente → usar o cadastro (CLIEDIT propaga em cascata).
Truque admin: abrir o app no Chrome do Daniel logado como admin, esperar 4s → `auth` e `fdb` são identificadores diretos (não window.*) para consultas/updates.

## REGRAS DO DANIEL
PT-BR sem erros de ortografia; cálculos corretos; MOSTRAR PRÉVIA antes de publicar mudanças visuais;
letras grandes (comandos ≥16px); layout limpo; logo A em destaque; nunca apagar dados sem autorização;
nunca digitar senhas/chaves (Daniel cola os VALORES dos segredos).
- 09/11/2026: Tema de Natal (natal.js v2) — música de Natal em loop na tela inicial; para ao trocar de tela, minimizar o app ou tocar no sino 🔔.
- 09/11/2026: novo build do Pages (os builds #410/#411 falharam no incidente do GitHub Actions).

## NOTA FISCAL AVULSA (nota-avulsa.html, criada em 09/12/2026)
App separado, em ícones, para cliente avulso pedir nota (MEI serviço, ME serviço, NF-e 55).
- Link do painel: https://assessoriacontabilda-lab.github.io/aparat-app/nota-avulsa.html (login: e-mail/senha do admin)
- Link do cliente: `nota-avulsa.html?p=<código de 12 letras>` (gerado no ícone "Novo cliente"); `?demo=1` = modo demonstração (localStorage).
- Firestore: `notas_avulsas/{id}` {cliente{nome,whats},tipo mei|me|nfe,taxa,status aguardando_cliente|correcao|enviado|emitindo|emitida,
  emit,tom{ext,doc,nif,pais,...},serv,itens,comprov,nota,xml,hist} · arquivos em `notas_avulsas/{id}/arquivos/{comprovante|nota|xml}`
  (base64 ≤700 KB; o Storage devolve 402 no plano gratuito) · ajustes em `notas_avulsas_config/geral` (pixChave, taxas, whatsEscritorio).
- Cliente entra com LOGIN ANÔNIMO (ativado em 09/12/2026). Regras: anônimo só faz get do pedido do link, edita só enquanto
  aguardando_cliente/correcao e só grava arquivos/comprovante. `logado()` foi endurecido para NÃO aceitar anônimo
  (sign_in_provider != 'anonymous'), e o create de extratos no Storage também. Backup das regras anteriores: rulesets
  5020efdf-0545-4634-8b23-320bfe33cef9 (Firestore) e e50472d8-9ef5-436f-8bf2-148caf282234 (Storage).
- Aviso no WhatsApp: abre wa.me com a mensagem pronta (Daniel toca em enviar).
- Instalação (09/12/2026): `nota-avulsa.webmanifest` SEM start_url e com scope `./nota-avulsa.html` (não colide com o app
  principal; o app instalado abre o endereço onde foi instalado: painel ou link do cliente). Usa o MESMO sw.js do app
  (mesmo registro). Cliente anônimo também guarda o código em localStorage `aparat_avulsa_meu`. Ícone "Instalar" nas duas telas.
- Trava do painel (09/12/2026): o painel da nota avulsa usa a MESMA trava do App APARAT (localStorage `apTrava_<uid24>`,
  mesmo hash do PIN, mesma digital WebAuthn): pede digital/PIN ao abrir, após 5 min parado, ao voltar do 2º plano e no
  cadeado do topo. 5 erros = sai e pede senha. Socorro: localStorage.apTravaOff='1'. Só no modo firebase (demo não trava).
- Convite de instalar (09/12/2026, v4): ao abrir o link NO CELULAR (cliente ou painel, depois do PIN), abre sozinha a janela
  "Instale o app" (`convidarInstalar()`), uma vez por visita; "Agora não" = sessionStorage `aparat_inst_nao` (volta na próxima
  vez que abrir o link). Não aparece no PC nem com o app já instalado. No Android o passo a passo tem o botão "Abrir no Chrome"
  (intent://...;package=com.android.chrome) para quem abriu pelo navegador do WhatsApp.
