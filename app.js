"use strict";

/* ===== Utilidades ===== */
const $ = id => document.getElementById(id);
const KEY_HIST = "aprSolar.historico.v1";
const KEY_DRAFT = "aprSolar.rascunho.v1";

const CAMPOS = ["usina","local","atividade","data","horario","responsavel","equipe",
  "equipamento","outroEquipamento","circuito","tensao","geracao","condicao",
  "medidasAdicionais","pendencias","emergencia","observacoes"];

let estado = novoEstado();
let ultimoRelatorio = null;

function novoEstado() { return { sel:{}, pro:{}, ctl:{}, amb:{}, ver:{} }; }

function esc(t) {
  return String(t == null ? "" : t)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
function nl(t) { return esc(t).replace(/\n/g,"<br>"); }

function lerStore(chave, padrao) {
  try { const v = localStorage.getItem(chave); return v ? JSON.parse(v) : padrao; }
  catch (e) { return padrao; }
}
function gravarStore(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); return true; }
  catch (e) { return false; }
}
function dataBR(iso) {
  if (!iso) return "—";
  const p = iso.split("-");
  return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : iso;
}

/* ===== Biblioteca de dados ===== */
const AMBIENTAIS = [
  ["calor","Calor intenso / radiação solar / UV"],
  ["chuva","Chuva, umidade ou piso molhado"],
  ["tempestade","Risco de tempestade ou descargas atmosféricas na região"],
  ["vento","Vento forte / poeira"],
  ["vegetacao","Vegetação alta / presença de animais peçonhentos"],
  ["terreno","Terreno irregular, valas ou obstáculos"],
  ["altura","Trabalho em altura (estruturas, trackers, escadas)"],
  ["trafego","Circulação de veículos ou máquinas na área"],
  ["noite","Baixa iluminação / trabalho noturno"],
  ["isolado","Trabalho isolado ou sem sinal de comunicação"],
  ["incendio","Vegetação seca / risco de incêndio"]
];

