/* SP Finance - schermate e navigazione */
(function () {
  'use strict';
  const SP = window.SP;
  const VERSIONE = '1.0';
  const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  const MESI3 = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
  const $ = (s) => document.querySelector(s);

  // ---------- formati ----------
  // formato italiano con separatore delle migliaia sempre presente (1.600 e non 1600)
  const fmt = (x, dec) => {
    const neg = x < 0; const t = Math.abs(x).toFixed(dec).split('.');
    t[0] = t[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + t[0] + (dec ? ',' + t[1] : '');
  };
  const nf2 = { format: (x) => fmt(x, 2) }, nf0 = { format: (x) => fmt(x, 0) }, nf1 = { format: (x) => fmt(x, 1) };
  const meno = (s) => s.replace('-', '−');
  const z = (v) => (v === 0 ? 0 : v);
  const e2 = (x) => meno(nf2.format(z(SP.r2(x))));
  const e0 = (x) => meno(nf0.format(z(Math.round(x))));
  const num = (s) => { s = String(s == null ? '' : s).trim().replace(/\s/g, ''); if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); const v = parseFloat(s); return isNaN(v) ? 0 : v; };
  const s0 = (x) => (Math.round(x) > 0 ? '+' : '') + e0(x);
  const s2 = (x) => (SP.r2(x) > 0 ? '+' : '') + e2(x);
  const gm = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const gma = (iso) => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
  const dataOra = (iso) => { if (!iso) return '—'; const d = new Date(iso); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = encodeURIComponent;

  // ---------- icone ----------
  const ic = (d, w) => '<svg width="' + (w || 20) + '" height="' + (w || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const IC = {
    cerca: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    patr: 'M3 10l9-6 9 6M5 10v9M19 10v9M9 10v9M15 10v9M3 21h18',
    bilancia: 'M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z',
    sync: 'M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5',
    storico: 'M12 8v4l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    backup: 'M4 7c0-2 4-3 8-3s8 1 8 3-4 3-8 3-8-1-8-3zM4 7v10c0 2 4 3 8 3s8-1 8-3V7M4 12c0 2 4 3 8 3s8-1 8-3',
    lista: 'M4 5h16M4 12h16M4 19h10',
    carta: 'M3 7h18v12H3zM3 11h18',
    stella: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5',
    ok: 'M5 12l5 5L20 7'
  };

  // ---------- stato dell'interfaccia ----------
  const UI = {
    mese: null, movMese: 0, movFiltro: 'tutti', movQuery: '', movFiltri: { conto: '', conto2: '', pagamento: '', min: '', max: '' }, movApri: false, movLimite: 150,
    cePeriodo: 'mese', ceConfronto: 'budget', ceLivello: 'conto', ceVoce: '', zeri: false,
    form: null, formErr: '', apri: {}, va: { descrizione: '', importo: '', mese: '', categoria: '', rate: '1', tan: '0', rendimento: '0', orizzonte: '1' }, prefEdit: -1
  };
  function meseDefault() {
    const st = SP.state();
    const oggi = new Date();
    if (st.snapshot && st.snapshot.anno !== oggi.getFullYear()) return 12;
    return oggi.getMonth() + 1;
  }

  // ---------- componenti ----------
  function header(o) {
    let h = '<header class="hdr">';
    if (o.back) h += '<a class="back" href="' + o.back + '">‹ ' + esc(o.backLabel || 'Indietro') + '</a>';
    h += '<div class="hdr-row"><div>';
    if (o.kick) h += '<div class="kick">' + esc(o.kick) + '</div>';
    h += '<h1>' + esc(o.title) + '</h1></div>' + (o.right || '') + '</div></header>';
    return h;
  }
  function selMese(valore, conTutti, azione) {
    const anno = SP.state().snapshot ? SP.state().snapshot.anno : new Date().getFullYear();
    let opts = conTutti ? '<option value="0"' + (valore === 0 ? ' selected' : '') + '>Tutti i mesi</option>' : '';
    MESI.forEach((m, i) => { opts += '<option value="' + (i + 1) + '"' + (valore === i + 1 ? ' selected' : '') + '>' + m + ' ' + anno + '</option>'; });
    const lab = valore === 0 ? 'Tutti' : MESI3[valore - 1] + ' ' + anno;
    return '<label class="hbtn">' + lab + ' ▾<select data-change="' + azione + '" aria-label="Mese">' + opts + '</select></label>';
  }
  function tag(stato) {
    return {
      exp: '<span class="tag t-exp">DA ESPORTARE</span>', esp: '<span class="tag t-esp">ESPORTATO</span>',
      inx: '<span class="tag t-inx">IN EXCEL</span>', xls: '<span class="tag t-xls">EXCEL</span>'
    }[stato] || '';
  }
  function rigaMov(m, conId) {
    const imp = SP.importoNetto(m);
    const sotto = esc(m.conto2 || '—') + ' · ' + esc(m.pagamento || '') + (conId ? ' · <span class="n">' + m.id + '</span>' : '');
    return '<a class="mrow" href="#/movimento/' + m.id + '"><span class="c1 n">' + gm(m.data) + '</span><div><div class="t1">' + esc(m.conto) + '</div><div class="t2">' + sotto + '</div></div>' +
      '<div class="imp"><div class="n' + (imp > 0 ? ' up' : '') + '">' + s2(imp) + '</div>' + tag(m.stato) + '</div></a>';
  }
  function vuotoSnapshot() {
    return '<div class="card empty"><b style="color:var(--text)">Nessuno snapshot importato</b><br>Esporta lo snapshot da SP Finance con la macro EsportaSnapshot e importalo qui per vedere conti, budget e patrimonio.<div style="margin-top:12px"><a class="btn pri" href="#/sync">Importa snapshot</a></div></div>';
  }
  function stripSnapshot() {
    const st = SP.state();
    if (!st.snapshot) return '';
    const q = SP.quadratura();
    const d = st.snapshot.generato || '';
    return '<a class="strip" href="#/sync"><span>Snapshot Excel ' + esc(gma(d.slice(0, 10))) + ' ' + esc(d.slice(11, 16)) + '</span>' +
      (q.ok ? '<span class="ok">Quadratura OK ›</span>' : '<span class="ko">Quadratura: ' + q.diff.length + (q.diff.length === 1 ? ' differenza' : ' differenze') + ' ›</span>') + '</a>';
  }

  // ---------- RIEPILOGO ----------
  function vRiepilogo() {
    const st = SP.state();
    let h = header({ kick: 'SP Finance · contabilità personale', title: 'Riepilogo', right: st.snapshot ? selMese(UI.mese, false, 'mese') : '' });
    h += stripSnapshot();
    h += '<main class="view">';
    if (!st.snapshot) return h + vuotoSnapshot() + '</main>';
    const k = SP.indicatori(UI.mese, UI.mese);
    const nExp = SP.daEsportare().length, nAnn = SP.annullatiDaInviare().length;
    const dR = k.ricavi - k.ricaviBud, dC = Math.abs(k.costi) - Math.abs(k.costiBud), dRis = k.risultato - k.risultatoBud;
    const fr = (d, buono) => '<div class="kpi-d d n ' + (buono ? 'up' : 'down') + '">' + (d >= 0 ? '▲ ' : '▼ ') + e2(Math.abs(d)) + ' € vs budget</div>';
    const primo = SP.daEsportare().map((m) => m.data).sort()[0];
    h += '<div class="kpis">' +
      '<div class="kpi" style="border-left-color:#2E8B4F"><div class="l">Ricavi</div><div class="v n">' + e2(k.ricavi) + ' €</div>' + fr(dR, dR >= 0) + '</div>' +
      '<div class="kpi" style="border-left-color:#C0392B"><div class="l">Costi</div><div class="v n">' + e2(Math.abs(k.costi)) + ' €</div>' + fr(dC, dC <= 0) + '</div>' +
      '<div class="kpi" style="border-left-color:#165CB0"><div class="l">Risultato</div><div class="v n">' + e2(k.risultato) + ' €</div>' + fr(dRis, dRis >= 0) + '</div>' +
      '<a class="kpi" href="#/sync" style="border-left-color:#E39A2D"><div class="l">Da esportare</div><div class="v n">' + nExp + ' mov.</div><div class="d" style="color:var(--orange);font-weight:600">' +
      (nExp ? 'dal ' + gm(primo) + ' · Esporta ›' : nAnn ? nAnn + ' annullati · Esporta ›' : 'Tutto esportato') + '</div></a></div>';
    const pc = k.costiBud ? Math.min(100, Math.round(Math.abs(k.costi) / Math.abs(k.costiBud) * 100)) : 0;
    const p = st.snapshot.patrimonio;
    h += '<div class="card pad"><div style="display:flex;justify-content:space-between;font-size:13px"><b>Budget costi di ' + MESI[UI.mese - 1].toLowerCase() + '</b><span class="n muted">' + e0(Math.abs(k.costi)) + ' / ' + e0(Math.abs(k.costiBud)) + ' €</span></div>' +
      (k.costiBud ? '<div class="bar" style="margin-top:8px"><i style="width:' + pc + '%;' + (pc >= 100 ? 'background:#C0392B' : '') + '"></i></div>' : '<div class="muted" style="font-size:12px;margin-top:6px">Nessun budget per questo mese nel file.</div>') +
      '<div class="n" style="display:flex;justify-content:space-between;margin-top:9px;font-size:12px;color:var(--text-2)"><span>Patrimonio netto <b style="color:var(--text)">' + e0(p.patrimonioNetto) + ' €</b></span>' +
      '<span>Fondo emergenza <b class="' + (p.fondoEmergenza.eccedenza >= 0 ? 'up' : 'down') + '">' + s0(p.fondoEmergenza.eccedenza) + ' €</b></span></div></div>';
    const ult = SP.movimenti().slice(0, 5);
    h += '<section class="card"><div class="sec-t" style="font-size:14px;letter-spacing:0;color:var(--text);text-transform:none">Ultimi movimenti<a href="#/movimenti">Vedi tutti</a></div>' +
      '<div class="mrow head"><span>Data</span><span>Conto / Conto 2</span><span>Importo</span></div>' + ult.map((m) => rigaMov(m, false)).join('') + '</section>';
    return h + '</main>';
  }

  // ---------- MOVIMENTI ----------
  function filtraMov() {
    const q = UI.movQuery.trim().toLowerCase();
    const f = UI.movFiltri;
    const min = f.min === '' ? NaN : num(f.min), max = f.max === '' ? NaN : num(f.max);
    return SP.movimenti().filter((m) => {
      if (UI.movMese && SP.meseDi(m.data) !== UI.movMese) return false;
      if (UI.movFiltro === 'exp' && !(m.stato === 'exp')) return false;
      if (UI.movFiltro === 'app' && !SP.isApp(m.id)) return false;
      if (UI.movFiltro === 'xls' && SP.isApp(m.id)) return false;
      if (f.conto && m.conto !== f.conto) return false;
      if (f.conto2 && m.conto2 !== f.conto2) return false;
      if (f.pagamento && m.pagamento !== f.pagamento) return false;
      const a = Math.abs(SP.importoNetto(m));
      if (!isNaN(min) && a < min) return false;
      if (!isNaN(max) && a > max) return false;
      if (q && (m.note + ' ' + m.conto + ' ' + m.conto2 + ' ' + m.pagamento + ' ' + m.id).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function vMovimenti() {
    let h = header({ kick: 'Registrazioni', title: 'Movimenti', right: selMese(UI.movMese, true, 'movMese') });
    h += '<main class="view">';
    const f = UI.movFiltri;
    const nF = ['conto', 'conto2', 'pagamento', 'min', 'max'].filter((k) => f[k]).length;
    h += '<div class="search"><label>' + ic(IC.cerca, 18) + '<input type="search" data-input="movQuery" value="' + esc(UI.movQuery) + '" placeholder="Cerca in note, conto, ID" enterkeyhint="search"></label>' +
      '<button class="btn" data-act="filtri">Filtri' + (nF ? ' (' + nF + ')' : '') + '</button></div>';
    if (UI.movApri) {
      const conti = SP.conti().map((c) => c.conto), sc = f.conto ? SP.sottoconti(f.conto) : [];
      const opt = (arr, v) => '<option value="">Tutti</option>' + arr.map((x) => '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
      h += '<div class="fsec"><div class="sec-t">Filtri<a href="#" data-act="filtriReset">Azzera</a></div>' +
        '<div class="f"><span>Conto</span><select class="fi" data-change="fConto">' + opt(conti, f.conto) + '</select></div>' +
        '<div class="f"><span>Conto 2</span><select class="fi" data-change="fConto2">' + opt(sc, f.conto2) + '</select></div>' +
        '<div class="f"><span>Pagamento</span><select class="fi" data-change="fPag">' + opt(SP.pagamenti(), f.pagamento) + '</select></div>' +
        '<div class="f"><span>Importo €</span><div class="grid2"><input class="fi n" inputmode="decimal" placeholder="da" data-input="fMin" value="' + esc(f.min) + '"><input class="fi n" inputmode="decimal" placeholder="a" data-input="fMax" value="' + esc(f.max) + '"></div></div></div>';
    }
    const base = SP.movimenti().filter((m) => !UI.movMese || SP.meseDi(m.data) === UI.movMese);
    const cnt = { tutti: base.length, exp: base.filter((m) => m.stato === 'exp').length, app: base.filter((m) => SP.isApp(m.id)).length, xls: base.filter((m) => !SP.isApp(m.id)).length };
    const chip = (k, l) => '<button class="chip' + (UI.movFiltro === k ? ' on' : '') + '" data-act="movFiltro" data-v="' + k + '">' + l + ' ' + cnt[k] + '</button>';
    h += '<div class="chips">' + chip('tutti', 'Tutti') + chip('exp', 'Da esportare') + chip('app', 'App') + chip('xls', 'Excel') + '</div>';
    const lista = filtraMov();
    if (!lista.length) return h + '<div class="card empty">Nessun movimento con questi criteri.</div></main>';
    let usc = 0, ent = 0;
    lista.forEach((m) => { ent += m.entrata || 0; usc += m.uscita || 0; });
    h += '<section class="card"><div class="mrow head"><span>Data</span><span>Conto / Conto 2 · ID</span><span>Importo</span></div>' +
      lista.slice(0, UI.movLimite).map((m) => rigaMov(m, true)).join('') +
      (lista.length > UI.movLimite ? '<button class="li" style="justify-content:center;color:var(--blue);font-weight:600" data-act="altri">Mostra altri ' + Math.min(150, lista.length - UI.movLimite) + '</button>' : '') +
      '<div class="mfoot n"><span class="muted">' + lista.length + ' movimenti</span><span>Uscite <b>' + e2(usc) + '</b> · Entrate <b class="up">' + e2(ent) + '</b></span></div></section>';
    return h + '</main>';
  }

  // ---------- DETTAGLIO MOVIMENTO ----------
  function vDettaglio(id) {
    const m = SP.trovaMov(id);
    if (!m) return header({ back: '#/movimenti', backLabel: 'Movimenti', title: 'Movimento' }) + '<main class="view"><div class="card empty">Movimento non trovato.</div></main>';
    const st = SP.state();
    const app = SP.isApp(m.id);
    let h = header({ back: '#/movimenti', backLabel: 'Movimenti', kick: 'Movimento · origine ' + (app ? 'app' : 'Excel'), title: 'ID ' + m.id });
    h += '<main class="view">';
    const imp = SP.importoNetto(m);
    h += '<div class="card pad" style="display:flex;justify-content:space-between;align-items:center"><div><div class="n" style="font-size:26px;font-weight:700">' + s2(imp) + ' €</div>' +
      '<div class="muted" style="font-size:13px;margin-top:2px">' + (imp >= 0 ? 'Entrata' : 'Uscita') + ' · ' + gma(m.data) + '</div></div>' + tag(m.stato) + '</div>';
    const asT = { A: 'A · anticipata da Alessia', S: 'S · anticipata da Simone' };
    h += '<div class="card"><div class="sec-t">Dati</div>' +
      '<div class="kv"><span>Pagamento</span><span>' + esc(m.pagamento) + '</span></div>' +
      '<div class="kv"><span>Conto</span><span>' + esc(m.conto) + '</span></div>' +
      '<div class="kv"><span>Conto 2</span><span>' + esc(m.conto2 || '—') + '</span></div>' +
      '<div class="kv"><span>A/S</span><span>' + esc(asT[m.as] || m.as || 'No') + '</span></div>' +
      '<div class="kv"><span>Auto A/S</span><span>' + esc(m.autoAS || 'No') + '</span></div>' +
      '<div class="kv"><span>Nota</span><span>' + esc(m.note || '—') + '</span></div></div>';
    if (app) {
      const esp = st.esportazioni.find((e) => e.ids.indexOf(m.id) >= 0);
      const passo = (fatto, testo, quando) => '<div class="kv"><span style="display:flex;gap:8px;align-items:center;color:' + (fatto ? 'var(--text)' : 'var(--text-2)') + '">' +
        (fatto ? '<span style="color:var(--green)">' + ic(IC.ok, 18) + '</span>' : '<span style="width:18px;height:18px;border:2px solid #9AA4B2;border-radius:9px;display:inline-block"></span>') + testo + '</span><span class="n muted" style="font-size:13px">' + quando + '</span></div>';
      h += '<div class="card"><div class="sec-t">Stato</div>' +
        passo(true, 'Inserito nell\'app', m.creato ? dataOra(m.creato) : '—') +
        passo(m.stato !== 'exp', 'Esportato in file Excel', esp ? dataOra(esp.data) : '—') +
        passo(m.stato === 'inx', 'Confermato dallo snapshot', m.stato === 'inx' && st.snapshot ? dataOra(st.snapshot.generato) : '—') + '</div>';
    }
    if (m.stato === 'exp') {
      h += '<div class="btns2"><a class="btn" href="#/modifica/' + m.id + '">Modifica</a><button class="btn danger" data-act="elimina" data-id="' + m.id + '">Elimina</button></div>' +
        '<p class="note">Modificabile ed eliminabile finché non è esportato. Se lo elimini, l\'ID viene annullato e comunicato a Excel con il prossimo file.</p>';
    } else if (m.stato === 'esp') {
      h += '<p class="note">Già esportato: per modificarlo annulla l\'esportazione da Sincronizza, se il file non è ancora stato importato in Excel.</p>';
    } else {
      h += '<p class="note">Movimento presente in Excel: in sola lettura. Per correggerlo o eliminarlo usa SP Finance (macro EliminaMovimento).</p>';
    }
    return h + '</main>';
  }

  // ---------- NUOVO / MODIFICA ----------
  function formIniziale(id) {
    if (id) {
      const m = SP.state().appMov.find((x) => x.id === id);
      if (m) return { id: id, tipo: m.entrata ? 'E' : 'U', importo: nf2.format(m.entrata || m.uscita), data: m.data, pagamento: m.pagamento, conto: m.conto, conto2: m.conto2, as: m.as || '', autoAS: m.autoAS || '', note: m.note || '' };
    }
    const pag = SP.pagamenti();
    return { id: null, tipo: 'U', importo: '', data: SP.oggiISO(), pagamento: pag[0] || '', conto: '', conto2: '', as: '', autoAS: '', note: '' };
  }
  function vForm(id) {
    const st = SP.state();
    if (!UI.form || (UI.form.id || null) !== (id || null)) { UI.form = formIniziale(id); UI.formErr = ''; }
    const F = UI.form;
    let h = '<header class="hdr"><div class="hdr-center"><a href="' + (id ? '#/movimento/' + id : '#/riepilogo') + '" data-act="annullaForm">Annulla</a><h1>' + (id ? 'Modifica movimento' : 'Nuovo movimento') + '</h1><span></span></div></header>';
    h += '<main class="view" style="gap:8px">';
    if (!st.snapshot) return h + vuotoSnapshot() + '</main>';
    const anno = SP.annoDi(F.data || SP.oggiISO());
    const idPrev = id && Math.floor(id / 10000) === anno ? id : SP.prossimoId(anno);
    const seg = (campo, opzioni) => '<div class="seg">' + opzioni.map((o) => '<button type="button" class="' + (F[campo] === o[0] ? 'on' : '') + '" data-act="seg" data-campo="' + campo + '" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
    const opt = (arr, v, vuoto) => (vuoto ? '<option value="">' + vuoto + '</option>' : '') + arr.map((x) => '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
    h += '<section class="fsec"><div class="sec-t">Dati del movimento<span class="x n">ID ' + (idPrev || '—') + '</span></div>' +
      '<div class="grid2" style="margin-top:8px">' + seg('tipo', [['U', 'Uscita'], ['E', 'Entrata']]) +
      '<input class="fi big n" inputmode="decimal" placeholder="0,00" data-input="fImporto" value="' + esc(F.importo) + '" aria-label="Importo in euro"></div>' +
      '<div class="f"><span>Data</span><input class="fi" type="date" data-input="fData" value="' + esc(F.data) + '"></div>' +
      '<div class="f"><span>Pagamento</span><select class="fi" data-change="fPagamento">' + opt(SP.pagamenti(), F.pagamento) + '</select></div></section>';
    const pref = st.preferiti.slice(0, 8);
    let favs = '';
    for (let i = 0; i < 8; i++) {
      const p = pref[i];
      if (p) favs += '<button type="button" class="fav' + (F.conto === p.conto && F.conto2 === p.conto2 ? ' on' : '') + '" data-act="fav" data-i="' + i + '">' + esc(p.conto2 || p.conto) + '<span>' + esc(p.conto) + '</span></button>';
      else favs += '<a class="fav empty" href="#/anagrafiche">Preferito libero<span>Aggiungi</span></a>';
    }
    const sc = F.conto ? SP.sottoconti(F.conto) : [];
    h += '<section class="fsec"><div class="sec-t">Classificazione<a href="#/anagrafiche">Modifica preferiti</a></div><div class="favs">' + favs + '</div>' +
      '<div class="f"><span>Conto</span><select class="fi" data-change="fConto">' + opt(SP.conti().map((c) => c.conto), F.conto, 'Scegli…') + '</select></div>' +
      '<div class="f"><span>Conto 2</span><select class="fi" data-change="fConto2"' + (sc.length ? '' : ' disabled') + '>' + opt(sc, F.conto2, sc.length ? 'Scegli…' : 'Nessun sottoconto') + '</select></div></section>';
    h += '<section class="fsec"><div class="sec-t">A/S e note</div><div class="grid2" style="margin-top:8px">' +
      '<div><div class="lab2">A/S (spesa al 50%)</div><div style="margin-top:4px">' + seg('as', [['', 'No'], ['A', 'A'], ['S', 'S']]) + '</div></div>' +
      '<div><div class="lab2">Auto A/S</div><div style="margin-top:4px">' + seg('autoAS', [['', 'No'], ['A', 'A'], ['S', 'S']]) + '</div></div></div>' +
      '<div class="f"><span>Nota</span><input class="fi" data-input="fNote" value="' + esc(F.note) + '" placeholder="Facoltativa"></div></section>';
    if (UI.formErr) h += '<div class="err">' + esc(UI.formErr) + '</div>';
    h += '<div class="btns2">' + (id ? '<a class="btn" href="#/movimento/' + id + '">Annulla</a>' : '<button class="btn" data-act="salva" data-nuovo="1">Salva e nuovo</button>') + '<button class="btn pri" data-act="salva">Salva</button></div>';
    return h + '</main>';
  }
  function salvaForm(eNuovo) {
    const F = UI.form;
    const imp = num(F.importo);
    UI.formErr = '';
    if (!(imp > 0)) UI.formErr = 'Inserisci un importo maggiore di zero.';
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(F.data)) UI.formErr = 'Inserisci la data.';
    else if (!F.pagamento) UI.formErr = 'Scegli il pagamento.';
    else if (!F.conto) UI.formErr = 'Scegli il conto.';
    else if (SP.sottoconti(F.conto).length && !F.conto2) UI.formErr = 'Scegli il Conto 2.';
    if (UI.formErr) { render(); return; }
    const dati = { data: F.data, pagamento: F.pagamento, conto: F.conto, conto2: F.conto2 || '', entrata: F.tipo === 'E' ? SP.r2(imp) : 0, uscita: F.tipo === 'U' ? SP.r2(imp) : 0, as: F.as, autoAS: F.autoAS, note: F.note.trim() };
    const m = SP.salvaMovimento(dati, F.id);
    if (!m) { UI.formErr = 'Impossibile salvare: numerazione app esaurita o movimento già esportato.'; render(); return; }
    toast('Salvato · ID ' + m.id);
    if (eNuovo) { const p = F.pagamento, d = F.data; UI.form = formIniziale(null); UI.form.pagamento = p; UI.form.data = d; render(); window.scrollTo(0, 0); }
    else { UI.form = null; location.hash = F.id ? '#/movimento/' + m.id : '#/movimenti'; }
  }

  // ---------- CONTO ECONOMICO ----------
  function periodo() {
    return UI.cePeriodo === 'anno' ? [1, UI.mese] : [UI.mese, UI.mese];
  }
  function confronto(r) {
    const [da, a] = periodo();
    if (UI.ceConfronto === 'prec' && UI.cePeriodo === 'mese') return UI.mese > 1 ? SP.somma(r.act, UI.mese - 1, UI.mese - 1) : 0;
    return SP.somma(r.bud, da, a);
  }
  function sezioni(righe) {
    // titolo di sezione prima di ogni blocco di gruppi
    const out = []; let blocco = [];
    righe.forEach((r) => {
      if (r.tipo === 'totale') {
        if (blocco.length) {
          const tit = r.calcolo === 'parziale' ? r.voce.replace(/^Totale\s+/i, '') : blocco[0].voce.replace(/\(.*\)/, '').trim();
          out.push({ tipo: 'sez', voce: tit });
          blocco.forEach((b) => out.push(b));
          blocco = [];
        }
        out.push(r);
      } else blocco.push(r);
    });
    blocco.forEach((b) => out.push(b));
    return out;
  }
  function vCE() {
    const st = SP.state();
    const livSel = '<label class="hbtn">' + (UI.ceLivello === 'conto' ? 'Conto' : 'Conto 2') + ' ▾<select data-change="ceLivello" aria-label="Livello"><option value="conto"' + (UI.ceLivello === 'conto' ? ' selected' : '') + '>Livello Conto</option><option value="conto2"' + (UI.ceLivello === 'conto2' ? ' selected' : '') + '>Livello Conto 2</option></select></label>';
    let h = header({ kick: 'Report · riclassificato ECO L.3', title: 'Conto economico', right: st.snapshot ? livSel : '' });
    if (!st.snapshot) return h + '<main class="view">' + vuotoSnapshot() + '</main>';
    const anno = st.snapshot.anno;
    let mesiOpt = MESI.map((m, i) => '<option value="' + (i + 1) + '"' + (UI.mese === i + 1 ? ' selected' : '') + '>' + m + '</option>').join('');
    const confOpt = '<option value="budget"' + (UI.ceConfronto === 'budget' ? ' selected' : '') + '>vs budget</option>' + (UI.cePeriodo === 'mese' ? '<option value="prec"' + (UI.ceConfronto === 'prec' ? ' selected' : '') + '>vs mese prec.</option>' : '');
    h += '<div class="strip" style="padding:8px 12px"><div class="ce-bar">' +
      '<label class="chip' + (UI.cePeriodo === 'mese' ? ' on' : '') + '" style="position:relative;display:inline-flex;align-items:center" data-act="cePeriodo" data-v="mese">' + MESI3[UI.mese - 1] + ' ' + anno + ' ▾<select data-change="mese" style="position:absolute;inset:0;opacity:0;font-size:16px" aria-label="Mese">' + mesiOpt + '</select></label>' +
      '<button class="chip' + (UI.cePeriodo === 'anno' ? ' on' : '') + '" data-act="cePeriodo" data-v="anno">Gen–' + MESI3[UI.mese - 1] + '</button></div>' +
      '<label class="chip" style="position:relative;display:inline-flex;align-items:center">' + (UI.ceConfronto === 'prec' && UI.cePeriodo === 'mese' ? 'vs mese prec.' : 'vs budget') + ' ▾<select data-change="ceConfronto" style="position:absolute;inset:0;opacity:0;font-size:16px" aria-label="Confronto">' + confOpt + '</select></label></div>';
    h += '<main class="view">';
    const righe = SP.modelloCE();
    const [da, a] = periodo();
    const colA = UI.cePeriodo === 'anno' ? 'Gen–' + MESI3[UI.mese - 1] : MESI3[UI.mese - 1];
    const colB = UI.ceConfronto === 'prec' && UI.cePeriodo === 'mese' ? (UI.mese > 1 ? MESI3[UI.mese - 2] : 'Prec.') : 'Budget';
    let maxD = 1;
    righe.forEach((r) => { if (r.tipo === 'gruppo') maxD = Math.max(maxD, Math.abs(SP.somma(r.act, da, a) - confronto(r))); });
    const dbar = (d) => '<span class="dbar"><i style="width:' + Math.max(2, Math.round(Math.abs(d) / maxD * 100)) + '%;background:' + (d >= 0 ? 'var(--green-bar)' : 'var(--red-bar)') + '"></i><b class="' + (Math.round(d) === 0 ? '' : d > 0 ? 'pos' : 'neg') + '">' + (Math.round(d) === 0 ? '0' : s0(d)) + '</b></span>';
    let nasc = 0;
    let t = '<section class="card ce"><div class="r head"><span>Voce</span><span>' + colA + '</span><span>' + colB + '</span><span>+/-</span></div>';
    const lista = sezioni(righe);
    const ultimoTot = righe.filter((r) => r.tipo === 'totale').slice(-1)[0];
    lista.forEach((r) => {
      if (r.tipo === 'sez') { t += '<div class="h">' + esc(r.voce) + '</div>'; return; }
      const va = SP.somma(r.act, da, a), vb = confronto(r), d = va - vb;
      if (r.tipo === 'gruppo') {
        if (!UI.zeri && Math.round(va) === 0 && Math.round(vb) === 0) { nasc++; return; }
        t += '<a class="r i" href="#/ce/' + enc(r.voce) + '"><span>' + esc(r.voce.replace(/(\S)\(/, '$1 (')) + ' ›</span><span>' + e0(va) + '</span><span>' + e0(vb) + '</span>' + dbar(d) + '</a>';
        if (UI.ceLivello === 'conto2') {
          r.voci.forEach((v) => {
            const xa = SP.somma(v.act, da, a), xb = confronto(v), xd = xa - xb;
            if (!UI.zeri && Math.round(xa) === 0 && Math.round(xb) === 0) return;
            t += '<div class="r v"><span>' + esc(v.voce) + '</span><span>' + e0(xa) + '</span><span>' + e0(xb) + '</span><span class="' + (Math.round(xd) === 0 ? '' : xd > 0 ? 'pos' : 'neg') + '">' + (Math.round(xd) === 0 ? '0' : s0(xd)) + '</span></div>';
          });
        }
      } else if (r.tipo === 'totale') {
        const cls = r === ultimoTot ? 'fin' : r.calcolo === 'cumulato' ? 'm' : 't';
        t += '<div class="r ' + cls + '"><span>' + esc(r.voce) + '</span><span>' + e0(va) + '</span><span>' + e0(vb) + '</span><span class="' + (cls === 'fin' ? '' : Math.round(d) === 0 ? '' : d > 0 ? 'pos' : 'neg') + '">' + (Math.round(d) === 0 ? '0' : s0(d)) + '</span></div>';
      }
    });
    t += '</section>';
    h += t;
    if (UI.zeri || nasc) h += '<button class="btn block" data-act="zeri">' + (UI.zeri ? 'Nascondi i conti a zero' : 'Mostra ' + nasc + ' conti a zero') + '</button>';
    return h + '</main>';
  }

  function vCEDettaglio(nome) {
    const st = SP.state();
    let h = header({ back: '#/ce', backLabel: 'Conto economico', kick: (UI.cePeriodo === 'anno' ? 'Gen–' + MESI3[UI.mese - 1] : MESI[UI.mese - 1]) + ' ' + (st.snapshot ? st.snapshot.anno : ''), title: nome });
    h += '<main class="view">';
    if (!st.snapshot) return h + vuotoSnapshot() + '</main>';
    const g = SP.modelloCE().find((r) => r.tipo === 'gruppo' && r.voce === nome);
    if (!g) return h + '<div class="card empty">Conto non trovato.</div></main>';
    const [da, a] = periodo();
    const va = SP.somma(g.act, da, a), vb = confronto(g), d = va - vb;
    const lb = UI.ceConfronto === 'prec' && UI.cePeriodo === 'mese' ? 'Mese prec.' : 'Budget';
    h += '<div class="n" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">' +
      '<div class="card pad"><div class="muted" style="font-size:12px">Actual</div><div style="font-size:18px;font-weight:700">' + e0(va) + ' €</div></div>' +
      '<div class="card pad"><div class="muted" style="font-size:12px">' + lb + '</div><div style="font-size:18px;font-weight:700">' + e0(vb) + ' €</div></div>' +
      '<div class="card pad"><div class="muted" style="font-size:12px">Scostamento</div><div class="' + (Math.round(d) === 0 ? '' : d > 0 ? 'pos' : 'neg') + '" style="font-size:18px;font-weight:700">' + (Math.round(d) === 0 ? '0' : s0(d)) + ' €</div></div></div>';
    h += '<section class="card ce"><div class="sec-t">Conto 2<span class="x">Tocca per filtrare i movimenti</span></div><div class="r head"><span>Voce</span><span>Actual</span><span>' + lb + '</span><span>+/-</span></div>';
    g.voci.forEach((v) => {
      const xa = SP.somma(v.act, da, a), xb = confronto(v), xd = xa - xb;
      h += '<a class="r" href="#" data-act="ceVoce" data-v="' + esc(v.voce) + '" style="' + (UI.ceVoce === v.voce ? 'background:var(--blue-soft);font-weight:600' : '') + '"><span>' + esc(v.voce) + '</span><span>' + e0(xa) + '</span><span>' + e0(xb) + '</span><span class="' + (Math.round(xd) === 0 ? '' : xd > 0 ? 'pos' : 'neg') + '">' + (Math.round(xd) === 0 ? '0' : s0(xd)) + '</span></a>';
    });
    h += '<div class="r t"><span>Totale ' + esc(nome) + '</span><span>' + e0(va) + '</span><span>' + e0(vb) + '</span><span class="' + (Math.round(d) === 0 ? '' : d > 0 ? 'pos' : 'neg') + '">' + (Math.round(d) === 0 ? '0' : s0(d)) + '</span></div></section>';
    // ultimi 6 mesi
    const mesi = []; for (let m = Math.max(1, UI.mese - 5); m <= UI.mese; m++) mesi.push(m);
    const vals = mesi.map((m) => Math.abs(g.act[m - 1])), buds = mesi.map((m) => Math.abs(g.bud[m - 1]));
    const top = Math.max(1, ...vals, ...buds) * 1.1;
    const budCorr = Math.abs(g.bud[UI.mese - 1]);
    h += '<section class="card"><div class="sec-t">Ultimi mesi<span class="x">barre actual · linea budget ' + e0(budCorr) + '</span></div><div class="chart">' +
      (budCorr ? '<div class="bud" style="bottom:' + Math.round(budCorr / top * 96) + 'px"></div>' : '') +
      mesi.map((m, i) => '<div class="c"><div class="b' + (m === UI.mese ? ' cur' : '') + '" style="height:' + Math.round(vals[i] / top * 96) + 'px"></div></div>').join('') +
      '</div><div class="chart-l">' + mesi.map((m) => '<span' + (m === UI.mese ? ' style="color:var(--text);font-weight:600"' : '') + '>' + MESI3[m - 1] + '</span>').join('') + '</div></section>';
    const voci = UI.ceVoce && g.voci.some((v) => v.voce === UI.ceVoce) ? [UI.ceVoce] : g.voci.map((v) => v.voce);
    const mov = SP.movimenti().filter((m) => voci.indexOf(m.conto2) >= 0 && SP.annoDi(m.data) === st.snapshot.anno && SP.meseDi(m.data) >= da && SP.meseDi(m.data) <= a);
    h += '<section class="card"><div class="sec-t">Movimenti' + (UI.ceVoce && voci.length === 1 ? ' · ' + esc(UI.ceVoce) : '') + '<span class="x">' + mov.length + '</span></div>' +
      (mov.length ? mov.slice(0, 40).map((m) => rigaMov(m, true)).join('') : '<div class="empty">Nessun movimento nel periodo.</div>') + '</section>';
    return h + '</main>';
  }

  // ---------- ALTRO ----------
  function vAltro() {
    const st = SP.state();
    const nExp = SP.daEsportare().length, nAnn = SP.annullatiDaInviare().length;
    let h = header({ kick: 'Menu', title: 'Altro', right: '<a class="hbtn" href="#/info">Info · v' + VERSIONE + '</a>' });
    h += '<main class="view">';
    const usc = SP.r2(SP.daEsportare().reduce((s, m) => s + (m.uscita || 0), 0));
    const ids = SP.daEsportare().map((m) => m.id).sort();
    h += '<div class="card pad" style="border-left:4px solid var(--orange-line)"><div class="muted" style="font-size:13px">Da esportare verso SP Finance</div>' +
      '<div class="n" style="font-size:20px;font-weight:700;margin-top:2px">' + nExp + ' moviment' + (nExp === 1 ? 'o' : 'i') + (nAnn ? ' · ' + nAnn + ' annullat' + (nAnn === 1 ? 'o' : 'i') : '') + '</div>' +
      (nExp ? '<div class="n muted" style="font-size:12px;margin-top:2px">ID ' + ids[0] + (ids.length > 1 ? '–' + ids[ids.length - 1] : '') + ' · Uscite ' + e2(usc) + ' €</div>' : '') +
      '<button class="btn pri block" style="margin-top:10px" data-act="esporta"' + (nExp || nAnn ? '' : ' disabled') + '>Crea file Excel</button></div>';
    const li = (href, icon, testo, val) => '<a class="li" href="' + href + '">' + ic(icon) + testo + '<span class="v n">' + val + ' ›</span></a>';
    h += '<div class="card"><div class="sec-t">Report e strumenti</div>' +
      li('#/patrimonio', IC.patr, 'Patrimonio', st.snapshot ? 'PN ' + e0(st.snapshot.patrimonio.patrimonioNetto) + ' €' : '') +
      li('#/valuta', IC.bilancia, 'Valuta acquisto', '') + '</div>';
    h += '<div class="card"><div class="sec-t">Sincronizzazione e dati</div>' +
      li('#/sync', IC.sync, 'Importa snapshot', st.snapshot ? dataOra(st.ultimoImport) : 'mai') +
      li('#/sync', IC.storico, 'Esportazioni precedenti', st.esportazioni.length) +
      li('#/backup', IC.backup, 'Backup e ripristino', st.ultimoBackup ? dataOra(st.ultimoBackup) : 'mai') + '</div>';
    const nSc = SP.conti().reduce((s, c) => s + c.sottoconti.length, 0);
    h += '<div class="card"><div class="sec-t">Anagrafiche · dal piano dei conti</div>' +
      li('#/anagrafiche', IC.lista, 'Conti e sottoconti', SP.conti().length + ' · ' + nSc) +
      li('#/anagrafiche', IC.carta, 'Pagamenti', SP.pagamenti().length) +
      li('#/anagrafiche', IC.stella, 'Preferiti', st.preferiti.length + ' di 8') + '</div>';
    return h + '</main>';
  }

  // ---------- PATRIMONIO ----------
  function vPatrimonio() {
    const st = SP.state();
    let h = header({ back: '#/altro', backLabel: 'Altro', kick: 'Stato patrimoniale', title: 'Patrimonio', right: st.snapshot ? '<span class="hbtn n">al ' + gma(st.snapshot.patrimonio.aggiornatoAl) + '</span>' : '' });
    h += '<main class="view">';
    if (!st.snapshot) return h + vuotoSnapshot() + '</main>';
    const p = st.snapshot.patrimonio;
    const lev = p.patrimonioNetto ? -p.totPassivo / p.patrimonioNetto * 100 : 0;
    h += '<div class="n" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">' +
      '<div class="card pad"><div class="muted" style="font-size:12px">Patrimonio netto</div><div style="font-size:16px;font-weight:700">' + e0(p.patrimonioNetto) + ' €</div></div>' +
      '<div class="card pad"><div class="muted" style="font-size:12px">Leverage</div><div style="font-size:16px;font-weight:700">' + nf1.format(lev) + '%</div></div>' +
      '<div class="card pad"><div class="muted" style="font-size:12px">Fondo emerg.</div><div class="' + (p.fondoEmergenza.eccedenza >= 0 ? 'up' : 'down') + '" style="font-size:16px;font-weight:700">' + s0(p.fondoEmergenza.eccedenza) + ' €</div></div></div>';
    const voci = (arr) => arr.filter((x) => Math.round(x.valore) !== 0).map((x) => '<div class="r ii"><span>' + esc(x.voce) + '</span><span>' + e0(x.valore) + '</span></div>').join('');
    const blocco = (nome, arr, tot) => {
      const k = 'p_' + nome;
      const aperto = UI.apri[k];
      return '<a class="r i" href="#" data-act="apri" data-k="' + k + '" style="text-decoration:none;color:var(--text)"><span>' + nome + (aperto ? ' ⌄' : ' ›') + '</span><span>' + e0(tot) + '</span></a>' + (aperto ? voci(arr) : '');
    };
    if (UI.apri.p_Crediti === undefined) UI.apri.p_Crediti = true;
    if (UI.apri['p_Debiti medio-lungo termine'] === undefined) UI.apri['p_Debiti medio-lungo termine'] = true;
    h += '<section class="card pt"><div class="h" style="border-top:none">ATTIVO</div>' +
      blocco('Asset', p.asset, p.totAsset) + blocco('Crediti', p.crediti, p.totCrediti) + blocco('Liquidità', p.liquidita, p.totLiquidita) + blocco('Investimenti', p.investimenti, p.totInvestimenti) +
      '<div class="r t"><span>Totale attivo</span><span>' + e0(p.totAttivo) + '</span></div>' +
      '<div class="h">PASSIVO</div>' + blocco('Debiti breve termine', p.debitiBT, p.totDebitiBT) + blocco('Debiti medio-lungo termine', p.debitiMLT, p.totDebitiMLT) +
      '<div class="r t"><span>Totale passivo</span><span>' + e0(p.totPassivo) + '</span></div>' +
      '<div class="r fin"><span>Patrimonio netto</span><span>' + e0(p.patrimonioNetto) + '</span></div></section>';
    const fe = p.fondoEmergenza;
    h += '<section class="card"><div class="sec-t">Fondo emergenza</div><div class="kv n"><span>Attuale</span><span>' + e0(fe.attuale) + ' €</span></div><div class="kv n"><span>Obiettivo</span><span>' + e0(fe.obiettivo) + ' €</span></div><div class="kv n"><span>Eccedenza / mancanza</span><span class="' + (fe.eccedenza >= 0 ? 'up' : 'down') + '">' + s0(fe.eccedenza) + ' €</span></div></section>';
    const asPend = SP.state().appMov.filter((m) => m.as);
    h += '<p class="note">Valori del foglio Patrimonio alla data dello snapshot; voci a zero nascoste.' + (asPend.length ? ' ' + asPend.length + ' spes' + (asPend.length === 1 ? 'a' : 'e') + ' A/S dell\'app non ancora in Excel (' + e2(asPend.reduce((s, m) => s + (m.uscita || 0) + (m.entrata || 0), 0)) + ' €).' : '') + '</p>';
    return h + '</main>';
  }

  // ---------- VALUTA ACQUISTO ----------
  function pill(x) {
    if (!x || x === 'n/d') return '<span class="muted">' + (x || '–') + '</span>';
    return '<span class="pill ' + ({ VERDE: 'p-v', GIALLO: 'p-g', ROSSO: 'p-r' }[x]) + '">' + x + '</span>';
  }
  function vValuta() {
    const st = SP.state();
    let h = header({ back: '#/altro', backLabel: 'Altro', kick: 'Strumenti', title: 'Valuta acquisto' });
    h += '<main class="view">';
    if (!st.snapshot) return h + vuotoSnapshot() + '</main>';
    const V = UI.va;
    if (!V.mese) V.mese = String(UI.mese);
    const voci = st.snapshot.ce.filter((r) => r.tipo === 'voce').map((r) => r.voce);
    h += '<section class="fsec"><div class="sec-t">Input</div>' +
      '<div class="f"><span>Descrizione</span><input class="fi" data-input="va.descrizione" value="' + esc(V.descrizione) + '" placeholder="Es. viaggio"></div>' +
      '<div class="f"><span>Importo €</span><input class="fi n" inputmode="decimal" data-input="va.importo" value="' + esc(V.importo) + '" placeholder="0,00"></div>' +
      '<div class="f"><span>Categoria</span><select class="fi" data-change="va.categoria"><option value="">Nessuna</option>' + voci.map((x) => '<option' + (x === V.categoria ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></div>' +
      '<div class="f"><span>Mese</span><select class="fi" data-change="va.mese">' + MESI.map((m, i) => '<option value="' + (i + 1) + '"' + (String(i + 1) === String(V.mese) ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></div>' +
      '<div class="f"><span>N. rate</span><div class="grid2"><input class="fi n" inputmode="numeric" data-input="va.rate" value="' + esc(V.rate) + '"><input class="fi n" inputmode="decimal" data-input="va.tan" value="' + esc(V.tan) + '" aria-label="TAN annuo percentuale" placeholder="TAN %"></div></div>' +
      '<div class="f"><span>Costo opport.</span><div class="grid2"><input class="fi n" inputmode="decimal" data-input="va.rendimento" value="' + esc(V.rendimento) + '" aria-label="Rendimento annuo percentuale" placeholder="Rend. %"><input class="fi n" inputmode="numeric" data-input="va.orizzonte" value="' + esc(V.orizzonte) + '" aria-label="Orizzonte anni" placeholder="Anni"></div></div>' +
      '<p class="note" style="margin-top:6px">N. rate e TAN % · rendimento % e anni per il costo opportunità.</p></section>';
    h += '<div id="va-esito">' + esitoValuta() + '</div>';
    return h + '</main>';
  }
  function esitoValuta() {
    const V = UI.va;
    const r = SP.valuta({ importo: num(V.importo), mese: Number(V.mese), categoria: V.categoria, rate: num(V.rate), tan: num(V.tan), rendimento: num(V.rendimento), orizzonte: num(V.orizzonte) });
    if (!r) return '';
    const st = SP.state();
    const d = r.dati;
    const n1 = (x) => (x === null ? 'n/d' : nf1.format(x));
    let h = '<section class="card"><div class="sec-t">Dati dallo snapshot<span class="x">' + gma((st.snapshot.generato || '').slice(0, 10)) + '</span></div>' +
      '<div class="grid2" style="gap:0 14px;padding:0 12px 6px;font-size:13px">' +
      [['Liquidità', e0(d.liquidita)], ['Obiettivo FE', e0(d.obiettivoFE)], ['Costi primari/m', e0(d.costiPrimariMedi)], ['Risparmio/m', e0(d.risparmioMedio)], ['Margine/m', e0(d.margineMedio)], ['PN', e0(d.pn)],
        ['Voce YTD act.', d.ytdAct === null ? '–' : e0(d.ytdAct)], ['Voce YTD bud.', d.ytdBud === null ? '–' : e0(d.ytdBud)]]
        .map((x) => '<div style="display:flex;justify-content:space-between;min-height:26px;align-items:center"><span class="muted">' + x[0] + '</span><span class="n">' + x[1] + '</span></div>').join('') + '</div></section>';
    const nr = Math.max(0, Math.round(num(V.rate)));
    h += '<section class="card va"><div class="r" style="background:#F5F7F9;font-weight:700;font-size:11px;color:var(--text-2);letter-spacing:.04em"><span>ESITO</span><span>CASH</span><span>' + nr + ' RATE</span></div>' +
      '<div class="r"><span>Esborso immediato</span><span>' + e0(r.cash.esborso) + '</span><span>' + e0(r.rate.rata) + '</span></div>' +
      '<div class="r"><span>Costo totale</span><span>' + e0(r.cash.costo) + '</span><span>' + e0(r.rate.costo) + '</span></div>' +
      '<div class="r"><span>Liquidità dopo</span><span>' + e0(r.cash.liqDopo) + '</span><span>' + e0(r.rate.liqDopo) + '</span></div>' +
      '<div class="r"><span>Fondo emergenza</span><span>' + pill(r.cash.testFE) + '</span><span>' + pill(r.rate.testFE) + '</span></div>' +
      '<div class="r"><span>Mesi di risparmio</span><span>' + n1(r.cash.mesiRisp) + ' ' + pill(r.cash.testMesi) + '</span><span>' + n1(r.rate.mesiRisp) + ' ' + pill(r.rate.testMesi) + '</span></div>' +
      '<div class="r"><span>Rata su margine</span><span>–</span><span>' + (r.rate.pesoRata === null ? '–' : nf0.format(r.rate.pesoRata * 100) + '% ') + pill(r.rate.testRata) + '</span></div>' +
      '<div class="r"><span>Budget categoria</span><span style="grid-column:span 2">' + pill(r.categoria.test) + (r.categoria.scostamento !== null ? ' <span class="n muted">' + s0(r.categoria.scostamento) + '</span>' : '') + '</span></div>' +
      '<div class="r"><span>Risultato anno dopo</span><span>' + e0(r.cash.risultatoAnno) + '</span><span>' + e0(r.rate.risultatoAnno) + '</span></div>' +
      '<div class="r"><span>PN dopo</span><span>' + e0(r.cash.pnDopo) + '</span><span>' + e0(r.rate.pnDopo) + '</span></div>' +
      '<div class="r" style="background:#F5F7F9;font-weight:700"><span>Giudizio</span><span>' + pill(r.cash.giudizio) + '</span><span>' + pill(r.rate.giudizio) + '</span></div></section>';
    h += '<section class="card"><div class="sec-t">Limiti di sostenibilità</div>' +
      '<div class="kv n"><span>Max cash (verde / rosso)</span><span>' + e0(r.limiti.cashVerde) + ' / ' + e0(r.limiti.cashRosso) + '</span></div>' +
      '<div class="kv n"><span>Max vs risparmio</span><span>' + e0(r.limiti.risparmioVerde) + ' / ' + e0(r.limiti.risparmioRosso) + '</span></div>' +
      '<div class="kv n"><span>Rata massima</span><span>' + e0(r.limiti.rataVerde) + ' / ' + e0(r.limiti.rataRosso) + '</span></div>' +
      '<div class="kv n"><span>Costo opportunità</span><span>' + e0(r.futuro.costoOpp) + '</span></div></section>';
    h += '<p class="note" style="color:var(--text-3);font-size:13px"><b>' + esc(r.suggerimento) + '</b>' + (r.target ? '<br>' + esc(r.target) : '') + '</p>';
    if (!r.soglie.pesoRata) h += '<p class="note">La soglia "peso massimo rata" nel file è 0: lo scenario a rate risulta sempre rosso finché non la imposti in Valutazione Acquisto (B16).</p>';
    return h;
  }

  // ---------- SINCRONIZZA ----------
  function vSync() {
    const st = SP.state();
    let h = header({ back: '#/altro', backLabel: 'Altro', kick: 'Sistema · scambio con SP Finance', title: 'Sincronizza' });
    h += '<main class="view">';
    const nExp = SP.daEsportare().length, nAnn = SP.annullatiDaInviare().length;
    const ids = SP.daEsportare().map((m) => m.id).sort();
    const usc = SP.r2(SP.daEsportare().reduce((s, m) => s + (m.uscita || 0), 0));
    h += '<div class="card pad" style="border-left:4px solid var(--orange-line)"><div class="sec-t" style="padding:0">1 · App → Excel</div>' +
      '<div class="n" style="font-size:20px;font-weight:700;margin-top:4px">' + nExp + ' da esportare</div>' +
      '<div class="n muted" style="font-size:12px;margin-top:2px">' + (nExp ? 'ID ' + ids[0] + (ids.length > 1 ? '–' + ids[ids.length - 1] : '') + ' · Uscite ' + e2(usc) + ' € · ' : '') + nAnn + ' annullati</div>' +
      '<button class="btn pri block" style="margin-top:10px" data-act="esporta"' + (nExp || nAnn ? '' : ' disabled') + '>Crea file Excel</button>' +
      '<p class="note" style="margin-top:6px">Poi in SP Finance: ImportaMovimentiApp, salva, EsportaSnapshot.</p></div>';
    h += '<div class="card"><div class="sec-t">2 · Excel → App<span class="x">ultimo snapshot</span></div>';
    if (st.snapshot) {
      const s = st.snapshot, q = SP.quadratura();
      const appIn = s.movimenti.filter((m) => SP.isApp(m.id)).length;
      const vis = new Set(); let dup = 0; s.movimenti.forEach((m) => { if (vis.has(m.id)) dup++; vis.add(m.id); });
      h += '<div class="kv"><span>Generato</span><span class="n">' + gma(s.generato.slice(0, 10)) + ' ' + s.generato.slice(11, 16) + '</span></div>' +
        '<div class="kv"><span>Importato</span><span class="n">' + dataOra(st.ultimoImport) + '</span></div>' +
        '<div class="kv"><span>Movimenti Excel</span><span class="n">' + (s.movimenti.length - appIn) + '</span></div>' +
        '<div class="kv"><span>Movimenti app in Excel</span><span class="n up">' + appIn + '</span></div>' +
        '<div class="kv"><span>Esportati in attesa</span><span class="n">' + st.appMov.filter((m) => m.stato === 'esportato').length + '</span></div>' +
        '<div class="kv"><span>ID duplicati</span><span class="n ' + (dup ? 'down' : 'up') + '">' + dup + '</span></div>' +
        '<div class="kv"><span>Quadratura con ECO L.3</span><span class="' + (q.ok ? 'up' : 'down') + '" style="font-weight:600">' + (q.ok ? 'OK' : q.diff.length + (q.diff.length === 1 ? ' differenza' : ' differenze')) + '</span></div>';
      if (!q.ok) {
        h += '<div style="padding:6px 12px;border-top:1px solid var(--line-soft);font-size:12px;color:var(--text-3)">' + q.diff.slice(0, 8).map((x) => esc(x.voce) + (x.subtotale ? ' (subtotale)' : '') + ' · ' + MESI3[x.mese - 1] + ': app ' + e2(x.app) + ' / Excel ' + e2(x.excel)).join('<br>') + (q.diff.length > 8 ? '<br>…' : '') + '</div>';
      }
    } else {
      h += '<div class="empty">Nessuno snapshot importato.</div>';
    }
    h += '<div style="padding:8px 12px 10px;border-top:1px solid var(--line-soft)"><button class="btn block" data-act="importa">Importa snapshot</button></div></div>';
    if (st.esportazioni.length) {
      h += '<div class="card"><div class="sec-t">Esportazioni precedenti</div>' + st.esportazioni.slice(0, 12).map((e, i) =>
        '<div class="kv"><span class="n">' + dataOra(e.data) + ' · ' + e.ids.length + ' mov.' + (e.annullati.length ? ' · ' + e.annullati.length + ' ann.' : '') + '</span><span>' +
        (e.stato === 'in_excel' ? '<b class="up">In Excel</b>' : '<b style="color:#134C91">In attesa</b>' + (i === 0 ? ' · <a href="#" data-act="annullaExp" data-id="' + e.exportId + '">Annulla</a>' : '')) + '</span></div>').join('') + '</div>';
    }
    return h + '</main>';
  }

  // ---------- ANAGRAFICHE ----------
  function vAnagrafiche() {
    const st = SP.state();
    let h = header({ back: '#/altro', backLabel: 'Altro', kick: 'Anagrafiche · dal PdC', title: 'Conti e preferiti', right: '<span class="hbtn">Sola lettura</span>' });
    h += '<main class="view">';
    if (!st.snapshot) return h + vuotoSnapshot() + '</main>';
    let p = '<section class="card"><div class="sec-t">Preferiti · ' + st.preferiti.length + ' di 8<span class="x">nel modulo di inserimento</span></div>';
    for (let i = 0; i < 8; i++) {
      const x = st.preferiti[i];
      if (UI.prefEdit === i) {
        const cc = UI.prefConto || (x ? x.conto : '');
        const sc = cc ? SP.sottoconti(cc) : [];
        p += '<div style="padding:8px 12px;border-top:1px solid var(--line-soft);background:#F7F9FB"><div class="grid2">' +
          '<select class="fi" data-change="prefConto"><option value="">Conto…</option>' + SP.conti().map((c) => '<option' + (c.conto === cc ? ' selected' : '') + '>' + esc(c.conto) + '</option>').join('') + '</select>' +
          '<select class="fi" data-change="prefConto2"' + (sc.length ? '' : ' disabled') + '><option value="">Conto 2…</option>' + sc.map((s) => '<option' + (x && x.conto === cc && x.conto2 === s ? ' selected' : '') + '>' + esc(s) + '</option>').join('') + '</select></div>' +
          '<div class="btns2" style="margin-top:8px"><button class="btn" data-act="prefAnnulla">Chiudi</button>' + (x ? '<button class="btn danger" data-act="prefTogli" data-i="' + i + '">Togli</button>' : '<span></span>') + '</div></div>';
      } else {
        p += '<div class="kv" style="min-height:44px"><span class="n" style="width:20px">' + (i + 1) + '</span><span style="flex:1;text-align:left;color:var(--text)">' + (x ? '<b>' + esc(x.conto2 || x.conto) + '</b> <span class="muted">· ' + esc(x.conto) + '</span>' : '<span class="muted">Libero</span>') + '</span>' +
          '<span style="display:flex;gap:4px">' + (x && i > 0 ? '<button class="chip" aria-label="Sposta su" data-act="prefSu" data-i="' + i + '">↑</button>' : '') + '<button class="chip" data-act="prefEdit" data-i="' + i + '">' + (x ? 'Cambia' : 'Aggiungi') + '</button></span></div>';
      }
    }
    h += p + '</section>';
    h += '<section class="card"><div class="sec-t">Conti e sottoconti<span class="x">snapshot ' + gma(st.snapshot.generato.slice(0, 10)) + '</span></div>' +
      SP.conti().map((c) => {
        const k = 'c_' + c.conto, ap = UI.apri[k];
        return '<a href="#" class="kv" data-act="apri" data-k="' + esc(k) + '" style="text-decoration:none;' + (ap ? 'background:var(--blue-soft);font-weight:600' : '') + '"><span style="color:var(--text)">' + esc(c.conto) + '</span><span class="n muted">' + (c.sottoconti.length ? c.sottoconti.length + (ap ? ' ⌄' : ' ›') : 'senza sottoconti') + '</span></a>' +
          (ap && c.sottoconti.length ? '<div style="padding:8px 12px 2px;border-top:1px solid var(--line-soft)">' + c.sottoconti.map((s) => '<span class="stchip">' + esc(s) + '</span>').join('') + '</div>' : '');
      }).join('') + '</section>';
    h += '<section class="card"><div class="sec-t">Pagamenti</div><div style="padding:2px 12px 6px">' + SP.pagamenti().map((x) => '<span class="stchip">' + esc(x) + '</span>').join('') + '</div></section>';
    h += '<p class="note">Conti e pagamenti si modificano nel foglio PdC di SP Finance e arrivano con lo snapshot successivo.</p>';
    return h + '</main>';
  }

  // ---------- BACKUP e INFO ----------
  function vBackup() {
    const st = SP.state();
    let h = header({ back: '#/altro', backLabel: 'Altro', kick: 'Dati', title: 'Backup e ripristino' });
    h += '<main class="view"><div class="card"><div class="sec-t">Backup</div><div class="kv"><span>Ultimo backup</span><span class="n">' + (st.ultimoBackup ? dataOra(st.ultimoBackup) : 'mai') + '</span></div>' +
      '<div style="padding:8px 12px 10px;border-top:1px solid var(--line-soft)"><button class="btn pri block" data-act="backup">Scarica backup</button></div></div>' +
      '<div class="card"><div class="sec-t">Ripristino</div><p class="note" style="padding:0 12px">Sostituisce tutti i dati dell\'app con quelli del file di backup.</p><div style="padding:8px 12px 10px"><button class="btn block" data-act="ripristina">Ripristina da file</button></div></div>' +
      '<p class="note">I dati restano solo su questo iPhone. Il backup contiene movimenti dell\'app, annullati, esportazioni, preferiti e l\'ultimo snapshot: salvalo in iCloud Drive.</p></main>';
    return h;
  }
  function vInfo() {
    const st = SP.state();
    let kb = 0; try { kb = Math.round((localStorage.getItem('spfinance.v1') || '').length / 1024); } catch (e) { /* */ }
    return header({ back: '#/altro', backLabel: 'Altro', kick: 'Informazioni', title: 'SP Finance' }) + '<main class="view"><div class="card">' +
      '<div class="kv"><span>Versione</span><span>' + VERSIONE + '</span></div>' +
      '<div class="kv"><span>Anno dello snapshot</span><span>' + (st.snapshot ? st.snapshot.anno : '—') + '</span></div>' +
      '<div class="kv"><span>Movimenti app in attesa</span><span class="n">' + st.appMov.length + '</span></div>' +
      '<div class="kv"><span>Spazio usato</span><span class="n">' + kb + ' KB</span></div>' +
      '<div class="kv"><span>Numerazione app</span><span class="n">anno + 5001…9999</span></div></div>' +
      '<p class="note">App affiancata a SP_FINANCE_.xlsm: Excel resta il riferimento; l\'app registra movimenti e consulta lo snapshot.</p></main>';
  }

  // ---------- navigazione ----------
  function route() {
    const p = (location.hash || '#/riepilogo').slice(2).split('/');
    return { nome: p[0] || 'riepilogo', arg: p[1] ? decodeURIComponent(p[1]) : '' };
  }
  let ultimaRotta = '';
  function render() {
    const r = route();
    const v = $('#view-root');
    const mappa = {
      riepilogo: vRiepilogo, movimenti: vMovimenti, movimento: () => vDettaglio(Number(r.arg)), nuovo: () => vForm(null), modifica: () => vForm(Number(r.arg)),
      ce: () => (r.arg ? vCEDettaglio(r.arg) : vCE()), altro: vAltro, patrimonio: vPatrimonio, valuta: vValuta, sync: vSync, anagrafiche: vAnagrafiche, backup: vBackup, info: vInfo
    };
    v.innerHTML = (mappa[r.nome] || vRiepilogo)();
    const tab = { riepilogo: 'home', movimenti: 'mov', movimento: 'mov', nuovo: 'nuovo', modifica: 'mov', ce: 'ce' }[r.nome] || 'altro';
    document.querySelectorAll('[data-tab]').forEach((el) => el.classList.toggle('on', el.getAttribute('data-tab') === tab));
    const chiave = r.nome + '/' + r.arg;
    if (chiave !== ultimaRotta) { window.scrollTo(0, 0); ultimaRotta = chiave; }
  }
  SP.render = render;

  // ---------- avvisi ----------
  let tId = null;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(tId); tId = setTimeout(() => t.classList.add('hidden'), 2600);
  }
  SP.toast = toast;
  function modale(titolo, corpo, pulsanti) {
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><h2>' + esc(titolo) + '</h2>' + corpo + '<div class="btns2" style="margin-top:14px"></div></div>';
    const box = bg.querySelector('.btns2');
    (pulsanti || [{ label: 'Chiudi', cls: 'pri' }]).forEach((b) => {
      const el = document.createElement('button');
      el.className = 'btn ' + (b.cls || ''); el.textContent = b.label;
      el.onclick = () => { if (b.fn) b.fn(bg); bg.remove(); };
      box.appendChild(el);
    });
    if ((pulsanti || []).length === 1 || !pulsanti) box.style.gridTemplateColumns = '1fr';
    document.body.appendChild(bg);
  }

  // ---------- file ----------
  async function condividi(blob, nome) {
    const file = new File([blob], nome, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: nome }); return true; }
      catch (e) { if (e && e.name === 'AbortError') return false; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  }
  function scegliFile(accept, cb) {
    const inp = $('#file-in');
    inp.value = ''; inp.setAttribute('accept', accept);
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => cb(String(r.result), f.name); r.readAsText(f); };
    inp.click();
  }

  // ---------- azioni ----------
  const azioni = {
    filtri: () => { UI.movApri = !UI.movApri; render(); },
    filtriReset: () => { UI.movFiltri = { conto: '', conto2: '', pagamento: '', min: '', max: '' }; render(); },
    movFiltro: (el) => { UI.movFiltro = el.dataset.v; UI.movLimite = 150; render(); },
    altri: () => { UI.movLimite += 150; render(); },
    cePeriodo: (el, ev) => { if (ev.target.tagName === 'SELECT') return; UI.cePeriodo = el.dataset.v; if (UI.cePeriodo === 'anno') UI.ceConfronto = 'budget'; render(); },
    ceVoce: (el) => { UI.ceVoce = UI.ceVoce === el.dataset.v ? '' : el.dataset.v; render(); },
    zeri: () => { UI.zeri = !UI.zeri; render(); },
    apri: (el) => { const k = el.dataset.k; UI.apri[k] = !UI.apri[k]; render(); },
    seg: (el) => { UI.form[el.dataset.campo] = el.dataset.v; render(); },
    fav: (el) => { const p = SP.state().preferiti[Number(el.dataset.i)]; if (p) { UI.form.conto = p.conto; UI.form.conto2 = p.conto2; render(); } },
    annullaForm: () => { UI.form = null; },
    salva: (el) => salvaForm(!!el.dataset.nuovo),
    elimina: (el) => {
      const id = Number(el.dataset.id);
      modale('Eliminare il movimento ' + id + '?', '<p>L\'ID verrà annullato e comunicato a Excel con il prossimo file.</p><input class="fi" id="motivo" placeholder="Motivo (facoltativo)">', [
        { label: 'Annulla' },
        { label: 'Elimina', cls: 'danger', fn: (bg) => { const mo = bg.querySelector('#motivo').value; SP.eliminaMovimento(id, mo); toast('Movimento eliminato · ID ' + id + ' annullato'); location.hash = '#/movimenti'; } }
      ]);
    },
    esporta: async () => {
      const f = SP.creaFileExcel();
      if (!f) { toast('Niente da esportare.'); return; }
      const ok = await condividi(f.blob, f.nome);
      if (!ok) { toast('Esportazione annullata.'); return; }
      SP.confermaEsportazione(f);
      toast(f.mov.length + ' movimenti esportati');
      render();
    },
    annullaExp: (el) => {
      modale('Annullare l\'esportazione?', '<p>I movimenti tornano "da esportare". Fallo solo se il file non è stato importato in Excel.</p>', [
        { label: 'No' }, { label: 'Annulla esportazione', cls: 'danger', fn: () => { if (SP.annullaEsportazione(el.dataset.id)) toast('Esportazione annullata'); else toast('Non annullabile: già confermata da Excel.'); render(); } }]);
    },
    importa: () => scegliFile('.json,application/json', (txt) => {
      try {
        const r = SP.importaSnapshot(txt);
        UI.mese = meseDefault();
        modale('Snapshot importato', '<p class="n">Movimenti Excel: <b>' + r.excel + '</b><br>Movimenti app in Excel: <b>' + r.app + '</b><br>Confermati ora: <b>' + r.confermati + '</b><br>Ancora in attesa: <b>' + r.inAttesa + '</b><br>ID duplicati: <b>' + r.duplicati + '</b><br>Quadratura ECO L.3: <b>' + (r.quadratura.ok ? 'OK' : r.quadratura.diff.length + (r.quadratura.diff.length === 1 ? ' differenza' : ' differenze')) + '</b></p>' +
          (r.anomalie ? '<p style="color:var(--red)">' + r.anomalie + ' movimenti risultavano da esportare ma sono già in Excel: controlla.</p>' : ''));
        render();
      } catch (e) { modale('Importazione non riuscita', '<p>' + esc(e.message) + '</p>'); }
    }),
    backup: async () => {
      const dati = SP.exportState();
      dati.__backup = { app: 'sp-finance', versione: VERSIONE, data: new Date().toISOString() };
      const blob = new Blob([JSON.stringify(dati)], { type: 'application/json' });
      const ok = await condividi(blob, 'SP_app_backup_' + SP.oggiISO() + '.json');
      if (ok) { SP.state().ultimoBackup = new Date().toISOString(); SP.save(); toast('Backup creato'); render(); }
    },
    ripristina: () => scegliFile('.json,application/json', (txt) => {
      let d; try { d = JSON.parse(txt); } catch (e) { modale('File non valido', '<p>Il file non è un backup dell\'app.</p>'); return; }
      if (!d || !d.__backup || d.__backup.app !== 'sp-finance') { modale('File non valido', '<p>Il file non è un backup di SP Finance.</p>'); return; }
      modale('Ripristinare il backup?', '<p>Backup del ' + esc(dataOra(d.__backup.data)) + '. I dati attuali dell\'app verranno sostituiti.</p>', [
        { label: 'Annulla' }, { label: 'Ripristina', cls: 'danger', fn: () => { delete d.__backup; SP.replaceState(d); UI.mese = meseDefault(); toast('Backup ripristinato'); render(); } }]);
    }),
    prefEdit: (el) => { UI.prefEdit = Number(el.dataset.i); UI.prefConto = ''; render(); },
    prefAnnulla: () => { UI.prefEdit = -1; render(); },
    prefTogli: (el) => { SP.state().preferiti.splice(Number(el.dataset.i), 1); SP.save(); UI.prefEdit = -1; render(); },
    prefSu: (el) => { const i = Number(el.dataset.i), p = SP.state().preferiti; [p[i - 1], p[i]] = [p[i], p[i - 1]]; SP.save(); render(); }
  };
  const cambi = {
    mese: (v) => { UI.mese = Number(v); },
    movMese: (v) => { UI.movMese = Number(v); UI.movLimite = 150; },
    ceLivello: (v) => { UI.ceLivello = v; },
    ceConfronto: (v) => { UI.ceConfronto = v; },
    fConto: (v) => { if (UI.form && route().nome !== 'movimenti') { UI.form.conto = v; UI.form.conto2 = ''; } else { UI.movFiltri.conto = v; UI.movFiltri.conto2 = ''; } },
    fConto2: (v) => { if (UI.form && route().nome !== 'movimenti') UI.form.conto2 = v; else UI.movFiltri.conto2 = v; },
    fPag: (v) => { UI.movFiltri.pagamento = v; },
    fPagamento: (v) => { UI.form.pagamento = v; },
    prefConto: (v) => { UI.prefConto = v; const sc = SP.sottoconti(v); if (!sc.length && v) salvaPref(v, ''); },
    prefConto2: (v) => { if (v) salvaPref(UI.prefConto || (SP.state().preferiti[UI.prefEdit] || {}).conto, v); }
  };
  function salvaPref(conto, conto2) {
    const p = SP.state().preferiti; const i = UI.prefEdit;
    const val = { conto: conto, conto2: conto2 };
    if (i < p.length) p[i] = val; else p.push(val);
    SP.save(); UI.prefEdit = -1; UI.prefConto = '';
  }
  const input = {
    movQuery: (v) => { UI.movQuery = v; aggiornaLista(); },
    fMin: (v) => { UI.movFiltri.min = v; aggiornaLista(); },
    fMax: (v) => { UI.movFiltri.max = v; aggiornaLista(); },
    fImporto: (v) => { UI.form.importo = v; if (UI.formErr) { UI.formErr = ''; const e = document.querySelector('.err'); if (e) e.remove(); } },
    fData: (v) => { UI.form.data = v; aggiornaIdPrev(); },
    fNote: (v) => { UI.form.note = v; }
  };
  function aggiornaIdPrev() {
    const x = document.querySelector('.fsec .sec-t .x');
    if (!x || !UI.form || !/^\d{4}/.test(UI.form.data)) return;
    const anno = SP.annoDi(UI.form.data);
    x.textContent = 'ID ' + (UI.form.id && Math.floor(UI.form.id / 10000) === anno ? UI.form.id : SP.prossimoId(anno) || '—');
  }
  let tLista = null;
  function aggiornaLista() {
    clearTimeout(tLista);
    tLista = setTimeout(() => {
      const att = document.activeElement, sel = att && att.dataset ? att.dataset.input : null, pos = att && att.selectionStart;
      render();
      if (sel) { const el = document.querySelector('[data-input="' + sel + '"]'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { /* */ } } }
    }, 250);
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const a = el.dataset.act;
    if (!azioni[a]) return;
    if (el.tagName === 'A' && el.getAttribute('href') === '#') ev.preventDefault();
    if (a === 'annullaForm') { azioni[a](el, ev); return; }
    if (el.tagName === 'LABEL' && ev.target.tagName === 'SELECT') { if (a === 'cePeriodo') UI.cePeriodo = el.dataset.v; return; }
    azioni[a](el, ev);
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target.closest('[data-change]');
    if (!el) return;
    const k = el.dataset.change;
    if (k.indexOf('va.') === 0) { UI.va[k.slice(3)] = el.value; const box = $('#va-esito'); if (box) box.innerHTML = esitoValuta(); return; }
    if (cambi[k]) { cambi[k](el.value); render(); }
  });
  document.addEventListener('input', (ev) => {
    const el = ev.target.closest('[data-input]');
    if (!el) return;
    const k = el.dataset.input;
    if (k.indexOf('va.') === 0) { UI.va[k.slice(3)] = el.value; const box = $('#va-esito'); if (box) box.innerHTML = esitoValuta(); return; }
    if (input[k]) input[k](el.value);
  });
  window.addEventListener('hashchange', () => {
    const r = route();
    if (r.nome === 'ce' && !r.arg) UI.ceVoce = '';
    render();
  });

  // ---------- avvio ----------
  SP.load();
  UI.mese = meseDefault();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if (!location.hash) location.replace('#/riepilogo');
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e));
  }
})();
