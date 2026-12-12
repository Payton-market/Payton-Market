/* Payton Market — frontend. Requer config.js e projecto Supabase configurado. */
(() => {
  "use strict";
  const CATS = [
    ["Telemóveis","📱"],["Computadores","💻"],["Tecnologia","🎧"],["Roupa","👕"],["Calçado","👟"],
    ["Carros","🚗"],["Motas","🏍️"],["Casas","🏠"],["Terrenos","🌳"],["Móveis","🛋️"],
    ["Electrodomésticos","🧊"],["Serviços","🧰"],["Beleza","✨"],["Desporto","⚽"],["Outros","▦"]
  ];
  const PROVINCES = ["Bengo","Benguela","Bié","Cabinda","Cuando","Cubango","Cuanza Norte","Cuanza Sul","Cunene","Huambo","Huíla","Icolo e Bengo","Luanda","Lunda Norte","Lunda Sul","Malanje","Moxico","Moxico Leste","Namibe","Uíge","Zaire"];
  const $ = id => document.getElementById(id);
  const cfg = window.PAYTON_CONFIG || {};
  const configured = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes("SEU-PROJECTO") && !cfg.SUPABASE_ANON_KEY.includes("SUA_CHAVE"));
  const db = configured && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY) : null;
  let session = null, profile = null, ads = [], favorites = new Set(), activeAdminTab = "reports";
  const money = n => new Intl.NumberFormat("pt-AO").format(Number(n)||0) + " Kz";
  const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3600);}
  function modal(title,html,wide=false){$("modal-root").innerHTML=`<div class="modal-backdrop" id="backdrop"><section class="modal ${wide?"wide":""}"><div class="modal-head"><h2>${title}</h2><button class="close" id="modal-close" aria-label="Fechar">×</button></div>${html}</section></div>`;$("modal-close").onclick=closeModal;$("backdrop").onclick=e=>{if(e.target.id==="backdrop")closeModal();};}
  function closeModal(){$("modal-root").innerHTML="";}
  function needConfig(){if(!db){toast("Configura primeiro o Supabase no ficheiro config.js.");return false;}return true;}
  function authLabel(){$("account-btn").textContent=session?"A minha conta":"Entrar";$("my-account-btn").textContent=session?"A minha conta":"Entrar";}
  function fillSelects(){
    $("category-grid").innerHTML=CATS.map(([n,ic])=>`<button class="category" data-cat="${esc(n)}"><span>${ic}</span><b>${esc(n)}</b></button>`).join("");
    const options=CATS.map(([n])=>`<option value="${esc(n)}">${esc(n)}</option>`).join("");
    $("filter-category").insertAdjacentHTML("beforeend",options);
    $("province-filter")?.remove();
    $("filter-province").insertAdjacentHTML("beforeend",PROVINCES.map(n=>`<option>${esc(n)}</option>`).join(""));
    document.querySelectorAll("[data-cat]").forEach(b=>b.onclick=()=>{$("filter-category").value=b.dataset.cat;loadAds();document.querySelector("#anuncios").scrollIntoView({behavior:"smooth"});});
  }
  function renderAds(){
    const grid=$("listing-grid");
    $("listing-count").textContent=`${ads.length} anúncio(s)`;
    if(!ads.length){grid.innerHTML=`<div class="empty"><strong>Ainda não há anúncios disponíveis</strong>Quando existirem anúncios aprovados, aparecerão aqui. Não apresentamos produtos fictícios.</div>`;return;}
    grid.innerHTML=ads.map(a=>`<article class="product-card"><div class="product-image">${a.photos?.[0]?`<img src="${esc(a.photos[0])}" alt="${esc(a.title)}" loading="lazy">`:"📦"}</div><div class="product-info"><h3>${esc(a.title)}</h3><div class="price">${money(a.price)}</div><div class="product-meta">📍 ${esc(a.municipality||"")} ${a.municipality?",":""} ${esc(a.province||"")} · ${esc(a.category)}</div><div class="product-actions"><button class="btn btn-primary" data-view="${a.id}">Ver anúncio</button><button class="btn btn-outline" data-fav="${a.id}" aria-label="Guardar favorito">${favorites.has(a.id)?"♥":"♡"}</button><button class="btn btn-outline" data-share="${a.id}">Partilhar</button></div></div></article>`).join("");
    grid.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>showAd(b.dataset.view));
    grid.querySelectorAll("[data-fav]").forEach(b=>b.onclick=()=>toggleFavorite(b.dataset.fav));
    grid.querySelectorAll("[data-share]").forEach(b=>b.onclick=()=>shareAd(b.dataset.share));
  }
  async function loadAds(){
    if(!db){$("listing-grid").innerHTML=`<div class="empty"><strong>Vitrine ainda não ligada</strong>Para carregar anúncios reais, configura o ficheiro config.js e executa o SQL do projecto no Supabase.</div>`;$("listing-count").textContent="Supabase não configurado";return;}
    $("listing-grid").innerHTML='<div class="loading">A carregar anúncios…</div>';
    let q=db.from("ads").select("id,title,description,price,category,province,municipality,photos,whatsapp,phone,seller_id,created_at").eq("status","approved");
    const cat=$("filter-category").value,prov=$("filter-province").value,min=$("filter-min").value,max=$("filter-max").value,term=$("search-input").value.trim();
    if(cat)q=q.eq("category",cat);if(prov)q=q.eq("province",prov);if(min)q=q.gte("price",Number(min));if(max)q=q.lte("price",Number(max));if(term)q=q.ilike("title",`%${term.replace(/[%_]/g,"")}%`);
    const sort=$("filter-sort").value;q=q.order(sort==="price_asc"?"price":sort==="price_desc"?"price":"created_at",{ascending:sort==="price_asc"});
    const {data,error}=await q.limit(60);if(error){$("listing-grid").innerHTML=`<div class="empty"><strong>Não foi possível carregar os anúncios</strong>${esc(error.message)}</div>`;return;}ads=data||[];renderAds();
    const shared=new URLSearchParams(location.search).get("anuncio");if(shared&&!window.__paytonSharedOpened){window.__paytonSharedOpened=true;showAd(shared);}
  }
  async function refreshUser(){
    if(!db)return;const {data}=await db.auth.getSession();session=data.session;
    profile=null;favorites=new Set();if(session){const {data:p}=await db.from("profiles").select("id,display_name,role,status").eq("id",session.user.id).maybeSingle();profile=p;const fav=await db.from("favorites").select("ad_id").eq("user_id",session.user.id);(fav.data||[]).forEach(x=>favorites.add(x.ad_id));}
    authLabel();
  }
  function authModal(mode="login"){
    const signup=mode==="signup";
    modal(signup?"Criar conta":"Entrar na Payton Market",`<div class="tabs"><button id="tab-login" class="${!signup?"active":""}">Entrar</button><button id="tab-signup" class="${signup?"active":""}">Criar conta</button></div><form id="auth-form">${signup?`<div class="field"><label>Nome</label><input name="name" required maxlength="80" autocomplete="name"></div>`:""}<div class="field"><label>Email</label><input name="email" type="email" required autocomplete="email"></div><div class="field"><label>Palavra-passe</label><input name="password" type="password" required minlength="8" autocomplete="${signup?"new-password":"current-password"}"></div><div id="auth-message"></div><button class="btn btn-primary" style="width:100%" type="submit">${signup?"Criar conta":"Entrar"}</button></form>${!signup?`<p class="form-note" style="margin-top:13px"><a href="#" id="forgot-password">Esqueci-me da palavra-passe</a></p>`:""}<p class="form-note" style="margin-top:12px">Ao continuar, aceitas os termos de utilização e a política de privacidade.</p>`);
    $("tab-login").onclick=()=>authModal("login");$("tab-signup").onclick=()=>authModal("signup");
    $("auth-form").onsubmit=async e=>{e.preventDefault();if(!needConfig())return;const f=new FormData(e.target),email=f.get("email"),password=f.get("password");const btn=e.target.querySelector("button[type=submit]");btn.disabled=true;
      let result;
      if(signup){result=await db.auth.signUp({email,password,options:{data:{display_name:f.get("name")}}});}
      else{result=await db.auth.signInWithPassword({email,password});}
      btn.disabled=false;const box=$("auth-message");
      if(result.error){box.innerHTML=`<div class="form-error">${esc(result.error.message)}</div>`;return;}
      if(signup&&!result.data.session){box.innerHTML='<div class="form-success">Conta criada. Confirma o teu email para activar o acesso.</div>';return;}
      await refreshUser();closeModal();toast(signup?"Conta criada com sucesso.":"Sessão iniciada.");if(session)loadAds();
    };
    if($("forgot-password"))$("forgot-password").onclick=async e=>{e.preventDefault();const email=$('auth-form').elements.email.value;if(!email){toast("Introduz primeiro o teu email.");return;}const r=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin});toast(r.error?r.error.message:"Se a conta existir, receberás instruções por email.");};
  }
  function accountModal(){
    if(!session){authModal();return;}
    modal("A minha conta",`<p>Ligado como <b>${esc(session.user.email)}</b></p><p class="form-note">Estado da conta: ${esc(profile?.status||"active")}</p><div style="display:grid;gap:9px;margin-top:18px"><button class="btn btn-primary" id="my-ads">Os meus anúncios</button><button class="btn btn-outline" id="my-favorites">Os meus favoritos</button><button class="btn btn-outline" id="my-shop">Configurar a minha loja</button>${profile?.role==="admin"?'<button class="btn btn-outline" style="color:#1268b3;border-color:#c9d9e9" id="open-admin">Abrir painel administrativo</button>':""}<button class="btn btn-danger" id="logout">Terminar sessão</button></div>`);
    $("logout").onclick=async()=>{await db.auth.signOut();await refreshUser();closeModal();toast("Sessão terminada.");};
    $("my-ads").onclick=()=>myAds();
    $("my-favorites").onclick=()=>myFavorites();
    $("my-shop").onclick=()=>shopSettings();
    if($("open-admin"))$("open-admin").onclick=()=>adminPanel();
  }
  function publishModal(){
    if(!session){authModal();toast("Inicia sessão para publicar um anúncio.");return;}
    if(profile?.status==="suspended"){toast("A tua conta está suspensa. Contacta o suporte.");return;}
    modal("Publicar anúncio",`<form id="ad-form"><div class="form-grid"><div class="field"><label>Nome do produto</label><input name="title" required maxlength="100"></div><div class="field"><label>Preço (Kz)</label><input name="price" type="number" min="0" required></div><div class="field"><label>Categoria</label><select name="category" required>${CATS.map(([n])=>`<option>${esc(n)}</option>`).join("")}</select></div><div class="field"><label>Província</label><select name="province" required>${PROVINCES.map(n=>`<option>${esc(n)}</option>`).join("")}</select></div><div class="field"><label>Município</label><input name="municipality" required maxlength="80"></div><div class="field"><label>WhatsApp do vendedor</label><input name="whatsapp" placeholder="2449XXXXXXXX" required></div><div class="field"><label>Telefone (opcional)</label><input name="phone"></div><div class="field"><label>Fotografias (máx. 5, JPG/PNG/WebP, 5 MB cada)</label><input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple></div></div><div class="field"><label>Descrição</label><textarea name="description" required maxlength="3000"></textarea></div><p class="form-note">O anúncio ficará pendente de aprovação antes de aparecer publicamente. Não publiques artigos proibidos.</p><div id="ad-message"></div><button class="btn btn-primary" style="width:100%">Enviar anúncio para aprovação</button></form>`);
    $("ad-form").onsubmit=submitAd;
  }
  async function submitAd(e){
    e.preventDefault();if(!needConfig())return;const form=e.target,fd=new FormData(form),files=[...(fd.get("photos")||[])].filter(f=>f instanceof File&&f.size>0);
    if(files.length>5){$("ad-message").innerHTML='<div class="form-error">Podes enviar no máximo 5 fotografias.</div>';return;}
    if(files.some(f=>f.size>5*1024*1024||!["image/jpeg","image/png","image/webp"].includes(f.type))){$("ad-message").innerHTML='<div class="form-error">Cada imagem deve ser JPG, PNG ou WebP e ter até 5 MB.</div>';return;}
    const btn=form.querySelector("button");btn.disabled=true;let urls=[];
    for(const f of files){const path=`${session.user.id}/${crypto.randomUUID()}-${f.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;const up=await db.storage.from("ad-photos").upload(path,f,{upsert:false});if(up.error){$("ad-message").innerHTML=`<div class="form-error">${esc(up.error.message)}</div>`;btn.disabled=false;return;}const pub=db.storage.from("ad-photos").getPublicUrl(path);urls.push(pub.data.publicUrl);}
    const payload={seller_id:session.user.id,title:fd.get("title").trim(),description:fd.get("description").trim(),price:Number(fd.get("price")),category:fd.get("category"),province:fd.get("province"),municipality:fd.get("municipality").trim(),whatsapp:fd.get("whatsapp").replace(/\D/g,""),phone:fd.get("phone")||null,photos:urls,status:"pending"};
    const {error}=await db.from("ads").insert(payload);btn.disabled=false;
    if(error){$("ad-message").innerHTML=`<div class="form-error">${esc(error.message)}</div>`;return;}
    closeModal();toast("Anúncio enviado. Aguarda a aprovação da moderação.");loadAds();
  }
  async function showAd(id){
    const {data:a,error}=await db.from("ads").select("*").eq("id",id).eq("status","approved").single();if(error){toast("Anúncio não encontrado.");return;}
    const pics=(a.photos||[]).map(u=>`<img src="${esc(u)}" alt="${esc(a.title)}" style="width:100%;max-height:300px;object-fit:contain;background:#edf2f7;border-radius:10px;margin-bottom:8px">`).join("");
    modal(esc(a.title),`${pics}<h2 class="price" style="font-size:24px;margin:10px 0">${money(a.price)}</h2><p>${esc(a.description)}</p><p class="form-note" style="margin:12px 0">📍 ${esc(a.municipality)}, ${esc(a.province)} · ${esc(a.category)}</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px"><a class="btn" style="background:#15985a;color:white" target="_blank" rel="noopener" href="https://wa.me/${esc(a.whatsapp)}?text=${encodeURIComponent("Olá, vi o seu anúncio no Payton Market: "+a.title)}">Contactar pelo WhatsApp</a>${a.phone?`<a class="btn btn-primary" href="tel:${esc(a.phone)}">Ligar</a>`:""}<button class="btn btn-outline" id="share-detail">Partilhar</button><button class="btn btn-outline" id="favorite-detail">${favorites.has(a.id)?"♥ Favorito":"♡ Favoritar"}</button><button class="btn btn-outline" id="seller-detail">Ver loja</button><button class="btn btn-danger" id="report-detail">Denunciar</button></div><p class="form-note" style="margin-top:13px">Confirma o produto e as condições directamente com o vendedor. O Payton Market não recebe pagamentos nem organiza entregas.</p>`);
    $("report-detail").onclick=()=>reportAd(a.id);$("share-detail").onclick=()=>shareAd(a.id);$("favorite-detail").onclick=()=>toggleFavorite(a.id);$("seller-detail").onclick=()=>showShop(a.seller_id);
  }
  async function shareAd(id){
    const url=new URL(location.href);url.search="";url.searchParams.set("anuncio",id);url.hash="anuncios";
    const title=ads.find(x=>x.id===id)?.title||"Anúncio PAYTON MARKET";
    try{if(navigator.share){await navigator.share({title,text:`Veja este anúncio na PAYTON MARKET: ${title}`,url:url.toString()});}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url.toString());toast("Link do anúncio copiado. Já podes partilhar!");}else{prompt("Copia o link do anúncio:",url.toString());}}catch(e){if(e.name!=="AbortError")toast("Não foi possível partilhar agora.");}
  }
  async function toggleFavorite(id){
    if(!session){authModal();toast("Entra na tua conta para guardar favoritos.");return;}
    if(favorites.has(id)){const {error}=await db.from("favorites").delete().eq("user_id",session.user.id).eq("ad_id",id);if(error){toast(error.message);return;}favorites.delete(id);toast("Removido dos favoritos.");}
    else{const {error}=await db.from("favorites").insert({user_id:session.user.id,ad_id:id});if(error){toast(error.message);return;}favorites.add(id);toast("Adicionado aos favoritos.");}
    renderAds();
  }
  async function myFavorites(){
    if(!session)return;const {data,error}=await db.from("favorites").select("ad_id,ads(id,title,price,province,category,photos)").eq("user_id",session.user.id);
    const rows=(data||[]).map(x=>x.ads).filter(Boolean);modal("Os meus favoritos",error?`<div class="form-error">${esc(error.message)}</div>`:rows.length?rows.map(a=>`<div class="favorite-row"><b>${esc(a.title)}</b><span>${money(a.price)} · ${esc(a.province)}</span><button class="btn btn-primary" data-favorite-view="${a.id}">Ver anúncio</button></div>`).join(""):`<p>Ainda não guardaste anúncios favoritos.</p>`,true);
    document.querySelectorAll("[data-favorite-view]").forEach(b=>b.onclick=()=>showAd(b.dataset.favoriteView));
  }
  async function shopSettings(){
    const {data}=await db.from("shops").select("shop_name,description,province,whatsapp").eq("seller_id",session.user.id).maybeSingle();
    modal("Configurar a minha loja",`<form id="shop-form"><div class="field"><label>Nome da loja</label><input name="shop_name" maxlength="80" required value="${esc(data?.shop_name||profile?.display_name||"")}"></div><div class="field"><label>Descrição da loja</label><textarea name="description" maxlength="800">${esc(data?.description||"")}</textarea></div><div class="field"><label>Província</label><select name="province">${PROVINCES.map(n=>`<option ${data?.province===n?"selected":""}>${esc(n)}</option>`).join("")}</select></div><div class="field"><label>WhatsApp comercial</label><input name="whatsapp" required value="${esc(data?.whatsapp||"")}" placeholder="2449XXXXXXXX"></div><div id="shop-message"></div><button class="btn btn-primary" style="width:100%">Guardar loja</button></form>`);
    $("shop-form").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);const payload={seller_id:session.user.id,shop_name:f.get("shop_name").trim(),description:f.get("description").trim(),province:f.get("province"),whatsapp:String(f.get("whatsapp")).replace(/\D/g,"")};const {error}=await db.from("shops").upsert(payload,{onConflict:"seller_id"});if(error){$("shop-message").innerHTML=`<div class="form-error">${esc(error.message)}</div>`;return;}closeModal();toast("Dados da loja guardados.");};
  }
  async function showShop(id){
    const {data:shop,error}=await db.from("shops").select("seller_id,shop_name,description,province,whatsapp").eq("seller_id",id).maybeSingle();if(error||!shop){toast("Esta loja ainda não foi configurada.");return;}
    const {data:items}=await db.from("ads").select("id,title,price,photos,category,province,municipality").eq("seller_id",id).eq("status","approved").order("created_at",{ascending:false});
    modal(esc(shop.shop_name),`<p>${esc(shop.description||"Loja na PAYTON MARKET")}</p><p class="form-note">📍 ${esc(shop.province||"Angola")}</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" style="background:#15985a;color:white" target="_blank" rel="noopener" href="https://wa.me/${esc(shop.whatsapp)}">Contactar loja pelo WhatsApp</a><button class="btn btn-outline" id="share-shop">Partilhar loja</button></div><h3 style="margin-top:20px">Produtos desta loja</h3>${items?.length?items.map(a=>`<div class="favorite-row"><b>${esc(a.title)}</b><span>${money(a.price)}</span><button class="btn btn-primary" data-shop-ad="${a.id}">Ver produto</button></div>`).join(""):`<p>A loja ainda não tem anúncios aprovados.</p>`}`,true);
    document.querySelectorAll("[data-shop-ad]").forEach(b=>b.onclick=()=>showAd(b.dataset.shopAd));
    $("share-shop").onclick=async()=>{const url=new URL(location.href);url.search="";url.searchParams.set("loja",id);url.hash="";try{if(navigator.share)await navigator.share({title:shop.shop_name,text:`Conhece esta loja na PAYTON MARKET: ${shop.shop_name}`,url:url.toString()});else{await navigator.clipboard.writeText(url.toString());toast("Link da loja copiado.");}}catch(e){if(e.name!=="AbortError")toast("Não foi possível partilhar a loja.");}};
  }
  function reportAd(adId){
    if(!session){authModal();toast("Inicia sessão para enviar uma denúncia.");return;}
    modal("Denunciar anúncio",`<form id="report-form"><div class="field"><label>Motivo</label><select name="reason" required><option value="suspected_scam">Suspeita de burla</option><option value="counterfeit">Produto falso</option><option value="prohibited">Produto proibido</option><option value="misleading_photos">Fotografias enganosas</option><option value="misleading_price">Preço enganoso</option><option value="suspicious_seller">Vendedor suspeito</option><option value="duplicate">Anúncio duplicado</option><option value="inappropriate">Conteúdo impróprio</option><option value="other">Outros</option></select></div><div class="field"><label>Descrição (opcional)</label><textarea name="details" maxlength="1500"></textarea></div><div id="report-message"></div><button class="btn btn-primary" style="width:100%">Enviar denúncia</button></form>`);
    $("report-form").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);const {error}=await db.from("reports").insert({reporter_id:session.user.id,ad_id:adId,reason:f.get("reason"),details:f.get("details")||null});if(error){$("report-message").innerHTML=`<div class="form-error">${esc(error.message)}</div>`;return;}closeModal();toast("Denúncia enviada para análise.");};
  }
  async function myAds(){
    if(!session)return;const {data,error}=await db.from("ads").select("id,title,price,status,created_at").eq("seller_id",session.user.id).order("created_at",{ascending:false});
    modal("Os meus anúncios",error?`<div class="form-error">${esc(error.message)}</div>`:data?.length?`<table class="admin-table"><tr><th>Anúncio</th><th>Preço</th><th>Estado</th><th>Acção</th></tr>${data.map(a=>`<tr><td>${esc(a.title)}</td><td>${money(a.price)}</td><td>${esc(a.status)}</td><td><button class="btn btn-danger" data-delete-ad="${a.id}">Eliminar</button></td></tr>`).join("")}</table>`:"<p>Ainda não publicaste anúncios.</p>",true);
    document.querySelectorAll("[data-delete-ad]").forEach(b=>b.onclick=async()=>{if(!confirm("Eliminar este anúncio?"))return;const r=await db.from("ads").delete().eq("id",b.dataset.deleteAd);if(r.error)toast(r.error.message);else{toast("Anúncio eliminado.");myAds();}});
  }
  async function adminPanel(){
    if(!session||profile?.role!=="admin"){toast("Acesso reservado à administração.");return;}
    activeAdminTab="reports";renderAdmin();
  }
  async function renderAdmin(){
    modal("Painel privado do proprietário",`<p class="form-note">Acesso administrativo protegido pela função admin da base de dados. Todas as acções devem ficar registadas na auditoria.</p><div class="admin-tabs"><button data-admin="reports" class="active">Denúncias</button><button data-admin="ads">Anúncios pendentes</button><button data-admin="users">Utilizadores</button><button data-admin="audit">Auditoria</button><button data-admin="stats">Estatísticas</button></div><div id="admin-content" class="loading">A carregar dados administrativos…</div>`,true);
    document.querySelectorAll("[data-admin]").forEach(b=>b.onclick=()=>{activeAdminTab=b.dataset.admin;document.querySelectorAll("[data-admin]").forEach(x=>x.classList.toggle("active",x===b));loadAdminTab();});
    loadAdminTab();
  }
  async function loadAdminTab(){
    const box=$("admin-content");box.innerHTML="A carregar…";
    if(activeAdminTab==="stats"){
      const [u,a,p,r]=await Promise.all([db.from("profiles").select("id",{count:"exact",head:true}),db.from("ads").select("id",{count:"exact",head:true}),db.from("ads").select("id",{count:"exact",head:true}).eq("status","approved"),db.from("reports").select("id",{count:"exact",head:true}).eq("status","new")]);
      if([u,a,p,r].some(x=>x.error)){box.innerHTML='<div class="form-error">Não foi possível carregar as estatísticas. Verifica as permissões da base de dados.</div>';return;}
      box.innerHTML=`<div class="stats-grid"><div class="stat-card"><b>${u.count||0}</b><span>Contas registadas</span></div><div class="stat-card"><b>${a.count||0}</b><span>Anúncios totais</span></div><div class="stat-card"><b>${p.count||0}</b><span>Anúncios aprovados</span></div><div class="stat-card"><b>${r.count||0}</b><span>Denúncias novas</span></div></div>`;return;
    }
    const tables={reports:"reports",ads:"ads",users:"profiles",audit:"admin_audit"};const table=tables[activeAdminTab];
    let q=db.from(table).select("*").order("created_at",{ascending:false}).limit(100);
    if(activeAdminTab==="ads")q=q.eq("status","pending");
    const {data,error}=await q;if(error){box.innerHTML=`<div class="form-error">${esc(error.message)}</div>`;return;}
    if(!data?.length){box.innerHTML='<div class="empty">Não existem registos nesta secção.</div>';return;}
    if(activeAdminTab==="reports"){box.innerHTML=`<table class="admin-table"><tr><th>Data</th><th>Motivo</th><th>Descrição</th><th>Estado</th><th>Acções</th></tr>${data.map(r=>`<tr><td>${new Date(r.created_at).toLocaleDateString("pt-AO")}</td><td>${esc(r.reason)}</td><td>${esc(r.details||"—")}</td><td>${esc(r.status)}</td><td><button class="btn btn-primary" data-report-status="${r.id}|reviewing">Analisar</button><button class="btn btn-danger" data-report-status="${r.id}|rejected">Rejeitar</button><button class="btn btn-primary" data-report-status="${r.id}|resolved">Resolver</button></td></tr>`).join("")}</table>`;
      box.querySelectorAll("[data-report-status]").forEach(b=>b.onclick=async()=>{const [id,status]=b.dataset.reportStatus.split("|");const r=await db.from("reports").update({status}).eq("id",id);if(r.error)toast(r.error.message);else loadAdminTab();});
    }else if(activeAdminTab==="ads"){box.innerHTML=`<table class="admin-table"><tr><th>Anúncio</th><th>Preço</th><th>Vendedor</th><th>Acções</th></tr>${data.map(a=>`<tr><td>${esc(a.title)}</td><td>${money(a.price)}</td><td>${esc(a.seller_id)}</td><td><button class="btn btn-primary" data-ad-action="${a.id}|approved">Aprovar</button><button class="btn btn-danger" data-ad-action="${a.id}|rejected">Rejeitar</button></td></tr>`).join("")}</table>`;
      box.querySelectorAll("[data-ad-action]").forEach(b=>b.onclick=async()=>{const [id,status]=b.dataset.adAction.split("|");const r=await db.from("ads").update({status}).eq("id",id);if(r.error)toast(r.error.message);else{toast("Estado do anúncio actualizado.");loadAdminTab();}});
    }else if(activeAdminTab==="users"){box.innerHTML=`<table class="admin-table"><tr><th>Email/ID</th><th>Nome</th><th>Função</th><th>Estado</th><th>Acção</th></tr>${data.map(u=>`<tr><td>${esc(u.id)}</td><td>${esc(u.display_name||"—")}</td><td>${esc(u.role)}</td><td>${esc(u.status)}</td><td><button class="btn ${u.status==="suspended"?"btn-primary":"btn-danger"}" data-user="${u.id}|${u.status==="suspended"?"active":"suspended"}">${u.status==="suspended"?"Reactivar":"Suspender"}</button></td></tr>`).join("")}</table>`;
      box.querySelectorAll("[data-user]").forEach(b=>b.onclick=async()=>{const [id,status]=b.dataset.user.split("|");const r=await db.from("profiles").update({status}).eq("id",id);if(r.error)toast(r.error.message);else loadAdminTab();});
    }else{box.innerHTML=`<table class="admin-table"><tr><th>Data</th><th>Administrador</th><th>Acção</th><th>Alvo</th></tr>${data.map(a=>`<tr><td>${new Date(a.created_at).toLocaleString("pt-AO")}</td><td>${esc(a.admin_id)}</td><td>${esc(a.action)}</td><td>${esc(a.target_id||"—")}</td></tr>`).join("")}</table>`;}
  }
  $("account-btn").onclick=accountModal;$("my-account-btn").onclick=accountModal;
  ["publish-btn","hero-publish","banner-publish"].forEach(id=>$(id).onclick=publishModal);
  $("search-form").onsubmit=e=>{e.preventDefault();loadAds();document.querySelector("#anuncios").scrollIntoView({behavior:"smooth"});};
  $("apply-filters").onclick=loadAds;
  $("year").textContent=new Date().getFullYear();
  fillSelects();
  if(db){db.auth.onAuthStateChange(()=>setTimeout(async()=>{await refreshUser();},0));refreshUser().then(loadAds);const shopId=new URLSearchParams(location.search).get("loja");if(shopId)setTimeout(()=>showShop(shopId),900);}
  else{authLabel();loadAds();}
  if("serviceWorker" in navigator && location.protocol==="https:")navigator.serviceWorker.register("/sw.js").catch(()=>{});
  // Entrada directa no painel: /admin. A autorização continua a ser verificada no servidor/RLS.
  if(location.pathname.replace(/\/$/,"")==="/admin"){setTimeout(async()=>{if(db){await refreshUser();if(profile?.role==="admin")adminPanel();else toast("Acesso reservado à administração.");}else toast("Configura o Supabase antes de entrar na administração.");},500);}
})();
