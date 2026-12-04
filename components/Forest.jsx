// components/Forest.jsx — "El teu bosc": el paisatge viu de l'app.
//   <ForestScene lang name greeting log onOpenSettings settingsLabel />  capçalera gran de l'inici
//   <ForestHeader eyebrow title>…</ForestHeader>   capçalera de Postures, Calendari, Diari i safata del xat
//   <ForestBand>…</ForestBand>                     franja de cel darrere la capçalera d'una conversa
//   <WeekForest lang log />                        la setmana amb els dies practicats i els arbres
//   EBForest.setLog(log)                           l'app hi passa el registre de pràctiques (arbres)
//   ebWeekMinutes(log)                             minuts practicats aquesta setmana
//
//   El cel segueix l'hora real i la posta i sortida del sol de cada dia de l'any (a Catalunya).
//   Cada estació té els seus colors: primavera verda i florida, estiu daurat, tardor ocre
//   i hivern amb neu. També canvia el que cau: pètals, pols de llum o cuques, fulles o neu.
//   Cada dia practicat aquesta setmana planta un arbre al turó.
//   Per provar-ho: ?estacio=primavera|estiu|tardor|hivern i/o ?hora=21.5 a l'adreça.

(function () {
  const { useState, useEffect, useRef, useMemo } = React;
  const W = 340;
  const RM = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  // ── Prova d'estació / hora per l'adreça ────────────────
  const QS = (() => { try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(''); } })();
  const SEASONS = ['primavera', 'estiu', 'tardor', 'hivern'];
  const forcedSeason = SEASONS.includes(QS.get('estacio')) ? QS.get('estacio') : null;
  const forcedHour = QS.get('hora') !== null && !isNaN(parseFloat(QS.get('hora'))) ? Math.min(23.99, Math.max(0, parseFloat(QS.get('hora')))) : null;
  const seasonNow = () => forcedSeason || (m => [2, 3, 4].includes(m) ? 'primavera' : [5, 6, 7].includes(m) ? 'estiu' : [8, 9, 10].includes(m) ? 'tardor' : 'hivern')(new Date().getMonth());
  const hourNow = () => { if (forcedHour !== null) return forcedHour; const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  // Dia de l'any que fa servir el sol (si es prova una estació, el dia central d'aquella estació)
  const dayOfYear = () => {
    if (forcedSeason) return { primavera: 105, estiu: 196, tardor: 288, hivern: 15 }[forcedSeason];
    const d = new Date(); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
  };

  // ── Sortida i posta del sol (latitud de Barcelona) ─────
  function sunTimes() {
    const N = dayOfYear(), lat = 41.4 * Math.PI / 180;
    const decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + N) / 365);
    const h0 = Math.acos(Math.max(-1, Math.min(1, -Math.tan(lat) * Math.tan(decl))));
    const half = (h0 * 180 / Math.PI) / 15;
    // migdia solar ~12:51 (hora d'hivern); a l'estiu, una hora més
    let dst = 0;
    if (forcedSeason) dst = forcedSeason === 'estiu' || forcedSeason === 'primavera' ? 1 : forcedSeason === 'tardor' ? 1 : 0;
    else { const y = new Date().getFullYear(); const jan = new Date(y, 0, 1).getTimezoneOffset(); dst = new Date().getTimezoneOffset() < jan ? 1 : 0; }
    const noon = 12.85 + dst;
    return { sr: noon - half, ss: noon + half, noon };
  }

  // ── Colors ─────────────────────────────────────────────
  const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); t = Math.max(0, Math.min(1, t)); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const NIGHT = ['#1C2130', '#343A4C'];
  function skyKeys({ sr, ss, noon }) {
    return [[0, ...NIGHT], [sr - 1.6, '#262B41', '#4C4861'], [sr, '#9AA7BF', '#F0C3A4'], [sr + 1.4, '#CBD9DF', '#F5E5CD'],
      [noon, '#D6E2E3', '#F5EFE3'], [ss - 2.2, '#E2DBC9', '#F4E2C6'], [ss, '#E6A47C', '#F2CFAB'], [ss + 1.3, '#5A5270', '#C68B78'],
      [ss + 2.6, '#252A3E', '#433D53'], [24, ...NIGHT]];
  }
  function skyAt(h, st, season) {
    const K = skyKeys(st);
    let c = [K[0][1], K[0][2]];
    for (let i = 0; i < K.length - 1; i++) {
      const [h0, t0, b0] = K[i], [h1, t1, b1] = K[i + 1];
      if (h >= h0 && h <= h1) { const t = h1 > h0 ? (h - h0) / (h1 - h0) : 0; c = [mix(t0, t1, t), mix(b0, b1, t)]; break; }
    }
    // to de cada estació durant el dia
    const tint = { primavera: '#D9EBDD', estiu: '#C9E0EE', tardor: '#EBD7BD', hivern: '#D3D9DF' }[season];
    const day = 1 - nightAt(h, st);
    return [mix(c[0], tint, 0.3 * day), c[1]];
  }
  function nightAt(h, { sr, ss }) {
    if (h < sr - 1.6 || h > ss + 2.6) return 1;
    if (h < sr + 1) return 1 - (h - (sr - 1.6)) / 2.6;
    if (h > ss - 0.8) return (h - (ss - 0.8)) / 3.4;
    return 0;
  }

  // Paleta de cada estació: turons i arbres (pi pinyoner, alzina, xiprer)
  const PAL = {
    primavera: { far: '#C4CFA0', mid: '#9DB77E', near: '#B8CD95', pi: ['#5E7440', '#738A4E'], alzina: ['#6F8A45', '#5E7A3C', '#82A055'], xiprer: '#425530', flower: '#F1C4CC' },
    estiu:     { far: '#D8C894', mid: '#BBB47B', near: '#D5CB9B', pi: ['#56663A', '#6A7A47'], alzina: ['#66763F', '#5A6A3D', '#728350'], xiprer: '#3D4A28' },
    tardor:    { far: '#CDB48E', mid: '#B29A66', near: '#CAB78F', pi: ['#5A6A3D', '#6E7E4C'], alzina: ['#C4873D', '#A86F33', '#D39B4A'], xiprer: '#3D4A28' },
    hivern:    { far: '#C6CBC7', mid: '#A9B1A4', near: '#D8DBD4', pi: ['#4E5D38', '#5F6E45'], alzina: ['#5C6B40', '#51603A', '#66764A'], xiprer: '#36432A', snow: true },
  };
  const HILL_NIGHT = { far: '#3C434C', mid: '#303C2C', near: '#3A4636' };

  // ── Turons: es calculen per a l'alçada de cada capçalera ──
  //   hills: on comencen els tres turons (fracció de l'alçada); més avall a les capçaleres petites
  function geometry(vh, hills) {
    const [h0, h1, h2] = hills;
    const far = (x) => vh * h0 + vh * 0.052 * Math.sin(x / W * Math.PI * 2.2 + 0.6);
    const mid = (x) => vh * h1 + vh * 0.036 * Math.sin(x / W * Math.PI * 2.8 + 2.2);
    const near = (x) => vh * h2 + vh * 0.028 * Math.sin(x / W * Math.PI * 1.8 + 4);
    const top = (f) => { let d = `M0 ${f(0).toFixed(1)}`; for (let x = 8; x <= W; x += 8) d += ` L${x} ${f(x).toFixed(1)}`; return d + ` L${W} ${f(W).toFixed(1)}`; };
    const fill = (f) => top(f) + ` L${W} ${vh} L0 ${vh} Z`;
    return { far, mid, near, paths: { far: fill(far), mid: fill(mid), near: fill(near), farTop: top(far), midTop: top(mid) }, horizon: vh * (h0 + 0.042), amp: vh * (h0 + 0.042 - 0.24) };
  }
  const STARS = Array.from({ length: 26 }, (_, i) => ({ x: (i * 137.5) % W, f: ((i * 53) % 120) / 250 + 0.05, r: i % 4 === 0 ? 1.3 : 0.8, d: (i % 7) * -0.45 }));

  // ── Setmana ────────────────────────────────────────────
  const weekStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
  const dayKey = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  function weekMinutes(log) {
    const start = weekStart(), out = [0, 0, 0, 0, 0, 0, 0], done = [false, false, false, false, false, false, false];
    (log || []).forEach(x => {
      const d = new Date(x.completed_at); if (isNaN(d)) return;
      const i = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 864e5);
      if (i >= 0 && i < 7) { out[i] += Math.round((x.duration_sec || 0) / 60); done[i] = true; }
    });
    return { minutes: out, done, total: out.reduce((a, b) => a + b, 0) };
  }

  // Registre de pràctiques compartit (perquè totes les pestanyes mostrin els mateixos arbres)
  const EBForest = {
    log: [],
    hour: hourNow,       // hora del paisatge (la real, o la de ?hora= per provar)
    setLog(log) { this.log = log || []; try { window.dispatchEvent(new Event('elbosc-forest-log')); } catch (e) {} },
  };
  function useSharedLog(given) {
    const [log, setLog] = useState(given || EBForest.log);
    useEffect(() => { if (given) { setLog(given); return; } const r = () => setLog(EBForest.log); window.addEventListener('elbosc-forest-log', r); return () => window.removeEventListener('elbosc-forest-log', r); }, [given]);
    return log;
  }

  // ── Arbres del bosc mediterrani ────────────────────────
  const TREE_X = [42, 88, 134, 178, 222, 264, 304];
  const KIND = ['pi', 'alzina', 'xiprer', 'pi', 'alzina', 'xiprer', 'pi'];
  const Tree = ({ kind, night, pal }) => {
    const d = (c) => mix(c, '#1F2618', night * 0.78);
    const trunk = d('#6B533C');
    const snow = pal.snow ? mix('#FFFFFF', '#C9D2DC', night) : null;
    if (kind === 'pi') return (<>
      <path d="M0 0 C1 -6 -1 -12 1 -19" stroke={trunk} strokeWidth="2.2" fill="none" strokeLinecap="round"/>
      <ellipse cx="1" cy="-21" rx="13" ry="5.5" fill={d(pal.pi[0])}/>
      <ellipse cx="-3" cy="-24.5" rx="8" ry="4" fill={d(pal.pi[1])}/>
      {snow && <ellipse cx="-2" cy="-27.5" rx="7" ry="1.8" fill={snow}/>}
      {pal.flower && <><circle cx="-8" cy="-22" r="1.3" fill={pal.flower}/><circle cx="7" cy="-20" r="1.2" fill={pal.flower}/></>}
    </>);
    if (kind === 'xiprer') return (<>
      <path d="M0 -2 C6 -9 6 -26 0 -36 C-6 -26 -6 -9 0 -2 Z" fill={d(pal.xiprer)}/>
      <path d="M0 0 V-3" stroke={trunk} strokeWidth="2"/>
      {snow && <path d="M0 -36 C2 -33 3 -30 2.6 -28 C1 -29 -1 -29 -2.6 -28 C-3 -30 -2 -33 0 -36 Z" fill={snow}/>}
    </>);
    return (<>
      <path d="M0 0 V-9" stroke={trunk} strokeWidth="2.4" strokeLinecap="round"/>
      <circle cx="0" cy="-15" r="8.5" fill={d(pal.alzina[0])}/>
      <circle cx="-6" cy="-11.5" r="5.5" fill={d(pal.alzina[1])}/>
      <circle cx="6" cy="-11.5" r="5.5" fill={d(pal.alzina[2])}/>
      {snow && <ellipse cx="0" cy="-22.5" rx="6.5" ry="2" fill={snow}/>}
      {pal.flower && <><circle cx="-3" cy="-18" r="1.4" fill={pal.flower}/><circle cx="4" cy="-14" r="1.3" fill={pal.flower}/><circle cx="-6" cy="-12" r="1.2" fill={pal.flower}/></>}
    </>);
  };

  const T = {
    trees: { ca: (n) => n === 1 ? '1 arbre' : n + ' arbres', es: (n) => n === 1 ? '1 árbol' : n + ' árboles', en: (n) => n === 1 ? '1 tree' : n + ' trees' },
    week: { ca: 'La teva setmana', es: 'Tu semana', en: 'Your week' },
    caption: { ca: 'Cada dia que practiques planta un arbre al teu bosc.', es: 'Cada día que practicas planta un árbol en tu bosque.', en: 'Every day you practise plants a tree in your forest.' },
    days: { ca: ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg'], es: ['L', 'M', 'X', 'J', 'V', 'S', 'D'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] },
    long: { ca: ['Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte', 'Diumenge'], es: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'], en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] },
  };

  // ── Partícules segons l'estació (canvas) ───────────────
  function useParticles(canvasRef, night, season, amount) {
    useEffect(() => {
      const cv = canvasRef.current; if (!cv || !amount) return;
      const cx = cv.getContext('2d'); if (!cx) return;
      const rm = RM();
      let cw = 0, ch = 0, raf = 0, visible = true, alive = true;
      const fit = () => { const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; cw = r.width; ch = r.height; cv.width = Math.max(1, cw * d); cv.height = Math.max(1, ch * d); cx.setTransform(d, 0, 0, d, 0, 0); };
      fit();
      const kind = season === 'estiu' ? (night > 0.5 ? 'cuquet' : 'pols') : { tardor: 'fulla', primavera: 'petal', hivern: 'neu' }[season];
      const rnd = (a, b) => a + Math.random() * (b - a);
      const spawn = (initial) => {
        const p = { x: rnd(0, cw), y: initial ? rnd(0, ch) : -8, ph: rnd(0, 6.28), rot: rnd(0, 6.28) };
        if (kind === 'fulla') Object.assign(p, { vy: rnd(.25, .5), r: rnd(3.5, 5.5), vr: rnd(-.03, .03), col: ['#C9773F', '#B8744A', '#D9A441', '#8C5232', '#A9935A'][Math.floor(rnd(0, 5))] });
        if (kind === 'petal') Object.assign(p, { vy: rnd(.2, .4), r: rnd(2.2, 3.4), vr: rnd(-.05, .05), col: ['#EECBC2', '#F4DDD6', '#E9B8AE'][Math.floor(rnd(0, 3))] });
        if (kind === 'neu') Object.assign(p, { vy: rnd(.25, .6), r: rnd(.9, 2.2) });
        if (kind === 'pols') Object.assign(p, { vy: -rnd(.05, .15), r: rnd(.8, 1.6), y: initial ? rnd(0, ch) : ch + 4 });
        if (kind === 'cuquet') Object.assign(p, { vy: 0, r: rnd(1.2, 2), y: rnd(ch * .45, ch * .85), vx: rnd(-.2, .2) });
        return p;
      };
      const base = { fulla: 9, petal: 13, neu: 38, pols: 16, cuquet: 11 }[kind];
      const parts = Array.from({ length: Math.max(3, Math.round(base * amount)) }, () => spawn(true));
      const draw = () => {
        cx.clearRect(0, 0, cw, ch);
        parts.forEach((p, i) => {
          if (!rm) {
            p.ph += .02;
            if (kind === 'cuquet') { p.x += p.vx + Math.sin(p.ph) * .25; p.y += Math.cos(p.ph * .7) * .2; if (p.x < -5) p.x = cw + 5; if (p.x > cw + 5) p.x = -5; }
            else { p.y += p.vy; p.x += Math.sin(p.ph) * (kind === 'neu' ? .25 : .55); if (p.vr) p.rot += p.vr; }
            if (p.y > ch + 10 || p.y < -12) parts[i] = spawn(false);
          }
          cx.save(); cx.translate(p.x, p.y);
          if (kind === 'fulla' || kind === 'petal') {
            cx.rotate(p.rot); cx.globalAlpha = (kind === 'fulla' ? .9 : .85) * (1 - night * .45);
            cx.fillStyle = p.col; cx.beginPath(); cx.ellipse(0, 0, p.r, p.r * (kind === 'fulla' ? .48 : .62), 0, 0, Math.PI * 2); cx.fill();
            if (kind === 'fulla') { cx.strokeStyle = 'rgba(70,40,20,.35)'; cx.lineWidth = .6; cx.beginPath(); cx.moveTo(-p.r, 0); cx.lineTo(p.r, 0); cx.stroke(); }
          } else if (kind === 'neu') { cx.globalAlpha = .9; cx.fillStyle = '#FFFFFF'; cx.beginPath(); cx.arc(0, 0, p.r, 0, Math.PI * 2); cx.fill(); }
          else if (kind === 'pols') { cx.globalAlpha = .55 + Math.sin(p.ph * 2) * .25; cx.fillStyle = '#F5D88E'; cx.beginPath(); cx.arc(0, 0, p.r, 0, Math.PI * 2); cx.fill(); }
          else { cx.globalAlpha = .35 + Math.max(0, Math.sin(p.ph * 2.2)) * .65; cx.shadowColor = '#E9F28A'; cx.shadowBlur = 8; cx.fillStyle = '#EEF5A0'; cx.beginPath(); cx.arc(0, 0, p.r, 0, Math.PI * 2); cx.fill(); }
          cx.restore();
        });
      };
      // Només anima quan es veu (no gasta bateria en segon pla)
      const loop = () => { draw(); raf = alive && visible && !document.hidden ? requestAnimationFrame(loop) : 0; };
      const kick = () => { if (rm) { draw(); return; } if (!raf && alive) raf = requestAnimationFrame(loop); };
      let io = null;
      if (window.IntersectionObserver) { io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }); io.observe(cv); }
      const onVis = () => kick();
      const onResize = () => { fit(); kick(); };
      document.addEventListener('visibilitychange', onVis);
      window.addEventListener('resize', onResize);
      kick();
      return () => { alive = false; cancelAnimationFrame(raf); io && io.disconnect(); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('resize', onResize); };
    }, [Math.round(night * 2), season, amount]);
  }

  const SEEN_KEY = 'elbosc-forest-seen';
  let gid = 0;

  // ── El paisatge (comú a totes les capçaleres) ──────────
  //   height: alçada en px · vh: alçada del dibuix · trees: mostra els arbres · particles: quantitat (0–1)
  const HOME_HILLS = [0.568, 0.672, 0.776];
  const Landscape = ({ height, vh = 250, hills = HOME_HILLS, log: givenLog, trees = true, particles = 1, treeScale = 1.35, fadeH, className = '', lang = 'ca', children }) => {
    const [hour, setHour] = useState(hourNow);
    const season = seasonNow();
    const st = useMemo(sunTimes, [Math.floor(hour)]);
    const pal = PAL[season];
    const geo = useMemo(() => geometry(vh, hills), [vh, hills.join()]);
    const id = useMemo(() => 'ebf' + (++gid), []);
    const canvasRef = useRef(null), rootRef = useRef(null), farRef = useRef(null), midRef = useRef(null);
    const log = useSharedLog(givenLog);
    const wk = useMemo(() => weekMinutes(log), [log]);
    const [tip, setTip] = useState(null);
    useEffect(() => { if (forcedHour !== null) return; const iv = setInterval(() => setHour(hourNow()), 5 * 60 * 1000); return () => clearInterval(iv); }, []);
    const n = nightAt(hour, st);
    useParticles(canvasRef, n, season, particles);

    // Arbres nous des de l'última vegada → creixen; el primer cop de la sessió, tots
    const week = dayKey(weekStart());
    const [grow] = useState(() => {
      if (!trees) return [];
      let seen = null; try { seen = JSON.parse(localStorage.getItem(SEEN_KEY)); } catch (e) {}
      const intro = (() => { try { return !sessionStorage.getItem('elbosc-forest-intro'); } catch (e) { return true; } })();
      const prev = seen && seen.week === week ? seen.done : [];
      return wk.done.map((on, i) => on && (intro || !prev[i]));
    });
    useEffect(() => {
      if (!trees || !log.length) return;
      try { localStorage.setItem(SEEN_KEY, JSON.stringify({ week, done: wk.done })); sessionStorage.setItem('elbosc-forest-intro', '1'); } catch (e) {}
    }, [week, wk.done.join()]);

    // Parallax en lliscar la pantalla
    useEffect(() => {
      const sc = rootRef.current && rootRef.current.closest('.yb-scroll');
      if (!sc || RM()) return;
      const on = () => {
        const s = Math.min(sc.scrollTop, height);
        if (farRef.current) farRef.current.style.transform = `translateY(${s * .35}px)`;
        if (midRef.current) midRef.current.style.transform = `translateY(${s * .18}px)`;
        rootRef.current && rootRef.current.style.setProperty('--eb-hello-op', Math.max(0, 1 - s / (height * 0.5)).toFixed(2));
      };
      sc.addEventListener('scroll', on, { passive: true });
      return () => sc.removeEventListener('scroll', on);
    }, [height]);
    useEffect(() => { if (!tip) return; const t = setTimeout(() => setTip(null), 2000); return () => clearTimeout(t); }, [tip && tip.at]);

    const [top, bot] = skyAt(hour, st, season);
    const day = Math.max(0, Math.min(1, (hour - st.sr) / (st.ss - st.sr)));
    const sunVis = hour > st.sr - 0.4 && hour < st.ss + 0.4;
    const sun = { x: 144 + 175 * day, y: geo.horizon - Math.sin(Math.PI * day) * geo.amp };
    const nightLen = 24 - (st.ss - st.sr) - 1;
    const mt = (((hour - (st.ss + 0.5)) + 24) % 24) / nightLen;
    const moonVis = mt >= 0 && mt <= 1;
    const moon = { x: 150 + 160 * Math.min(1, mt), y: geo.horizon - Math.sin(Math.PI * Math.min(1, mt)) * geo.amp * 0.93 };
    const edge = Math.abs((hour - st.noon) / ((st.ss - st.sr) / 2));
    const snowCap = pal.snow ? mix('#FFFFFF', '#AEB8C6', n) : null;
    const showTip = (i, e) => {
      const r = e.currentTarget.getBoundingClientRect(), sr = rootRef.current.getBoundingClientRect();
      setTip({ i, x: r.left + r.width / 2 - sr.left, y: r.top - sr.top - 4, at: Date.now() });
    };
    let k = 0;

    return (
      <div ref={rootRef} className={'eb-forest ' + className + (n > 0.55 ? ' night' : '')} style={{ height }} data-season={season}>
        <svg viewBox={`0 0 ${W} ${vh}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="eb-forest-sky">
          <defs>
            <linearGradient id={id + 's'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top}/><stop offset="1" stopColor={bot}/></linearGradient>
            <radialGradient id={id + 'u'}><stop offset="0" stopColor="#FFE7B8" stopOpacity=".9"/><stop offset="1" stopColor="#FFE7B8" stopOpacity="0"/></radialGradient>
            <radialGradient id={id + 'm'}><stop offset="0" stopColor="#F3EEDD" stopOpacity=".55"/><stop offset="1" stopColor="#F3EEDD" stopOpacity="0"/></radialGradient>
          </defs>
          <rect width={W} height={vh} fill={`url(#${id}s)`}/>
          <g opacity={Math.max(0, n * 1.1 - 0.1).toFixed(2)}>
            {STARS.map((s, i) => <circle key={i} className="eb-star" cx={s.x} cy={(s.f * vh).toFixed(1)} r={s.r} fill="#F4EEDC" style={{ animationDelay: s.d + 's' }}/>)}
          </g>
          <g className="eb-orb" style={{ transform: `translate(${moon.x}px, ${moonVis ? moon.y : vh}px)`, opacity: moonVis ? 1 : 0 }}>
            <circle className="eb-halo" r={vh * 0.136} fill={`url(#${id}m)`}/><circle r={Math.max(8, vh * 0.052)} fill="#F1EAD8"/>
          </g>
          <g className="eb-orb" style={{ transform: `translate(${sun.x}px, ${sunVis ? sun.y : vh}px)`, opacity: sunVis ? 1 : 0 }}>
            <circle className="eb-halo" r={vh * 0.176} fill={`url(#${id}u)`}/><circle r={Math.max(10, vh * 0.068)} fill={mix('#F4CE86', '#E68E62', Math.min(1, edge * edge))}/>
          </g>
          <g ref={farRef}>
            <path d={geo.paths.far} fill={mix(pal.far, HILL_NIGHT.far, n)}/>
            {snowCap && <path d={geo.paths.farTop} fill="none" stroke={snowCap} strokeWidth="4" strokeLinecap="round" opacity=".85"/>}
          </g>
          <g ref={midRef}>
            <path d={geo.paths.mid} fill={mix(pal.mid, HILL_NIGHT.mid, n)}/>
            {snowCap && <path d={geo.paths.midTop} fill="none" stroke={snowCap} strokeWidth="3" strokeLinecap="round" opacity=".7"/>}
            {trees && wk.done.map((on, i) => {
              if (!on) return null;
              const g = grow[i] && !RM();
              const delay = g ? (0.25 + (k++) * 0.12) + 's' : null;
              return (
                <g key={i} transform={`translate(${TREE_X[i]} ${(geo.mid(TREE_X[i]) + 1.5).toFixed(1)}) scale(${treeScale})`}>
                  <g className={'eb-tree' + (g ? ' grow' : '')} style={delay ? { animationDelay: delay } : null}
                    onClick={(e) => showTip(i, e)} role="img" aria-label={T.long[lang][i] + ' · ' + wk.minutes[i] + ' min'}>
                    <Tree kind={KIND[i]} night={n} pal={pal}/>
                  </g>
                </g>
              );
            })}
          </g>
          <path d={geo.paths.near} fill={mix(pal.near, HILL_NIGHT.near, n)}/>
        </svg>
        {particles > 0 && <canvas ref={canvasRef} className="eb-forest-fx" aria-hidden="true"/>}
        <div className="eb-forest-fade" style={fadeH ? { height: fadeH } : null} aria-hidden="true"/>
        {tip && <div className="eb-forest-tip" style={{ left: tip.x, top: tip.y }}>{T.long[lang][tip.i]} · {wk.minutes[tip.i]} min</div>}
        {children}
      </div>
    );
  };

  // Capçalera gran de l'inici
  const ForestScene = ({ lang = 'ca', name = '', greeting = '', log, onOpenSettings, settingsLabel }) => {
    const dateStr = new Date().toLocaleDateString(lang === 'ca' ? 'ca-ES' : lang, { weekday: 'long', day: 'numeric', month: 'long' });
    return (
      <Landscape height={270} vh={250} log={log} lang={lang} className="eb-forest-home">
        <div className="eb-forest-hello">
          <div className="eb-forest-date">{dateStr}</div>
          <h1>{greeting},<br/><em>{name}</em></h1>
        </div>
        <button className="eb-forest-gear" onClick={onOpenSettings} aria-label={settingsLabel}>
          <Icon name="settings" size={20} color="var(--ink-soft)"/>
        </button>
      </Landscape>
    );
  };

  // Capçalera de les altres pestanyes: el mateix bosc, més baix
  const ForestHeader = ({ lang = 'ca', eyebrow, title, children }) => (
    <Landscape height={196} vh={196} hills={[0.66, 0.75, 0.85]} lang={lang} treeScale={1.1} particles={0.7} fadeH={84} className="eb-forest-header">
      <div className="eb-forest-hello">
        {eyebrow && <div className="eb-forest-date">{eyebrow}</div>}
        <h1>{title}</h1>
      </div>
      {children}
    </Landscape>
  );

  // Franja de cel darrere la capçalera d'una conversa
  const ForestBand = ({ children }) => (
    <Landscape height="auto" vh={124} hills={[0.8, 0.88, 0.95]} trees={false} particles={0.45} fadeH={34} className="eb-forest-band">
      <div className="eb-forest-band-content">{children}</div>
    </Landscape>
  );

  const WeekForest = ({ lang = 'ca', log = [] }) => {
    const wk = useMemo(() => weekMinutes(log), [log]);
    const todayIdx = (new Date().getDay() + 6) % 7;
    const count = wk.done.filter(Boolean).length;
    return (
      <div className="yb-card eb-week">
        <div className="eb-week-top">
          <span className="eb-week-label">{T.week[lang]}</span>
          <span className="eb-week-trees">{T.trees[lang](count)}</span>
        </div>
        <div className="eb-week-days">
          {T.days[lang].map((d, i) => (
            <div key={i} className={'eb-day' + (wk.done[i] ? ' done' : '') + (i === todayIdx ? ' today' : '')}
              aria-label={T.long[lang][i] + (wk.done[i] ? ' · ' + wk.minutes[i] + ' min' : '')}>
              <i/>{d}
            </div>
          ))}
        </div>
        <p>{T.caption[lang]}</p>
      </div>
    );
  };

  Object.assign(window, { ForestScene, ForestHeader, ForestBand, WeekForest, EBForest, ebWeekMinutes: (log) => weekMinutes(log).total });
})();