const PERIGOS = [
  { id:"cc_choque", cat:"Elétricos – corrente contínua (CC)",
    nome:"Choque elétrico em circuito CC (módulos, strings, conectores, string box)",
    cons:"Choque elétrico, queimaduras, queda por reação involuntária.",
    ctl:["Tratar strings e módulos como energizados enquanto houver luz","Seguir o procedimento formal de seccionamento, bloqueio e etiquetagem","Verificar ausência de tensão com instrumento adequado à categoria e tensão","Não desconectar conectores CC sob carga","Usar ferramentas isoladas e luvas isolantes compatíveis com a tensão","Inspecionar visualmente cabos e conectores antes do contato"] },
  { id:"arco_cc", cat:"Elétricos – corrente contínua (CC)",
    nome:"Arco elétrico em circuito CC",
    cons:"Queimaduras graves, projeção de material, lesões oculares e auditivas.",
    ctl:["Não abrir, desconectar ou manobrar sob carga","Avaliar energia incidente e definir vestimenta/EPI adequados","Respeitar distâncias e limites de aproximação do procedimento","Manobrar apenas com dispositivos e sequência previstos","Sinalizar e isolar a área de trabalho"] },
  { id:"modulo_danificado", cat:"Elétricos – corrente contínua (CC)",
    nome:"Módulo, cabo ou conector danificado (vidro quebrado, isolação comprometida)",
    cons:"Choque, arco, cortes; módulo quebrado pode continuar gerando tensão.",
    ctl:["Isolar e sinalizar o ponto danificado","Tratar o módulo danificado como energizado","Evitar contato com água ou partes úmidas","Usar EPIs contra corte e perfuração","Registrar e comunicar para correção conforme procedimento"] },
  { id:"ca_choque", cat:"Elétricos – corrente alternada (CA) e inversores",
    nome:"Choque elétrico em circuito CA (inversor, QGBT, quadros auxiliares)",
    cons:"Choque elétrico, queimaduras, parada cardiorrespiratória.",
    ctl:["Seguir o procedimento de desenergização e bloqueio","Verificar ausência de tensão antes do contato (testar o instrumento antes e depois)","Confirmar profissionais habilitados e autorizados (NR-10)","Usar EPI e ferramentas isoladas adequadas","Manter painéis fechados quando não houver necessidade de abertura"] },
  { id:"cap_inversor", cat:"Elétricos – corrente alternada (CA) e inversores",
    nome:"Energia armazenada em inversores e capacitores",
    cons:"Choque elétrico mesmo após desligamento aparente.",
    ctl:["Aguardar o tempo de descarga indicado pelo fabricante","Verificar ausência de tensão nos terminais CC e CA","Seguir manual e procedimento específico do equipamento"] },
  { id:"retorno", cat:"Elétricos – corrente alternada (CA) e inversores",
    nome:"Retorno de tensão ou fontes alternativas (alimentação auxiliar, baterias, gerador, backfeed)",
    cons:"Energização inesperada durante a intervenção.",
    ctl:["Identificar todas as fontes e possibilidades de retorno","Aplicar bloqueio e etiquetagem em todas as fontes","Verificar ausência de tensão e, quando exigido, aterrar temporariamente","Comunicar e controlar chaves e travas por responsável"] },
  { id:"mt", cat:"Média / alta tensão e subestação",
    nome:"Média e alta tensão (cabines, transformadores, subestação)",
    cons:"Choque, arco elétrico, queimaduras graves, óbito.",
    ctl:["Acesso somente com autorização e profissional habilitado","Respeitar distâncias de segurança e sinalização","Aplicar procedimento de desenergização, aterramento temporário e liberação","Utilizar EPI/EPC e equipamentos de manobra testados e dentro da validade","Seguir procedimento específico para SEP, quando aplicável"] },
  { id:"arco_ca", cat:"Média / alta tensão e subestação",
    nome:"Arco elétrico em painéis CA/MT",
    cons:"Queimaduras graves, projeção de partes, pressão e ruído.",
    ctl:["Avaliar nível de energia incidente e definir vestimenta adequada","Preferir manobra remota ou à distância quando disponível","Manter portas fechadas durante manobras sempre que possível","Limitar o número de pessoas na área de risco"] },
  { id:"inducao", cat:"Média / alta tensão e subestação",
    nome:"Tensão induzida, potencial de passo e de toque",
    cons:"Choque elétrico mesmo sem contato direto com parte energizada.",
    ctl:["Verificar equipotencialização e aterramento","Aplicar aterramento temporário conforme procedimento","Evitar permanência desnecessária em áreas de risco"] },
  { id:"termografia", cat:"Inspeção e medições",
    nome:"Inspeção termográfica / medições próximas a partes energizadas",
    cons:"Choque ou arco por aproximação indevida ou abertura de painéis.",
    ctl:["Definir distâncias e quem pode abrir painéis","Usar EPI adequado ao risco de arco","Não tocar em partes sem verificação","Manter acompanhamento por segunda pessoa quando exigido"] },
  { id:"incendio_el", cat:"Incêndio e explosão",
    nome:"Aquecimento, falha de isolação e incêndio em equipamento elétrico",
    cons:"Queimaduras, fumaça, danos materiais e propagação de fogo.",
    ctl:["Verificar extintores adequados e acessíveis","Conhecer rotas de fuga e ponto de encontro","Inspecionar pontos quentes, conexões e sinais de deterioração","Acionar o plano de emergência em caso de anormalidade"] },
  { id:"bess", cat:"Incêndio e explosão",
    nome:"Sistema de armazenamento em baterias (se aplicável)",
    cons:"Choque, incêndio, emissão de gases, contato com eletrólito.",
    ctl:["Seguir procedimento e manual específicos do fabricante","Verificar ventilação, alarmes e detecção","Usar EPI conforme ficha técnica","Definir plano de emergência específico"] },
  { id:"veg_incendio", cat:"Incêndio e explosão",
    nome:"Incêndio em vegetação",
    cons:"Queimaduras, inalação de fumaça, danos ao empreendimento.",
    ctl:["Controlar fontes de ignição e trabalhos a quente","Manter área limpa e acessos desobstruídos","Dispor de meios de combate e comunicação"] },
  { id:"calor", cat:"Ambientais e físicos",
    nome:"Calor e radiação solar",
    cons:"Estresse térmico, desidratação, insolação, queimaduras solares.",
    ctl:["Hidratação frequente e pausas em local sombreado","Protetor solar, vestimenta e proteção adequada","Escalonar atividades para horários mais amenos quando possível","Monitorar sintomas e definir resposta ao estresse térmico"] },
  { id:"raios", cat:"Ambientais e físicos",
    nome:"Descargas atmosféricas",
    cons:"Choque, queimaduras, óbito.",
    ctl:["Acompanhar alertas meteorológicos e o procedimento da usina","Suspender atividades ao atingir o critério de suspensão","Definir abrigo seguro e regra de retomada"] },
  { id:"animais", cat:"Ambientais e físicos",
    nome:"Animais peçonhentos e insetos",
    cons:"Picadas, reações alérgicas, envenenamento.",
    ctl:["Usar botina, perneira e luvas adequadas","Inspecionar o local antes de iniciar","Evitar colocar mãos em locais não visíveis","Conhecer o procedimento de primeiros socorros e atendimento"] },
  { id:"queda", cat:"Mecânicos e operacionais",
    nome:"Quedas, escorregões e tropeços (inclusive em altura)",
    cons:"Fraturas, contusões, lesões graves.",
    ctl:["Verificar piso, terreno e obstáculos","Aplicar os requisitos da NR-35 quando houver trabalho em altura","Usar calçado adequado e manter áreas organizadas","Atenção especial a superfícies molhadas e módulos escorregadios"] },
  { id:"agua_el", cat:"Mecânicos e operacionais",
    nome:"Limpeza com água próxima a instalações elétricas",
    cons:"Choque, falha de equipamento, escorregamento.",
    ctl:["Definir método de limpeza aprovado e áreas permitidas","Evitar jatos direcionados a equipamentos elétricos","Verificar conexões e módulos danificados antes da limpeza"] },
  { id:"trafego", cat:"Mecânicos e operacionais",
    nome:"Tráfego de veículos e máquinas",
    cons:"Atropelamento, colisão, esmagamento.",
    ctl:["Sinalizar e delimitar a área","Usar vestimenta de alta visibilidade","Definir rotas, velocidade e responsável pela movimentação","Garantir comunicação com operadores"] },
  { id:"ergonomia", cat:"Mecânicos e operacionais",
    nome:"Movimentação manual de cargas (módulos, peças) e bordas cortantes",
    cons:"Lesões musculoesqueléticas, cortes, esmagamento.",
    ctl:["Definir método e quantidade de pessoas por carga","Usar luvas e equipamentos de apoio","Evitar posturas inadequadas e rotações com carga"] },
  { id:"isolado", cat:"Mecânicos e operacionais",
    nome:"Trabalho isolado ou falha de comunicação",
    cons:"Atraso no socorro e agravamento de lesões.",
    ctl:["Definir rádio ou telefone e verificar cobertura","Estabelecer rotina de contato e responsável","Informar localização e horário previsto de retorno"] }
];

