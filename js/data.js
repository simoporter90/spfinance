/* SP Finance - dati, regole e calcoli */
(function () {
  'use strict';
  const SP = (window.SP = window.SP || {});
  const KEY = 'spfinance.v1';
  const APP_MIN = 5001, APP_MAX = 9999;

  // ---------- archivio locale ----------
  const vuoto = () => ({
    snapshot: null,          // ultimo snapshot importato da Excel
    appMov: [],              // movimenti nati nell'app non ancora confermati da Excel
    annullati: [],           // ID dell'app annullati {id, data, motivo, exportId}
    esportazioni: [],        // {exportId, data, file, ids:[], annullati:[], stato}
    preferiti: [],           // [{conto, conto2}] max 8
    maxIdApp: {},            // {anno: ultimo progressivo app usato}
    ultimoBackup: null,
    ultimoImport: null
  });
  let S = vuoto();

  SP.load = function () {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) S = Object.assign(vuoto(), JSON.parse(raw));
    } catch (e) { console.error('Lettura dati', e); }
    return S;
  };
  SP.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
    catch (e) { console.error('Salvataggio', e); SP.toast && SP.toast('Memoria piena: scarica un backup.'); return false; }
  };
  SP.state = () => S;
  SP.replaceState = function (obj) { S = Object.assign(vuoto(), obj); SP.save(); };
  SP.exportState = () => JSON.parse(JSON.stringify(S));

  // ---------- utilità ----------
  SP.r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;
  SP.annoDi = (iso) => Number(String(iso).slice(0, 4));
  SP.meseDi = (iso) => Number(String(iso).slice(5, 7));
  SP.oggiISO = function () {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  SP.isApp = (id) => (id % 10000) >= APP_MIN;
  SP.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- numerazione app (anno + 5001...9999) ----------
  SP.prossimoId = function (anno) {
    let max = APP_MIN - 1;
    const usa = (id) => { if (Math.floor(id / 10000) === anno && SP.isApp(id)) max = Math.max(max, id % 10000); };
    if (S.snapshot) S.snapshot.movimenti.forEach((m) => usa(m.id));
    S.appMov.forEach((m) => usa(m.id));
    S.annullati.forEach((a) => usa(a.id));
    if (S.maxIdApp[anno]) max = Math.max(max, S.maxIdApp[anno]);
    if (S.snapshot && S.snapshot.ultimoIdApp && Math.floor(S.snapshot.ultimoIdApp / 10000) === anno) {
      max = Math.max(max, S.snapshot.ultimoIdApp % 10000);
    }
    if (max + 1 > APP_MAX) return null;
    return anno * 10000 + max + 1;
  };

  // ---------- movimenti uniti (Excel + app) ----------
  // stato: 'xls' nato in Excel, 'inx' app confermato in Excel, 'esp' esportato, 'exp' da esportare
  SP.movimenti = function () {
    const out = [];
    if (S.snapshot) {
      S.snapshot.movimenti.forEach((m) => out.push({
        id: m.id, data: m.data, pagamento: m.pagamento, conto: m.conto, conto2: m.conto2,
        entrata: m.entrata || 0, uscita: m.uscita || 0, as: m.as || '', autoAS: m.autoAS || '', note: m.note || '',
        stato: SP.isApp(m.id) ? 'inx' : 'xls'
      }));
    }
    S.appMov.forEach((m) => out.push(Object.assign({}, m, { stato: m.stato === 'esportato' ? 'esp' : 'exp' })));
    out.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : b.id - a.id));
    return out;
  };
  SP.trovaMov = (id) => SP.movimenti().find((m) => m.id === id) || null;
  SP.importoNetto = (m) => SP.r2((m.entrata || 0) - (m.uscita || 0));
  SP.daEsportare = () => S.appMov.filter((m) => m.stato !== 'esportato');
  SP.annullatiDaInviare = () => S.annullati.filter((a) => !a.exportId);

  SP.salvaMovimento = function (dati, idEsistente) {
    if (idEsistente) {
      const i = S.appMov.findIndex((m) => m.id === idEsistente);
      if (i < 0 || S.appMov[i].stato === 'esportato') return null;
      const vecchio = S.appMov[i];
      const nuovoAnno = SP.annoDi(dati.data);
      let id = vecchio.id;
      if (Math.floor(id / 10000) !== nuovoAnno) {          // cambio anno: nuovo ID, il vecchio si annulla
        id = SP.prossimoId(nuovoAnno);
        if (!id) return null;
        S.annullati.push({ id: vecchio.id, data: SP.oggiISO(), motivo: 'Cambio anno del movimento (nuovo ID ' + id + ')', exportId: null });
        S.maxIdApp[nuovoAnno] = id % 10000;
      }
      S.appMov[i] = Object.assign({}, vecchio, dati, { id: id, modificato: new Date().toISOString() });
      SP.save();
      return S.appMov[i];
    }
    const anno = SP.annoDi(dati.data);
    const id = SP.prossimoId(anno);
    if (!id) return null;
    S.maxIdApp[anno] = id % 10000;
    const m = Object.assign({ id: id, stato: 'da_esportare', creato: new Date().toISOString() }, dati);
    S.appMov.push(m);
    SP.save();
    return m;
  };

  SP.eliminaMovimento = function (id, motivo) {
    const i = S.appMov.findIndex((m) => m.id === id);
    if (i < 0 || S.appMov[i].stato === 'esportato') return false;
    S.appMov.splice(i, 1);
    S.annullati.push({ id: id, data: SP.oggiISO(), motivo: motivo || 'Eliminato nell\'app', exportId: null });
    SP.save();
    return true;
  };

  // ---------- piano dei conti ----------
  SP.conti = () => (S.snapshot ? S.snapshot.pdc.conti : []);
  SP.pagamenti = () => (S.snapshot ? S.snapshot.pdc.pagamenti : []);
  SP.sottoconti = function (conto) {
    const c = SP.conti().find((x) => x.conto === conto);
    return c ? c.sottoconti : [];
  };
  SP.contoDi = function (conto2) {
    const c = SP.conti().find((x) => x.sottoconti.indexOf(conto2) >= 0);
    return c ? c.conto : '';
  };

  // ---------- conto economico ----------
  // struttura: righe di ECO L.3 (voce | gruppo | totale) con actual da movimenti e budget da snapshot
  SP.modelloCE = function () {
    if (!S.snapshot) return null;
    const ce = S.snapshot.ce;
    const act = {};                                  // voce -> [12]
    SP.movimenti().forEach((m) => {
      if (SP.annoDi(m.data) !== S.snapshot.anno) return;
      const k = m.conto2;
      if (!act[k]) act[k] = new Array(12).fill(0);
      act[k][SP.meseDi(m.data) - 1] += SP.importoNetto(m);
    });
    const righe = [];
    let gruppo = null;
    ce.forEach((r) => {
      if (r.tipo === 'gruppo') {
        gruppo = { voce: r.voce, tipo: 'gruppo', voci: [], act: new Array(12).fill(0), bud: r.bud.slice(), excel: r.act.slice() };
        righe.push(gruppo);
      } else if (r.tipo === 'voce') {
        const a = (act[r.voce] || new Array(12).fill(0)).map(SP.r2);
        const v = { voce: r.voce, tipo: 'voce', act: a, bud: r.bud.slice(), excel: r.act.slice(), gruppo: gruppo ? gruppo.voce : '' };
        if (gruppo) { gruppo.voci.push(v); for (let i = 0; i < 12; i++) gruppo.act[i] = SP.r2(gruppo.act[i] + a[i]); }
        else righe.push(v);
      } else {
        righe.push({ voce: r.voce, tipo: 'totale', calcolo: r.calcolo, bud: r.bud.slice(), excel: r.act.slice(), act: null });
      }
    });
    // totali: parziale = gruppi dall'ultimo totale, cumulato = tutti i gruppi precedenti
    let parz = new Array(12).fill(0), cum = new Array(12).fill(0);
    righe.forEach((r) => {
      if (r.tipo === 'gruppo') {
        for (let i = 0; i < 12; i++) { parz[i] += r.act[i]; cum[i] += r.act[i]; }
      } else if (r.tipo === 'totale') {
        r.act = (r.calcolo === 'cumulato' ? cum : parz).map(SP.r2);
        parz = new Array(12).fill(0);
      }
    });
    return righe;
  };

  // somma su un periodo [da..a] (mesi 1-12)
  SP.somma = (arr, da, a) => { let s = 0; for (let i = da - 1; i <= a - 1; i++) s += arr[i] || 0; return SP.r2(s); };

  // quadratura: movimenti Excel dello snapshot ricalcolati come ECO L.3
  SP.quadratura = function () {
    if (!S.snapshot) return null;
    const agg = {};
    S.snapshot.movimenti.forEach((m) => {
      if (SP.annoDi(m.data) !== S.snapshot.anno) return;
      const k = m.conto2 + '|' + SP.meseDi(m.data);
      agg[k] = (agg[k] || 0) + (m.entrata || 0) - (m.uscita || 0);
    });
    const diff = [];
    let gruppo = null, sommaGruppo = null;
    const chiudiGruppo = () => {
      if (!gruppo) return;
      for (let mm = 1; mm <= 12; mm++) {
        if (Math.abs(SP.r2(sommaGruppo[mm - 1]) - gruppo.act[mm - 1]) > 0.05) {
          diff.push({ voce: gruppo.voce, mese: mm, app: SP.r2(sommaGruppo[mm - 1]), excel: gruppo.act[mm - 1], subtotale: true });
        }
      }
      gruppo = null;
    };
    S.snapshot.ce.forEach((r) => {
      if (r.tipo === 'gruppo') { chiudiGruppo(); gruppo = r; sommaGruppo = new Array(12).fill(0); return; }
      if (r.tipo !== 'voce') { chiudiGruppo(); return; }
      for (let mm = 1; mm <= 12; mm++) {
        const a = SP.r2(agg[r.voce + '|' + mm] || 0);
        if (gruppo) sommaGruppo[mm - 1] += r.act[mm - 1];
        if (Math.abs(a - r.act[mm - 1]) > 0.05) diff.push({ voce: r.voce, mese: mm, app: a, excel: r.act[mm - 1] });
      }
    });
    chiudiGruppo();
    return { ok: diff.length === 0, diff: diff };
  };

  // indicatori del riepilogo per un mese (o progressivo)
  SP.indicatori = function (da, a) {
    const righe = SP.modelloCE();
    if (!righe) return null;
    const tot = righe.filter((r) => r.tipo === 'totale');
    const parziali = tot.filter((r) => r.calcolo === 'parziale');
    if (!parziali.length) return null;
    const ric = parziali[0];
    const costi = parziali.slice(1);
    const fin = tot[tot.length - 1];
    const sum = (r, k) => SP.somma(r[k], da, a);
    return {
      ricavi: sum(ric, 'act'), ricaviBud: sum(ric, 'bud'),
      costi: SP.r2(costi.reduce((s, r) => s + sum(r, 'act'), 0)),
      costiBud: SP.r2(costi.reduce((s, r) => s + sum(r, 'bud'), 0)),
      risultato: sum(fin, 'act'), risultatoBud: sum(fin, 'bud')
    };
  };

  // ---------- esportazione verso Excel ----------
  function serialeExcel(iso) {
    const p = iso.split('-').map(Number);
    return (Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(1899, 11, 30)) / 86400000;
  }
  SP.creaFileExcel = function () {
    const mov = SP.daEsportare().slice().sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.id - b.id));
    const ann = SP.annullatiDaInviare();
    if (!mov.length && !ann.length) return null;
    const XLSX = window.XLSX;
    const wb = XLSX.utils.book_new();
    const aoa = [['ID', 'Data', 'Pagamento', 'Conto', 'Conto 2', 'Entrate', 'Uscite', 'A/S', 'Auto A/S', 'Note']];
    mov.forEach((m) => aoa.push([m.id, 0, m.pagamento, m.conto, m.conto2 || '', m.entrata || '', m.uscita || '', m.as || '', m.autoAS || '', m.note || '']));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    mov.forEach((m, i) => { ws[XLSX.utils.encode_cell({ r: i + 1, c: 1 })] = { t: 'n', v: serialeExcel(m.data), z: 'dd/mm/yyyy' }; });
    ws['!cols'] = [{ wch: 10 }, { wch: 11 }, { wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 10 }, { wch: 10 }, { wch: 5 }, { wch: 8 }, { wch: 30 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Movimenti');
    const aoa2 = [['ID', 'Data annullamento', 'Motivo']];
    ann.forEach((x) => aoa2.push([x.id, 0, x.motivo || '']));
    const ws2 = XLSX.utils.aoa_to_sheet(aoa2);
    ann.forEach((x, i) => { ws2[XLSX.utils.encode_cell({ r: i + 1, c: 1 })] = { t: 'n', v: serialeExcel(x.data), z: 'dd/mm/yyyy' }; });
    ws2['!cols'] = [{ wch: 10 }, { wch: 16 }, { wch: 40 }];
    XLSX.utils.book_append_sheet(wb, ws2, 'Annullati');
    const ora = new Date();
    const nome = 'SP_movimenti_' + SP.oggiISO() + '_' + String(ora.getHours()).padStart(2, '0') + String(ora.getMinutes()).padStart(2, '0') + '.xlsx';
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return { nome: nome, blob: new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), mov: mov, ann: ann };
  };
  SP.confermaEsportazione = function (file) {
    const exportId = SP.uid();
    const ids = file.mov.map((m) => m.id);
    S.appMov.forEach((m) => { if (ids.indexOf(m.id) >= 0) { m.stato = 'esportato'; m.exportId = exportId; } });
    const annIds = file.ann.map((a) => a.id);
    S.annullati.forEach((a) => { if (annIds.indexOf(a.id) >= 0) a.exportId = exportId; });
    S.esportazioni.unshift({ exportId: exportId, data: new Date().toISOString(), file: file.nome, ids: ids, annullati: annIds, stato: 'in_attesa' });
    SP.save();
  };
  SP.annullaEsportazione = function (exportId) {
    const e = S.esportazioni.find((x) => x.exportId === exportId);
    if (!e || e.stato !== 'in_attesa') return false;
    const confermati = S.snapshot ? new Set(S.snapshot.movimenti.map((m) => m.id)) : new Set();
    if (e.ids.some((id) => confermati.has(id))) return false;
    S.appMov.forEach((m) => { if (m.exportId === exportId) { m.stato = 'da_esportare'; delete m.exportId; } });
    S.annullati.forEach((a) => { if (a.exportId === exportId) a.exportId = null; });
    S.esportazioni = S.esportazioni.filter((x) => x.exportId !== exportId);
    SP.save();
    return true;
  };

  // ---------- importazione snapshot ----------
  SP.importaSnapshot = function (testo) {
    let snap;
    try { snap = JSON.parse(testo); } catch (e) { throw new Error('Il file non è un JSON valido.'); }
    if (!snap || snap.formato !== 'sp-finance-snapshot') throw new Error('Il file non è uno snapshot di SP Finance.');
    if (!Array.isArray(snap.ce) || !Array.isArray(snap.movimenti) || !snap.pdc) throw new Error('Snapshot incompleto.');
    const ids = new Set(snap.movimenti.map((m) => m.id));
    const prima = S.appMov.length;
    const confermati = S.appMov.filter((m) => ids.has(m.id)).length;
    const nonEsportatiInExcel = S.appMov.filter((m) => ids.has(m.id) && m.stato !== 'esportato').length;
    S.appMov = S.appMov.filter((m) => !ids.has(m.id));
    S.esportazioni.forEach((e) => {
      if (e.stato === 'in_attesa' && e.ids.length && e.ids.every((id) => ids.has(id))) e.stato = 'in_excel';
      if (e.stato === 'in_attesa' && !e.ids.length) e.stato = 'in_excel';
    });
    // duplicati: stesso ID presente due volte nello snapshot
    const vis = new Set(); let dup = 0;
    snap.movimenti.forEach((m) => { if (m.id && vis.has(m.id)) dup++; vis.add(m.id); });
    S.snapshot = snap;
    S.ultimoImport = new Date().toISOString();
    // preferiti iniziali: i Conto 2 più usati
    if (!S.preferiti.length) {
      const cnt = {};
      snap.movimenti.forEach((m) => { if (m.uscita && m.conto2) { const k = m.conto + '|' + m.conto2; cnt[k] = (cnt[k] || 0) + 1; } });
      S.preferiti = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 8).map((k) => ({ conto: k.split('|')[0], conto2: k.split('|')[1] }));
    }
    SP.save();
    return {
      movimenti: snap.movimenti.length,
      excel: snap.movimenti.filter((m) => !SP.isApp(m.id)).length,
      app: snap.movimenti.filter((m) => SP.isApp(m.id)).length,
      confermati: confermati, inAttesa: prima - confermati, duplicati: dup,
      anomalie: nonEsportatiInExcel,
      quadratura: SP.quadratura()
    };
  };

  // ---------- valutazione acquisto (formule del foglio Valutazione Acquisto) ----------
  SP.valuta = function (inp) {
    const v = S.snapshot ? S.snapshot.valutazione : null;
    if (!v) return null;
    const B6 = Number(inp.importo) || 0, B7 = Number(inp.mese) || 12, B9 = Number(inp.rate) || 0;
    const B10 = (Number(inp.tan) || 0) / 100, B11 = (Number(inp.rendimento) || 0) / 100, B12 = Number(inp.orizzonte) || 0;
    const B15 = v.soglie.bufferFE, B16 = v.soglie.pesoRata, B17 = v.soglie.mesiGiallo, B18 = v.soglie.mesiRosso;
    const B21 = v.liquidita, B22 = v.obiettivoFE, B23 = v.costiPrimariMedi, B24 = v.risparmioMedio, B25 = v.margineMedio;
    const B26 = B24 * 12, B27 = v.patrimonioNetto;
    const riga = S.snapshot.ce.find((r) => r.voce === inp.categoria);
    const B46 = riga ? riga.ytdAct : null, B47 = riga ? riga.ytdBud : null;
    const pmt = (r, n, pv) => (r === 0 ? pv / n : (pv * r) / (1 - Math.pow(1 + r, -n)));
    const C30 = (B9 <= 0 || B6 <= 0) ? 0 : (B10 === 0 ? B6 / B9 : pmt(B10 / 12, B9, B6));
    const C32 = C30 * B9;
    const B34 = B21 - B6, C34 = B21 - C30, B35 = B34 - B22, C35 = C34 - B22;
    const testFE = (m) => (m < 0 ? 'ROSSO' : m < B15 * B23 ? 'GIALLO' : 'VERDE');
    const B36 = B6 <= 0 ? '' : testFE(B35), C36 = C30 <= 0 ? '' : testFE(C35);
    const C37 = B25 <= 0 ? null : C30 / B25;
    const C38 = C37 === null ? '' : C37 > B16 ? 'ROSSO' : C37 > 0.7 * B16 ? 'GIALLO' : 'VERDE';
    const B41 = B24 <= 0 ? null : B6 / B24, C41 = B24 <= 0 ? null : C32 / B24;
    const B42 = B25 <= 0 ? null : B6 / B25, C42 = B25 <= 0 ? null : C32 / B25;
    const testMesi = (x) => (x === null ? 'GIALLO' : x > B18 ? 'ROSSO' : x > B17 ? 'GIALLO' : 'VERDE');
    const B43 = testMesi(B41), C43 = testMesi(C41);
    const B44 = B6, C44 = C30 * Math.min(B9, 13 - B7);
    const B48 = riga ? B46 - B6 - B47 : null;
    const B49 = !riga ? 'n/d' : B48 < 0 ? 'GIALLO' : 'VERDE';
    const B52 = B6 * Math.pow(1 + B11, B12);
    const C57 = Math.max(0, B21 - B22), B57 = Math.max(0, B21 - B22 - B15 * B23);
    const B58 = B17 * B24, C58 = B18 * B24, B59 = 0.7 * B16 * B25, C59 = B16 * B25;
    let B60 = '';
    if (!(B6 <= 0 || C59 <= 0)) {
      if (B10 === 0) B60 = Math.ceil(B6 / C59);
      else { const r = B10 / 12; const x = 1 - (B6 * r) / C59; B60 = x > 0 ? Math.ceil(-Math.log(x) / Math.log(1 + r)) : 'n/d'; }
    }
    const B64 = B6 <= 0 ? '' : (B36 === 'ROSSO' || B43 === 'ROSSO') ? 'ROSSO' : (B36 === 'GIALLO' || B43 === 'GIALLO' || B49 === 'GIALLO') ? 'GIALLO' : 'VERDE';
    const B65 = C30 <= 0 ? '' : (C36 === 'ROSSO' || C43 === 'ROSSO' || C38 === 'ROSSO') ? 'ROSSO' : (C36 === 'GIALLO' || C43 === 'GIALLO' || C38 === 'GIALLO' || B49 === 'GIALLO') ? 'GIALLO' : 'VERDE';
    let target = '';
    if (B6 > 0) {
      if (![B36, C36, B43, C43, C38].includes('ROSSO')) target = 'Nessun test rosso: target non necessari.';
      else {
        if (B36 === 'ROSSO') target += 'Cash: riduci l\'importo sotto ' + Math.round(C57) + ' € o accumula prima liquidità. ';
        if (C36 === 'ROSSO') target += 'Anche la sola rata intacca il fondo emergenza. ';
        if (B43 === 'ROSSO') target += 'Importo alto vs risparmio: max ' + Math.round(C58) + ' € per uscire dal rosso. ';
        if (C38 === 'ROSSO') target += C59 <= 0 ? 'Rate: soglia "peso massimo rata" non impostata nel file. ' : 'Rate: servono almeno ' + B60 + ' rate (rata max ' + Math.round(C59) + ' €). ';
        if (C43 === 'ROSSO') target += 'Anche a rate il costo totale resta sopra ' + Math.round(C58) + ' € di risparmio sostenibile. ';
      }
    }
    let sugg;
    if (B6 <= 0) sugg = 'Inserisci un importo.';
    else if (B64 === 'VERDE' && B65 === 'VERDE') sugg = 'Sostenibile in entrambe le modalità: il cash evita interessi, le rate preservano liquidità.';
    else if (B64 === 'ROSSO' && B65 === 'ROSSO') sugg = 'Sconsigliato ora: vedi i target per capire quando o come diventa fattibile.';
    else if (B64 === 'ROSSO') sugg = 'Il cash è troppo pesante: valuta le rate o i target.';
    else if (B65 === 'ROSSO') sugg = 'La rata pesa troppo sul margine mensile: se compri, meglio in unica soluzione o con più rate.';
    else sugg = 'Fattibile con attenzione: controlla le voci in giallo.';
    return {
      dati: { liquidita: B21, obiettivoFE: B22, costiPrimariMedi: B23, risparmioMedio: B24, margineMedio: B25, pn: B27, ytdAct: B46, ytdBud: B47 },
      soglie: v.soglie,
      cash: { esborso: B6, costo: B6, liqDopo: B34, margineFE: B35, testFE: B36, mesiRisp: B41, mesiMarg: B42, testMesi: B43, esborsoAnno: B44, risultatoAnno: B26 - B44, pnDopo: B27 - B6, giudizio: B64 },
      rate: { rata: C30, costo: C32, interessi: C32 - B6, liqDopo: C34, margineFE: C35, testFE: C36, pesoRata: C37, testRata: C38, mesiRisp: C41, mesiMarg: C42, testMesi: C43, esborsoAnno: C44, risultatoAnno: B26 - C44, pnDopo: B27 - C32, giudizio: B65 },
      categoria: { scostamento: B48, test: B49 },
      futuro: { valore: B52, costoOpp: B52 - B6 },
      limiti: { cashVerde: B57, cashRosso: C57, risparmioVerde: B58, risparmioRosso: C58, rataVerde: B59, rataRosso: C59, rateMin: B60 },
      target: target.trim(), suggerimento: sugg
    };
  };
})();
