# PAYTON MARKET 2.2
**O mercado digital de Angola.**

Marketplace de classificados/vitrine. Compradores contactam vendedores directamente. Esta versão não processa pagamentos nem gere entregas.

## Estrutura
- `index.html`: página principal.
- `css/styles.css`: identidade visual responsiva.
- `js/app.js`: autenticação, anúncios, pesquisa, filtros, denúncias e painel admin.
- `config.example.js`: exemplo de configuração Supabase.
- `supabase/schema.sql`: tabelas, RLS, Storage e auditoria.
- `supabase/migrations/20261211_payton_22.sql`: actualização para quem já usa a versão 2.1.
- `supabase/functions/bootstrap-admin/index.ts`: atribuição protegida do primeiro administrador.
- `manifest.json`, `sw.js`: PWA básica.
- `termos.html`, `privacidade.html`: textos-base a rever.

## 1. Configurar Supabase
1. Crie um projecto Supabase.
2. Abra SQL Editor e execute `supabase/schema.sql`.
3. Copie `config.example.js` para `config.js`.
4. Preencha `SUPABASE_URL` e `SUPABASE_ANON_KEY` com os dados do projecto.
5. Em Authentication > URL Configuration, configure o domínio Vercel e os redirects.
6. Em Authentication, configure confirmação de email e recuperação de palavra-passe.

A chave anon/publishable é própria para o frontend e está protegida por RLS. **Nunca** coloque `SUPABASE_SERVICE_ROLE_KEY` em ficheiros públicos.

## 2. Criar o primeiro administrador
1. Crie uma conta normal pelo site e confirme o email.
2. Instale e configure Supabase CLI.
3. Faça deploy da Edge Function `bootstrap-admin`.
4. Configure os secrets da função: `BOOTSTRAP_SECRET` (segredo longo e aleatório) e `SUPABASE_SERVICE_ROLE_KEY`.
5. Envie um POST para a função com header `x-bootstrap-secret: SEU_SEGREDO` e corpo JSON `{"email":"email-da-conta@exemplo.com"}`.
6. A função atribui role `admin` ao perfil dessa conta.
7. Desactive/remova imediatamente a função e apague `BOOTSTRAP_SECRET`.

O painel administrativo fica disponível em **https://teu-dominio/admin**. Também aparece em “A minha conta” apenas para perfis admin. Não existe senha administrativa no HTML. O endereço não é o mecanismo de segurança: o acesso é validado pela sessão, role e RLS.

## 3. GitHub e Vercel
1. Envie os ficheiros desta pasta para o repositório GitHub `Payton-Market`.
2. Não envie `.env` nem qualquer chave `service_role`. O `config.js` é gerado a partir de `config.example.js` se não existir.
3. Importe o repositório na Vercel (ou abra o projecto já ligado ao GitHub).
4. Framework preset: **Other**. Build command: `npm run build`. Output directory: `dist`. Install command: `npm install` (não há dependências externas obrigatórias no build).
5. Confirme que `vercel.json` está na raiz.
6. Na Vercel, abra Settings > Environment Variables e crie `SUPABASE_URL` e `SUPABASE_ANON_KEY` com os valores do projecto Supabase. Marque Production, Preview e Development. O build gera `config.js` automaticamente. A chave anon/publishable pode ser pública, desde que as políticas RLS estejam activas. Nunca use a `service_role` no navegador.
7. Depois de adicionar as variáveis, faça Redeploy. Depois de cada envio ao GitHub, a Vercel fará um novo deploy automaticamente se o repositório estiver ligado.

## 4. Funcionalidades implementadas no código
- Registo, login, logout e pedido de recuperação de palavra-passe via Supabase Auth.
- Criação de anúncios com até 5 imagens.
- Anúncios começam pendentes e só ficam públicos após aprovação.
- Pesquisa por título, filtros por categoria, província e preço.
- Páginas públicas de lojas com catálogo e contacto WhatsApp.
- Favoritos guardados na conta do utilizador.
- Partilha de anúncios e lojas por link/partilha nativa do telemóvel.
- Estatísticas administrativas: contas, anúncios, aprovados e denúncias novas.
- Contacto por WhatsApp/telefone do vendedor.
- Denúncia de anúncios e protecção contra denúncia aberta repetida pelo mesmo utilizador/anúncio.
- Painel em `/admin`: analisar denúncias, aprovar/rejeitar anúncios, suspender/reactivar utilizadores e consultar auditoria.
- RLS e Storage com políticas de acesso.

## 5. Actualizar uma instalação 2.1 para 2.2
1. No Supabase SQL Editor, execute apenas `supabase/migrations/20261211_payton_22.sql` para criar as tabelas `shops` e `favorites` e respectivas políticas RLS.
2. Envie os ficheiros desta versão para o mesmo repositório GitHub ligado à Vercel.
3. Confirme as variáveis `SUPABASE_URL` e `SUPABASE_ANON_KEY` na Vercel e faça Redeploy.
4. Cada vendedor deve abrir “A minha conta” > “Configurar a minha loja” para criar a página pública da loja.
5. Teste favoritos e partilha com contas diferentes, incluindo uma sessão anónima.

## 6. Limitações e testes obrigatórios
- O build publica a página principal real (`index.html`, `css/`, `js/`), não o protótipo antigo que ficou guardado em `public/` e `src/`.
- Código fornecido não significa que o serviço já esteja operacional: é necessário configurar Supabase e testar no projecto real. A versão 2.2 foi validada no build e na verificação sintáctica JavaScript, mas não foi ligada a um projecto Supabase real nesta sessão.
- Testar RLS com contas separadas e não apenas com o SQL Editor.
- Rever a política de moderação, segurança, privacidade e termos com apoio jurídico local.
- Rever as acções administrativas e o registo de auditoria antes de produção.
- Pagamentos de anúncios destacados, planos, publicidade e comissão futura não estão activos.
- Não há confirmação automática de vendas nem responsabilidade assumida por entregas ou pagamentos privados.

## Suporte
WhatsApp oficial: +244 972 193 079.