const VERIFICACOES = [
  "Procedimento, ordem de serviço e/ou permissão de trabalho emitidos e conferidos",
  "Equipe com treinamentos exigidos válidos (NR-10, SEP quando aplicável) e autorização",
  "Fontes de energia CA, CC, auxiliares e armazenamento identificadas",
  "Isolamento, bloqueio e etiquetagem aplicados conforme procedimento",
  "Ausência de tensão verificada com instrumento adequado (testado antes e depois)",
  "Aterramento temporário / equipotencialização aplicados quando exigidos",
  "EPIs, EPCs e ferramentas isoladas conferidos (validade, integridade, CA)",
  "Condições meteorológicas e risco de descargas verificados",
  "Medidas de hidratação, sombra e pausas definidas",
  "Sinalização e isolamento da área executados",
  "Comunicação, rota de emergência e resgate confirmados",
  "Requisitos de trabalho em altura (NR-35) verificados, quando aplicável"
];

const PROB = ["Selecione","1 – Muito improvável","2 – Improvável","3 – Possível","4 – Provável","5 – Quase certa"];
const SEV  = ["Selecione","1 – Leve","2 – Moderada","3 – Grave","4 – Muito grave","5 – Fatal / catastrófica"];

function nivel(p, s) {
  const v = p * s;
  if (v >= 16) return { cls:"critical", txt:"CRÍTICO", v };
  if (v >= 10) return { cls:"high", txt:"ALTO", v };
  if (v >= 5)  return { cls:"medium", txt:"MÉDIO", v };
  return { cls:"low", txt:"BAIXO", v };
}
function perigoPorId(id) { return PERIGOS.find(p => p.id === id); }
function selecionados() { return PERIGOS.filter(p => estado.sel[p.id]); }

