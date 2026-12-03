// components/Forest.jsx — "El teu bosc": capçalera viva de la pantalla d'inici.
//   <ForestScene lang name greeting log onOpenSettings settingsLabel />
//     Paisatge que segueix l'hora real (sol, lluna, estrelles) i l'estació (fulles, pètals,
//     neu, llumetes). Cada dia practicat aquesta setmana planta un arbre al turó.
//     El sol respira cada 8 s, igual que l'anell del botó Començar (.eb-breathe).
//     La part de baix es fon amb el fons de l'app.
//   <WeekForest lang log />   la setmana amb els dies practicats i el nombre d'arbres
//   ebWeekMinutes(log)        minuts practicats aquesta setmana

(function () {
  const { useState, useEffect, useRef, useMemo } = React;
  const NS = 'http://www.w3.org/2000/svg';
  const W = 340, H = 250;
  const RM = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  // ── Setmana ─────────────────────────────────────────────
  const dayKey = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  const weekStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
  // minuts per dia de la setmana actual (dl..dg)
  function weekMinutes(log) {
    const start = weekStart(), out = [0, 0, 0, 0, 0, 0, 0], done = [false, false, false, false, false, false, false];
    (log || []).forEach(x => {
      const d = new Date(x.completed_at); if (isNaN(d)) return;
      const i = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 864e5);
      if (i >= 0 && i < 7) { out[i] += Math.round((x.duration_sec || 0) / 60); done[i] = true; }
    });
    return { minutes: out, done, total: out.reduce((a, b) => a + b, 0) };
  }

  // ── Colors segons l'hora ────────────────────────────────
  const SKY = [[0,'#1C2130','#343A4C'],[5,'#262B41','#4C4861'],[6.5,'#9AA7BF','#F0C3A4'],[8,'#CBD9DF','#F5E5CD'],[12,'#D6E2E3','#F5EFE3'],[16,'#E2DBC9','#F4E2C6'],[18.5,'#E6A47C','#F2CFAB'],[20,'#5A5270','#C68B78'],[21.5,'#252A3E','#433D53'],[24,'#1C2130','#343A4C']];
  const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  function skyAt(h) {
    for (let i = 0; i < SKY.length - 1; i++) {
      const [h0, t0, b0] = SKY[i], [h1, t1, b1] = SKY[i + 1];
      if (h >= h0 && h <= h1) { const t = (h - h0) / (h1 - h0); return [mix(t0, t1, t), mix(b0, b1, t)]; }
    }
    return [SKY[0][1], SKY[0][2]];
  }
  const nightAt = (h) => h < 5 || h > 21.5 ? 1 : h < 8 ? 1 - (h - 5) / 3 : h > 17.5 ? (h - 17.5) / 4 : 0;
  const seasonOf = (m) => [2, 3, 4].includes(m) ? 'primavera' : [5, 6, 7].includes(m) ? 'estiu' : [8, 9, 10].includes(m) ? 'tardor' : 'hivern';
  const hourNow = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };

  // ── Turons (funcions, perquè els arbres hi seguin a sobre) ──
  const farY = (x) => 142 + 13 * Math.sin(x / W * Math.PI * 2.2 + 0.6);
  const midY = (x) => 168 + 9 * Math.sin(x / W * Math.PI * 2.8 + 2.2);
  const nearY = (x) => 194 + 7 * Math.sin(x / W * Math.PI * 1.8 + 4);
  const hillPath = (f) => { let d = `M0 ${f(0).toFixed(1)}`; for (let x = 8; x <= W; x += 8) d += ` L${x} ${f(x).toFixed(1)}`; return d + ` L${W} ${f(W).toFixed(1)} L${W} ${H} L0 ${H} Z`; };
  const PATHS = { far: hillPath(farY), mid: hillPath(midY), near: hillPath(nearY) };
  const sunPos = (h) => { const t = (h - 6) / 14, c = Math.min(1, Math.max(0, t)); return { vis: t > -0.03 && t < 1.03, x: 144 + 175 * c, y: 152 - Math.sin(Math.PI * c) * 92 }; };
  const moonPos = (h) => { const t = ((h - 19.5 + 24) % 24) / 11, c = Math.min(1, t); return { vis: t >= 0 && t <= 1, x: 150 + 160 * c, y: 152 - Math.sin(Math.PI * c) * 86 }; };
  const STARS = Array.from({ length: 26 }, (_, i) => ({ x: (i * 137.5) % W, y: 14 + ((i * 53) % 120), r: i % 4 === 0 ? 1.3 : 0.8, d: (i % 7) * -0.45 }));

  // ── Arbres del bosc mediterrani ─────────────────────────
  const TREE_X = [42, 88, 134, 178, 222, 264, 304];
  const KIND = ['pi', 'alzina', 'xiprer', 'pi', 'alzina', 'xiprer', 'pi'];
  const Tree = ({ kind, night }) => {
    const d = (day, nt) => mix(day, nt, night);
    const trunk = d('#6B533C', '#2C241B');
    if (kind === 'pi') return (<>
      <path d="M0 0 C1 -6 -1 -12 1 -19" stroke={trunk} strokeWidth="2.2" fill="none" strokeLinecap="round"/>
      <ellipse cx="1" cy="-21" rx="13" ry="5.5" fill={d('#5A6A3D', '#26301F')}/>
      <ellipse cx="-3" cy="-24.5" rx="8" ry="4" fill={d('#6E7E4C', '#2E3925')}/>
    </>);
    if (kind === 'xiprer') return (<>
      <path d="M0 -2 C6 -9 6 -26 0 -36 C-6 -26 -6 -9 0 -2 Z" fill={d('#3D4A28', '#1D2416')}/>
      <path d="M0 0 V-3" stroke={trunk} strokeWidth="2"/>
    </>);
    return (<>
      <path d="M0 0 V-9" stroke={trunk} strokeWidth="2.4" strokeLinecap="round"/>
      <circle cx="0" cy="-15" r="8.5" fill={d('#66763F', '#28321E')}/>
      <circle cx="-6" cy="-11.5" r="5.5" fill={d('#5A6A3D', '#242D1C')}/>
      <circle cx="6" cy="-11.5" r="5.5" fill={d('#728350', '#2C3622')}/>
    </>);
  };

  const T = {
    trees: { ca: (n) => n === 1 ? '1 arbre' : n + ' arbres', es: (n) => n === 1 ? '1 árbol' : n + ' árboles', en: (n) => n === 1 ? '1 tree' : n + ' trees' },
    week: { ca: 'La teva setmana', es: 'Tu semana', en: 'Your week' },
    caption: { ca: 'Cada dia que practiques planta un arbre al teu bosc.', es: 'Cada día que practicas planta un árbol en tu bosque.', en: 'Every day you practise plants a tree in your forest.' },
    days: { ca: ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg'], es: ['L', 'M', 'X', 'J', 'V', 'S', 'D'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] },
    long: { ca: ['Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte', 'Diumenge'], es: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'], en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] },
  };

  // ── Partícules segons l'estació (canvas) ─────────────────
  function useParticles(canvasRef, hour, season) {
    useEffect(() => {
      const cv = canvasRef.current; if (!cv) return;
      const cx = cv.getContext('2d'); if (!cx) return;
      const rm = RM();
      let cw = 0, ch = 0, raf = 0, visible = true, alive = true;
      const fit = () => { const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; cw = r.width; ch = r.height; cv.width = Math.max(1, cw * d); cv.height = Math.max(1, ch * d); cx.setTransform(d, 0, 0, d, 0, 0); };
      fit();
      const night = nightAt(hour);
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
      const parts = Array.from({ length: { fulla: 9, petal: 13, neu: 38, pols: 16, cuquet: 11 }[kind] }, () => spawn(true));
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
    }, [hour >= 0 ? Math.round(nightAt(hour) * 2) : 0, season]);
  }

  const SEEN_KEY = 'elbosc-forest-seen';

  const ForestScene = ({ lang = 'ca', name = '', greeting = '', log = [], onOpenSettings, settingsLabel }) => {
    const [hour, setHour] = useState(hourNow);
    const season = seasonOf(new Date().getMonth());
    const canvasRef = useRef(null);
    const sceneRef = useRef(null);
    const farRef = useRef(null), midRef = useRef(null), helloRef = useRef(null);
    const [tip, setTip] = useState(null);
    const wk = useMemo(() => weekMinutes(log), [log]);
    // El sol es mou: s'actualitza cada 5 minuts
    useEffect(() => { const iv = setInterval(() => setHour(hourNow()), 5 * 60 * 1000); return () => clearInterval(iv); }, []);
    useParticles(canvasRef, hour, season);

    // Arbres nous des de l'última vegada → creixen; el primer cop del dia, tots
    const week = dayKey(weekStart());
    const [grow] = useState(() => {
      let seen = null; try { seen = JSON.parse(localStorage.getItem(SEEN_KEY)); } catch (e) {}
      const intro = (() => { try { return !sessionStorage.getItem('elbosc-forest-intro'); } catch (e) { return true; } })();
      const prev = seen && seen.week === week ? seen.done : [];
      return wk.done.map((on, i) => on && (intro || !prev[i]));
    });
    useEffect(() => {
      try { localStorage.setItem(SEEN_KEY, JSON.stringify({ week, done: wk.done })); sessionStorage.setItem('elbosc-forest-intro', '1'); } catch (e) {}
    }, [week, wk.done.join()]);

    // Parallax en lliscar l'inici
    useEffect(() => {
      const sc = sceneRef.current && sceneRef.current.closest('.yb-scroll');
      if (!sc || RM()) return;
      const on = () => {
        const s = Math.min(sc.scrollTop, 250);
        if (farRef.current) farRef.current.style.transform = `translateY(${s * .35}px)`;
        if (midRef.current) midRef.current.style.transform = `translateY(${s * .18}px)`;
        if (helloRef.current) helloRef.current.style.opacity = Math.max(0, 1 - s / 140);
      };
      sc.addEventListener('scroll', on, { passive: true });
      return () => sc.removeEventListener('scroll', on);
    }, []);

    const n = nightAt(hour), [top, bot] = skyAt(hour), s = sunPos(hour), m = moonPos(hour);
    const edge = Math.abs((hour - 13) / 7);
    const night = n > 0.55;
    const dateStr = new Date().toLocaleDateString(lang === 'ca' ? 'ca-ES' : lang, { weekday: 'long', day: 'numeric', month: 'long' });
    let k = 0;

    const showTip = (i, e) => {
      const r = e.currentTarget.getBoundingClientRect(), sr = sceneRef.current.getBoundingClientRect();
      setTip({ i, x: r.left + r.width / 2 - sr.left, y: r.top - sr.top - 4, at: Date.now() });
    };
    useEffect(() => { if (!tip) return; const t = setTimeout(() => setTip(null), 2000); return () => clearTimeout(t); }, [tip && tip.at]);

    return (
      <div ref={sceneRef} className={'eb-forest' + (night ? ' night' : '')}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="eb-forest-sky">
          <defs>
            <linearGradient id="ebf-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top}/><stop offset="1" stopColor={bot}/></linearGradient>
            <radialGradient id="ebf-sun"><stop offset="0" stopColor="#FFE7B8" stopOpacity=".9"/><stop offset="1" stopColor="#FFE7B8" stopOpacity="0"/></radialGradient>
            <radialGradient id="ebf-moon"><stop offset="0" stopColor="#F3EEDD" stopOpacity=".55"/><stop offset="1" stopColor="#F3EEDD" stopOpacity="0"/></radialGradient>
          </defs>
          <rect width={W} height={H} fill="url(#ebf-sky)"/>
          <g opacity={Math.max(0, n * 1.1 - 0.1).toFixed(2)}>
            {STARS.map((st, i) => <circle key={i} className="eb-star" cx={st.x} cy={st.y} r={st.r} fill="#F4EEDC" style={{ animationDelay: st.d + 's' }}/>)}
          </g>
          <g className="eb-orb" style={{ transform: `translate(${m.x}px, ${m.vis ? m.y : 240}px)`, opacity: m.vis ? 1 : 0 }}>
            <circle className="eb-halo" r="34" fill="url(#ebf-moon)"/><circle r="13" fill="#F1EAD8"/>
          </g>
          <g className="eb-orb" style={{ transform: `translate(${s.x}px, ${s.vis ? s.y : 240}px)`, opacity: s.vis ? 1 : 0 }}>
            <circle className="eb-halo" r="44" fill="url(#ebf-sun)"/><circle r="17" fill={mix('#F4CE86', '#E68E62', Math.min(1, edge * edge))}/>
          </g>
          <g ref={farRef}><path d={PATHS.far} fill={mix('#C8C2A0', '#3C434C', n)}/></g>
          <g ref={midRef}>
            <path d={PATHS.mid} fill={mix('#A7B38A', '#303C2C', n)}/>
            {wk.done.map((on, i) => {
              if (!on) return null;
              const delay = grow[i] ? (0.25 + (k++) * 0.12) + 's' : null;
              return (
                <g key={i} transform={`translate(${TREE_X[i]} ${(midY(TREE_X[i]) + 1.5).toFixed(1)}) scale(1.35)`}>
                  <g className={'eb-tree' + (grow[i] && !RM() ? ' grow' : '')} style={delay ? { animationDelay: delay } : null}
                    onClick={(e) => showTip(i, e)} role="img" aria-label={T.long[lang][i] + ' · ' + wk.minutes[i] + ' min'}>
                    <Tree kind={KIND[i]} night={n}/>
                  </g>
                </g>
              );
            })}
          </g>
          <path d={PATHS.near} fill={mix('#BDC59F', '#3A4636', n)}/>
        </svg>
        <canvas ref={canvasRef} className="eb-forest-fx" aria-hidden="true"/>
        <div className="eb-forest-fade" aria-hidden="true"/>
        {tip && <div className="eb-forest-tip" style={{ left: tip.x, top: tip.y }}>{T.long[lang][tip.i]} · {wk.minutes[tip.i]} min</div>}
        <div ref={helloRef} className="eb-forest-hello">
          <div className="eb-forest-date">{dateStr}</div>
          <h1>{greeting},<br/><em>{name}</em></h1>
        </div>
        <button className="eb-forest-gear" onClick={onOpenSettings} aria-label={settingsLabel}>
          <Icon name="settings" size={20} color="var(--ink-soft)"/>
        </button>
      </div>
    );
  };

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

  Object.assign(window, { ForestScene, WeekForest, ebWeekMinutes: (log) => weekMinutes(log).total });
})();