/* ===== Navegação ===== */
function showPage(id) {
  document.querySelectorAll(".page").forEach(s => s.classList.add("hidden"));
  const alvo = $(id);
  if (alvo) alvo.classList.remove("hidden");
  document.querySelectorAll(".menu button").forEach(b =>
    b.classList.toggle("active", b.dataset.page === id));
  if (id === "historico") renderHistorico();
  window.scrollTo(0, 0);
}

/* ===== Renderização ===== */
function renderAmbientais() {
  $("ambientais").innerHTML = AMBIENTAIS.map(a =>
    `<div class="hazard"><label><input type="checkbox" data-amb="${a[0]}" ${estado.amb[a[0]] ? "checked" : ""}> ${esc(a[1])}</label></div>`
  ).join("");
}

function renderPerigos() {
  let cat = "", html = "";
  PERIGOS.forEach(p => {
    if (p.cat !== cat) { cat = p.cat; html += `<div class="cat">${esc(cat)}</div>`; }
    html += `<div class="hazard"><label><input type="checkbox" data-per="${p.id}" ${estado.sel[p.id] ? "checked" : ""}>
      <span><span class="hazard-title">${esc(p.nome)}</span><small>${esc(p.cons)}</small></span></label></div>`;
  });
  $("perigos").innerHTML = html;
}

function opcoes(lista, atual) {
  return lista.map((t, i) =>
    `<option value="${i === 0 ? "" : i}" ${String(atual || "") === (i === 0 ? "" : String(i)) ? "selected" : ""}>${esc(t)}</option>`
  ).join("");
}

function renderAvaliacoes() {
  const sel = selecionados();
  if (!sel.length) {
    $("avaliacoes").innerHTML = `<p class="small">Selecione perigos na etapa 3 para avaliá-los.</p>`;
    return;
  }
  $("avaliacoes").innerHTML = sel.map(p => {
    const v = estado.pro[p.id] || {};
    return `<div class="hazard"><div class="hazard-title">${esc(p.nome)}</div>
      <div class="grid2">
        <div><label>Probabilidade</label><select data-p="${p.id}">${opcoes(PROB, v.p)}</select></div>
        <div><label>Severidade</label><select data-s="${p.id}">${opcoes(SEV, v.s)}</select></div>
      </div><div class="risk pending" id="nv_${p.id}"></div></div>`;
  }).join("");
  sel.forEach(p => atualizarNivel(p.id));
}

function atualizarNivel(id) {
  const el = $("nv_" + id);
  if (!el) return;
  const v = estado.pro[id] || {};
  if (!v.p || !v.s) { el.className = "risk pending"; el.textContent = "Defina probabilidade e severidade."; return; }
  const n = nivel(+v.p, +v.s);
  el.className = "risk " + n.cls;
  el.textContent = "Risco " + n.txt + " (" + v.p + " × " + v.s + " = " + n.v + ")";
}

function renderControles() {
  const sel = selecionados();
  if (!sel.length) {
    $("controles").innerHTML = `<p class="small">Selecione perigos na etapa 3 para ver as medidas sugeridas.</p>`;
    return;
  }
  $("controles").innerHTML = sel.map(p => {
    const marc = estado.ctl[p.id] || [];
    return `<div class="hazard"><div class="hazard-title">${esc(p.nome)}</div>` +
      p.ctl.map((c, i) =>
        `<label><input type="checkbox" data-ctl="${p.id}:${i}" ${marc.includes(i) ? "checked" : ""}> ${esc(c)}</label>`
      ).join("") + `</div>`;
  }).join("");
}

function renderVerificacoes() {
  $("verificacoes").innerHTML = VERIFICACOES.map((t, i) => {
    const v = estado.ver[i] || "";
    return `<div class="hazard"><div class="hazard-title">${esc(t)}</div>
      <select data-ver="${i}">
        <option value="" ${v === "" ? "selected" : ""}>Selecione</option>
        <option ${v === "Sim" ? "selected" : ""}>Sim</option>
        <option ${v === "Não" ? "selected" : ""}>Não</option>
        <option ${v === "N/A" ? "selected" : ""}>N/A</option>
      </select></div>`;
  }).join("");
}

function renderBiblioteca() {
  let cat = "", html = "";
  PERIGOS.forEach(p => {
    if (p.cat !== cat) { cat = p.cat; html += `<div class="cat">${esc(cat)}</div>`; }
    html += `<div class="hazard"><div class="hazard-title">${esc(p.nome)}</div>
      <small><strong>Consequência:</strong> ${esc(p.cons)}</small>
      <ul>${p.ctl.map(c => `<li>${esc(c)}</li>`).join("")}</ul></div>`;
  });
  $("listaBiblioteca").innerHTML = html;
}

function renderDependentes() { renderAvaliacoes(); renderControles(); }

/* ===== Coleta e aplicação ===== */
function coletar() {
  const campos = {};
  CAMPOS.forEach(id => { campos[id] = $(id).value; });
  return JSON.parse(JSON.stringify({ campos, estado }));
}

function aplicar(dados) {
  CAMPOS.forEach(id => { if (dados.campos && dados.campos[id] != null) $(id).value = dados.campos[id]; });
  estado = Object.assign(novoEstado(), dados.estado || {});
  renderAmbientais(); renderPerigos(); renderDependentes(); renderVerificacoes();
}

function salvarRascunho() { gravarStore(KEY_DRAFT, coletar()); }

function novaAPR() {
  if (!confirm("Limpar todo o formulário atual?")) return;
  CAMPOS.forEach(id => {
    const el = $(id);
    el.value = el.tagName === "SELECT" ? el.options[0].value || el.options[0].text : "";
  });
  estado = novoEstado();
  $("data").value = new Date().toISOString().slice(0, 10);
  $("relatorio").classList.add("hidden");
  renderAmbientais(); renderPerigos(); renderDependentes(); renderVerificacoes();
  salvarRascunho();
  window.scrollTo(0, 0);
}

/* ===== Relatório ===== */
function montarRelatorio(d) {
  const c = d.campos, e = d.estado;
  const sel = PERIGOS.filter(p => e.sel[p.id]);
  const equip = c.equipamento === "Outro" && c.outroEquipamento ? c.outroEquipamento : c.equipamento;

  const alertas = [];
  const cc = /CC|contínua/i.test(c.circuito);
  if (cc && (c.geracao === "Não verificada" || c.geracao === "Condição desconhecida" || c.geracao === "Expostos à luz / gerando"))
    alertas.push("Circuito CC com condição de geração não confirmada ou com módulos expostos à luz: tratar como energizado.");
  if (c.condicao !== "Desenergizada e isolada conforme procedimento" &&
      /inversor|quadro|transformador|subesta|cabine|string|conector|caixa/i.test(equip))
    alertas.push("A instalação não está registrada como desenergizada e isolada. Não iniciar intervenção sem confirmação em campo.");
  if (c.circuito === "Média / alta tensão" || /subesta|cabine|transformador/i.test(equip))
    alertas.push("Atividade em média/alta tensão: exige procedimento específico, autorização e profissionais habilitados.");

  const linhas = sel.map(p => {
    const v = e.pro[p.id] || {};
    const n = v.p && v.s ? nivel(+v.p, +v.s) : null;
    if (n && (n.cls === "high" || n.cls === "critical"))
      alertas.push(`Risco ${n.txt} em “${p.nome}”: medidas adicionais e validação do responsável antes do início.`);
    const marc = (e.ctl[p.id] || []).map(i => p.ctl[i]).filter(Boolean);
    return `<tr><td>${esc(p.nome)}<br><small>${esc(p.cons)}</small></td>
      <td>${n ? esc(v.p + " × " + v.s + " = " + n.v) : "—"}</td>
      <td>${n ? `<span class="risk ${n.cls}" style="display:inline-block;margin:0;padding:4px 8px">${n.txt}</span>` : "Não avaliado"}</td>
      <td>${marc.length ? "<ul>" + marc.map(m => `<li>${esc(m)}</li>`).join("") + "</ul>" : "Nenhuma medida marcada"}</td></tr>`;
  }).join("");

  const pend = [];
  sel.forEach(p => {
    const v = e.pro[p.id] || {};
    if (!v.p || !v.s) pend.push(`Risco não avaliado: ${p.nome}`);
    if (!(e.ctl[p.id] || []).length) pend.push(`Sem medida de controle marcada: ${p.nome}`);
  });
  VERIFICACOES.forEach((t, i) => {
    const v = e.ver[i];
    if (v === "Não") pend.push(`Verificação não atendida: ${t}`);
    else if (!v) pend.push(`Verificação não respondida: ${t}`);
  });
  if (!sel.length) pend.push("Nenhum perigo foi selecionado.");

  const amb = AMBIENTAIS.filter(a => e.amb[a[0]]).map(a => a[1]);

  const verHtml = VERIFICACOES.map((t, i) =>
    `<tr><td>${esc(t)}</td><td>${esc(e.ver[i] || "Não respondida")}</td></tr>`).join("");

  return `
  <h2>Análise Preliminar de Risco – Parque Solar</h2>
  <p class="small">Emitida em ${new Date().toLocaleString("pt-BR")}</p>
  ${alertas.length ? `<div class="notice danger-notice print-ok"><strong>Alertas</strong><ul>${[...new Set(alertas)].map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
  <h3>1. Identificação</h3>
  <table>
    <tr><th>Usina</th><td>${esc(c.usina) || "—"}</td><th>Local</th><td>${esc(c.local) || "—"}</td></tr>
    <tr><th>Data</th><td>${dataBR(c.data)} ${esc(c.horario)}</td><th>Responsável</th><td>${esc(c.responsavel) || "—"}</td></tr>
    <tr><th>Equipamento</th><td>${esc(equip)}</td><th>Circuito</th><td>${esc(c.circuito)}</td></tr>
    <tr><th>Tensão</th><td>${esc(c.tensao) || "—"}</td><th>Módulos</th><td>${esc(c.geracao)}</td></tr>
    <tr><th>Instalação</th><td colspan="3">${esc(c.condicao)}</td></tr>
    <tr><th>Atividade</th><td colspan="3">${nl(c.atividade) || "—"}</td></tr>
    <tr><th>Equipe</th><td colspan="3">${nl(c.equipe) || "—"}</td></tr>
  </table>
  <h3>2. Condições ambientais</h3>
  ${amb.length ? "<ul>" + amb.map(a => `<li>${esc(a)}</li>`).join("") + "</ul>" : "<p>Nenhuma condição marcada.</p>"}
  <h3>3. Perigos, riscos e controles</h3>
  ${sel.length ? `<table><tr><th>Perigo</th><th>P × S</th><th>Nível</th><th>Medidas de controle</th></tr>${linhas}</table>` : "<p>Nenhum perigo selecionado.</p>"}
  <h3>4. Verificações</h3>
  <table><tr><th>Item</th><th>Resultado</th></tr>${verHtml}</table>
  <h3>5. Pendências</h3>
  ${pend.length || c.pendencias ? "<ul>" + pend.map(p => `<li>${esc(p)}</li>`).join("") + (c.pendencias ? `<li>${nl(c.pendencias)}</li>` : "") + "</ul>" : "<p>Nenhuma pendência registrada.</p>"}
  <h3>6. Medidas adicionais, emergência e observações</h3>
  <p><strong>Medidas adicionais:</strong><br>${nl(c.medidasAdicionais) || "—"}</p>
  <p><strong>Plano de emergência / resgate:</strong><br>${nl(c.emergencia) || "—"}</p>
  <p><strong>Observações:</strong><br>${nl(c.observacoes) || "—"}</p>
  <h3>7. Validação</h3>
  <p class="small">Este relatório é um registro de apoio. A classificação de risco, as medidas e a liberação do serviço devem ser validadas por profissional competente, conforme o PGR, os procedimentos da empresa e as NRs aplicáveis.</p>
  <div class="sign">Responsável pela análise: ${esc(c.responsavel) || "______________________"}</div>
  <div class="sign">Validação / liberação (nome, função, assinatura, data)</div>
  <div class="sign">Ciência da equipe (assinaturas)</div>`;
}

function gerarAPR() {
  const dados = coletar();
  ultimoRelatorio = dados;
  $("conteudoRelatorio").innerHTML = montarRelatorio(dados);
  $("relatorio").classList.remove("hidden");
  $("relatorio").scrollIntoView({ behavior: "smooth" });
}

/* ===== Histórico ===== */
function salvarAPR() {
  const dados = ultimoRelatorio || coletar();
  if (!dados.campos.usina && !dados.campos.atividade) {
    alert("Preencha ao menos a usina ou a atividade antes de salvar.");
    return;
  }
  const lista = lerStore(KEY_HIST, []);
  lista.unshift({ id: Date.now(), salvoEm: new Date().toISOString(), dados });
  if (gravarStore(KEY_HIST, lista)) alert("APR salva no histórico deste aparelho.");
  else alert("Não foi possível salvar. O armazenamento do aparelho pode estar cheio ou bloqueado.");
}

function renderHistorico() {
  const lista = lerStore(KEY_HIST, []);
  if (!lista.length) { $("listaHistorico").innerHTML = "<p>Nenhuma APR salva.</p>"; return; }
  $("listaHistorico").innerHTML = lista.map(r => {
    const c = r.dados.campos;
    return `<div class="hist"><div class="hazard-title">${esc(c.usina || "Sem usina")} – ${esc(c.local || "sem local")}</div>
      <small>${dataBR(c.data)} • ${esc((c.atividade || "").slice(0, 90))}</small>
      <div class="row"><button class="small" data-abrir="${r.id}">Abrir</button>
      <button class="small danger" data-del="${r.id}">Excluir</button></div></div>`;
  }).join("");
}

function exportarDados() {
  const lista = lerStore(KEY_HIST, []);
  const blob = new Blob([JSON.stringify(lista, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "backup-apr-solar-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function apagarHistorico() {
  if (!confirm("Apagar TODO o histórico deste aparelho? Exporte um backup antes.")) return;
  gravarStore(KEY_HIST, []);
  renderHistorico();
}

/* ===== Eventos ===== */
document.addEventListener("change", ev => {
  const t = ev.target, d = t.dataset || {};
  if (d.amb) estado.amb[d.amb] = t.checked;
  else if (d.per) {
    estado.sel[d.per] = t.checked;
    if (!t.checked) { delete estado.pro[d.per]; delete estado.ctl[d.per]; }
    renderDependentes();
  }
  else if (d.p || d.s) {
    const id = d.p || d.s;
    estado.pro[id] = estado.pro[id] || {};
    estado.pro[id][d.p ? "p" : "s"] = t.value;
    atualizarNivel(id);
  }
  else if (d.ctl) {
    const [id, i] = d.ctl.split(":");
    const arr = estado.ctl[id] || [];
    const n = +i, pos = arr.indexOf(n);
    if (t.checked && pos < 0) arr.push(n);
    if (!t.checked && pos >= 0) arr.splice(pos, 1);
    estado.ctl[id] = arr;
  }
  else if (d.ver != null && d.ver !== "") estado.ver[d.ver] = t.value;
  salvarRascunho();
});

document.addEventListener("input", ev => {
  if (CAMPOS.includes(ev.target.id)) salvarRascunho();
});

document.addEventListener("click", ev => {
  const t = ev.target;
  if (t.dataset && t.dataset.abrir) {
    const r = lerStore(KEY_HIST, []).find(x => String(x.id) === t.dataset.abrir);
    if (r) { aplicar(r.dados); showPage("apr"); gerarAPR(); }
  }
  if (t.dataset && t.dataset.del) {
    if (!confirm("Excluir esta APR do histórico?")) return;
    gravarStore(KEY_HIST, lerStore(KEY_HIST, []).filter(x => String(x.id) !== t.dataset.del));
    renderHistorico();
  }
});

$("importarArquivo").addEventListener("change", ev => {
  const arq = ev.target.files[0];
  if (!arq) return;
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const novos = JSON.parse(fr.result);
      if (!Array.isArray(novos)) throw new Error("formato");
      const atual = lerStore(KEY_HIST, []);
      const ids = new Set(atual.map(x => x.id));
      const validos = novos.filter(x => x && x.id && x.dados && x.dados.campos && !ids.has(x.id));
      gravarStore(KEY_HIST, atual.concat(validos));
      renderHistorico();
      alert(validos.length + " APR(s) importada(s).");
    } catch (e) { alert("Arquivo de backup inválido."); }
    ev.target.value = "";
  };
  fr.readAsText(arq);
});

function atualizarConexao() {
  $("connection").textContent = navigator.onLine
    ? "Conectado – dados locais disponíveis"
    : "Modo offline – aplicativo disponível";
}
window.addEventListener("online", atualizarConexao);
window.addEventListener("offline", atualizarConexao);

/* ===== Inicialização ===== */
function iniciar() {
  renderBiblioteca();
  const rasc = lerStore(KEY_DRAFT, null);
  if (rasc && rasc.campos) aplicar(rasc);
  else { renderAmbientais(); renderPerigos(); renderDependentes(); renderVerificacoes(); }
  if (!$("data").value) $("data").value = new Date().toISOString().slice(0, 10);
  atualizarConexao();
  showPage("apr");
}
iniciar();
