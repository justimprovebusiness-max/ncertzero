/**
 * NCERTZero BioScope — NCERT Biology Line-by-Line Hindi Voice Reader (v6.3)
 * Features:
 *  - 100% Verbatim NCERT Class 11 Ch 1-19 + ALL 32/32 NEET UG 2027 Chapters (Class 11 Ch 1-19 + Class 12 Ch 1-13) (Reprint 2026-27: 27 chapters, 384 topics, 6,682 exact lines)
 *  - Strict NEET UG 2027 Syllabus Filter (32 chapters only — excludes 6 deleted chapters)
 *  - LIVE Progressive "Zero's board" SVG Diagrams (layer-by-layer reveal synced with Zero's voice!)
 *  - Dynamic Live Rough-Work Notebook Board for every other topic
 *  - LIVE Animated Book-Marking synced to current line: wavy underlines, ★ star-boxes, ovals, handwritten margin notes, ★ NEET PYQ tags
 *  - With Zero / On my own mode toggle, dual-voice en-IN -> hi-IN audio, speed 0.85x-1.5x, BYOK Gemini AI deep Hinglish
 *  - "5 बातें, जो NEET पूछता है" revision card, Trap-Choice Recall ("यही TRAP है"), & +10 XP Test Mode
 */
(function () {
  'use strict';

  const STORAGE_KEY_CUSTOM = 'nz_bio_lbl_custom_v2';
  const STORAGE_KEY_AI_CACHE = 'nz_bio_lbl_ai_cache_v2';
  const STORAGE_KEY_PROGRESS = 'nz_bio_lbl_progress_v2';
  const STORAGE_KEY_XP = 'nz_bio_lbl_xp_v2';

  // ---- Unified app theme (one theme everywhere) ----
  const NZ_THEME_KEY = 'ncertzero_theme_v1';
  const NZ_THEME_LEGACY = ['bioscope_theme_v1','chemscope_theme_v1','physcope_theme_v1','nz_lbl_theme','ncertzero_theme','theme'];
  function nzNormTheme(v) {
    if (v == null) return null;
    v = String(v).trim();
    try { const p = JSON.parse(v); if (typeof p === 'string') v = p; } catch (_) {}
    v = String(v).trim().toLowerCase();
    return (v === 'dark' || v === 'light') ? v : null;
  }
  function nzReadThemeKey(k) { try { return nzNormTheme(localStorage.getItem(k)); } catch (_) { return null; } }
  function nzGetTheme() {
    if (window.NZTheme) return window.NZTheme.get();
    let t = nzReadThemeKey(NZ_THEME_KEY);
    if (!t) { for (const k of NZ_THEME_LEGACY) { t = nzReadThemeKey(k); if (t) break; } }
    return t || 'light';
  }
  function nzApplyTheme(theme, persist) {
    const t = nzNormTheme(theme) || 'light';
    if (window.NZTheme) { if (persist) window.NZTheme.set(t); else window.NZTheme.apply(t, { persist: false }); }
    else {
      document.documentElement.classList.toggle('dark', t === 'dark');
      document.documentElement.dataset.nzTheme = t;
      if (persist) {
        try {
          localStorage.setItem(NZ_THEME_KEY, t);
          NZ_THEME_LEGACY.forEach((k) => { try { localStorage.setItem(k, (k === 'chemscope_theme_v1' || k === 'physcope_theme_v1') ? JSON.stringify(t) : t); } catch (_) {} });
        } catch (_) {}
      }
    }
    const modal = document.getElementById('nz-lbl-modal');
    if (modal) modal.classList.toggle('lbl-dark', t === 'dark');
    return t;
  }
  function nzSyncReaderTheme() { return nzApplyTheme(nzGetTheme(), true); }
  window.addEventListener('storage', (e) => {
    if (e.key !== NZ_THEME_KEY && NZ_THEME_LEGACY.indexOf(e.key) === -1) return;
    const t = nzNormTheme(e.newValue);
    if (!t) return;
    nzApplyTheme(t, e.key !== NZ_THEME_KEY);
    try { if (state && state.open) renderModal(); } catch (_) {}
  });
  window.addEventListener('nz-theme-change', (e) => {
    const t = e && e.detail && e.detail.theme;
    if (t !== 'dark' && t !== 'light') return;
    const modal = document.getElementById('nz-lbl-modal');
    if (modal) modal.classList.toggle('lbl-dark', t === 'dark');
    try { if (state && state.open) renderModal(); } catch (_) {}
  });


  // 6 chapters deleted from Rationalized NCERT (Reprint 2026-27) & NEET UG 2027 syllabus
  const DELETED_SYLLABUS_IDS = new Set([
    'c11-11', // Transport in Plants
    'c11-12', // Mineral Nutrition
    'c11-16', // Digestion and Absorption
    'c12-01', // Reproduction in Organisms
    'c12-09', // Strategies for Enhancement in Food Production
    'c12-16', // Environmental Issues
  ]);

  // Free unlocked chapters (3 chapters free + 8.5.4 Mitochondria always unlocked as sample)
  const FREE_CHAPTER_IDS = new Set(['c11-01', 'c11-02', 'c11-08']);

  // Curated flagship Hinglish line explanations for 8.5.4 Mitochondria (14 exact lines)
  const CURATED_HINGLISH = {
    '8.5.4': [
      'Mitochondria (ek ho toh mitochondrion) bina special stain (Janus Green B) ke microscope me aasani se nahi dikhte.',
      'Har cell me mitochondria ki ginti alag hoti hai — jis cell ko zyada energy chahiye (jaise muscle ya liver cell), usme mitochondria bhi zyada hote hain!',
      'Inka shape aur size bhi kaafi alag-alag (variable) ho sakta hai.',
      'Aam taur par ye sausage ya cylinder jaise hote hain: diameter 0.2–1.0 µm (average 0.5 µm) aur length 1.0–4.1 µm — NEET ye exact values poochta hai!',
      'Har mitochondrion double-membrane structure hai — outer aur inner membrane iske andar 2 aqueous compartments banate hain: outer compartment aur inner compartment.',
      'Inner compartment ke andar ek gaadha (dense) homogeneous substance bhara hota hai jise Matrix kehte hain.',
      'Outer membrane smooth aur continuous hoti hai — ye poora bahari boundary banati hai.',
      'Inner membrane andar matrix ki taraf mud kar infoldings banati hai jinhe Cristae (singular: crista) kehte hain — NEET 2024 & 2021 me seedha aaya tha!',
      'Cristae ka main kaam hai surface area badhana taaki zyada ATP ban sake.',
      'Dono membranes (outer aur inner) ke paas apne-apne specific enzymes hote hain jo mitochondrial functions me help karte hain.',
      'Mitochondria aerobic respiration (oxygen wali respiration) ki main site hain.',
      'Ye ATP ke form me cellular energy banate hain, isliye inhe cell ka "Power House" kaha jata hai!',
      'Matrix me single circular DNA, thode RNA, 70S ribosomes (yaad rakhna 70S, 80S nahi!) aur protein banane ke components hote hain — isliye ye semi-autonomous hai!',
      'Mitochondria binary fission (seedhe divide hokar) apna number badhate hain — bilkul bacteria ki tarah!'
    ]
  };

  // Curated flagship book-markings for 8.5.4 Mitochondria (exact match to Testline screenshots)
  const CURATED_META = {
    '8.5.4': [
      { u: 'unless specifically stained', n: 'one = mitochondrion' },
      { u: 'physiological activity of the cells', n: 'Zyada energy = zyada mito!' },
      { u: 'considerable degree of variability' },
      { c: '0.5µm', u: 'sausage-shaped or cylindrical', n: 'dia 0.2–1.0 · len 1.0–4.1µm' },
      { u: 'two aqueous compartments', n: 'Double membrane!' },
      { u: 'matrix', n: 'Dense homogeneous fluid' },
      { u: 'continuous limiting boundary' },
      { p: 'NEET 2024 · 2021', b: 'cristae', n: 'Cristae ≠ Cisternae!' },
      { u: 'increase the surface area', n: 'Zyada folds = zyada ATP' },
      { u: 'own specific enzymes' },
      { p: 'NEET 2022', b: 'aerobic respiration' },
      { c: 'ATP', u: 'power houses', n: 'Cellular energy currency' },
      { p: 'NEET 2016', b: 'single circular DNA', c: '70S', u: 'synthesis of proteins', n: '70S, NOT 80S!' },
      { c: 'fission', u: 'divide by fission', n: 'Bacteria jaisa division!' }
    ]
  };

  // Curated Trap-Choice Recall items for flagship topics (auto-generated for all others!)
  const CURATED_TRAPS = {
    '8.5.4': [
      {
        prompt: 'The inner membrane forms infoldings called ______ towards the matrix.',
        correct: 'cristae',
        wrong: 'thylakoids',
        trapMsg: 'Thylakoids: chloroplast me. Cisternae: Golgi me. Cristae: mitochondria me!'
      },
      {
        prompt: 'Mitochondria matrix possesses ______ ribosomes for protein synthesis.',
        correct: '70S',
        wrong: '80S',
        trapMsg: '80S cytoplasm me hote hain! Mitochondria & Chloroplast dono me prokaryotic-type 70S ribosomes hote hain.'
      },
      {
        prompt: 'Mitochondria are the sites of ______ respiration.',
        correct: 'aerobic',
        wrong: 'anaerobic',
        trapMsg: 'Anaerobic respiration cytoplasm me hoti hai; Mitochondria strictly AEROBIC respiration ki site hain!'
      },
      {
        prompt: 'Mitochondria divide by ______.',
        correct: 'fission',
        wrong: 'mitosis',
        trapMsg: 'Cell mitosis se divide hota hai, par mitochondria khud bacterial-style FISSION se divide hote hain!'
      }
    ]
  };

  // Curated NEET-style Test MCQs for flagship topics (auto-generated for all others!)
  const CURATED_TESTS = {
    '8.5.4': [
      {
        q: 'Match the following structures with their organelles: (a) Cristae, (b) Cisternae, (c) Thylakoids, (d) Centromere',
        opts: [
          'a-Mitochondria, b-Golgi, c-Plastids, d-Chromosome',
          'a-Golgi, b-Mitochondria, c-Plastids, d-Chromosome',
          'a-Plastids, b-Golgi, c-Mitochondria, d-Chromosome',
          'a-Mitochondria, b-Plastids, c-Golgi, d-Chromosome'
        ],
        ans: 0,
        line: 8,
        pyq: 'NEET 2021',
        exp: 'Cristae inner mitochondrial membrane ki infoldings hain, cisternae Golgi sacs hain, thylakoids plastids me hote hain aur centromere chromosome ka primary constriction hai.'
      },
      {
        q: 'Which of the following is NOT present in the mitochondrial matrix?',
        opts: ['Single circular DNA', '80S ribosomes', 'Few RNA molecules', '70S ribosomes'],
        ans: 1,
        line: 13,
        pyq: 'NEET 2016',
        exp: 'Mitochondrial matrix me single circular DNA, RNA aur 70S ribosomes hote hain — 80S ribosomes cytoplasm me hote hain, matrix me nahi!'
      },
      {
        q: 'What is the typical diameter and length of a mitochondrion according to NCERT?',
        opts: [
          'Diameter 0.2–1.0 µm (avg 0.5 µm), Length 1.0–4.1 µm',
          'Diameter 1.0–4.1 µm (avg 2.0 µm), Length 0.2–1.0 µm',
          'Diameter 5–10 µm, Length 2–4 µm',
          'Diameter 0.1 µm, Length 1–2 µm'
        ],
        ans: 0,
        line: 4,
        pyq: 'NEET High-Yield',
        exp: 'Exact NCERT Line 4: sausage-shaped or cylindrical, diameter 0.2–1.0 µm (average 0.5 µm) aur length 1.0–4.1 µm.'
      },
      {
        q: 'The outer membrane of mitochondrion forms the:',
        opts: [
          'Infoldings called cristae',
          'Continuous limiting boundary of the organelle',
          'Site of 70S ribosome attachment',
          'Dense homogeneous matrix'
        ],
        ans: 1,
        line: 7,
        pyq: 'NCERT Direct',
        exp: 'Outer membrane continuous limiting boundary banati hai; cristae inner membrane ki infoldings hain.'
      },
      {
        q: 'Mitochondria increase their number inside a cell by:',
        opts: ['Budding', 'Fission', 'Fragmentation', 'Mitosis'],
        ans: 1,
        line: 14,
        pyq: 'NCERT Direct',
        exp: 'NCERT Line 14: "The mitochondria divide by fission."'
      }
    ]
  };

  // =========================================================================
  // PROGRESSIVE MULTI-LAYER SVG DIAGRAMS ("Zero's board")
  // Each <g class="zb-layer" data-min-line="N"> draws in LIVE as Zero reaches line N!
  // =========================================================================
  function getProgressiveBoardSVG(topicCode, activeLine1Based, topic) {
    const code = String(topicCode || (topic && topic.code) || '');
    const title = String((topic && topic.title) || '').toLowerCase();
    // 1. 8.5.4 Mitochondria (Exact Testline-style progressive board!)
    if (topicCode === '8.5.4') {
      return `
        <svg viewBox="0 0 360 155" class="zb-svg" aria-label="Mitochondria progressive diagram">
          <defs>
            <marker id="zbArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#4f46e5"/>
            </marker>
          </defs>
          <!-- Layer 1 (Line 1-4): Basic sausage outline -->
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <rect x="26" y="34" width="212" height="82" rx="41" fill="#f5f3ff" stroke="#4f46e5" stroke-width="2.6"/>
            <text x="64" y="20" class="zb-lbl">Outer membrane</text>
            <path d="M 86 24 L 78 34" stroke="#64748b" stroke-width="1.1"/>
          </g>
          <!-- Layer 2 (Line 5-9): Inner membrane + Cristae + Inter-membrane space + Matrix -->
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <path d="M 38 75 C 38 48, 56 44, 72 44 L 82 44 C 86 44, 86 84, 94 84 C 102 84, 102 44, 112 44 L 122 44 C 128 44, 128 96, 138 96 C 148 96, 148 44, 158 44 L 166 44 C 172 44, 172 86, 182 86 C 192 86, 192 44, 202 44 C 218 44, 226 55, 226 75 C 226 95, 218 106, 202 106 L 194 106 C 190 106, 190 78, 182 78 C 174 78, 174 106, 166 106 L 154 106 C 148 106, 148 70, 138 70 C 128 70, 128 106, 120 106 L 106 106 C 102 106, 102 74, 94 74 C 86 74, 86 106, 76 106 C 54 106, 38 98, 38 75 Z"
                  fill="#eef2ff" stroke="#4f46e5" stroke-width="2.1"/>
            <text x="148" y="20" class="zb-lbl">Inner membrane</text>
            <path d="M 185 24 L 185 44" stroke="#64748b" stroke-width="1.1"/>
            <text x="255" y="34" class="zb-lbl">Inter-membrane</text>
            <text x="255" y="45" class="zb-lbl">space</text>
            <path d="M 252 38 L 233 52" stroke="#64748b" stroke-width="1.1"/>
            <text x="272" y="64" class="zb-lbl zb-bold">Matrix</text>
            <path d="M 268 60 L 216 72" stroke="#64748b" stroke-width="1.1"/>
            <text x="272" y="84" class="zb-lbl zb-bold">Cristae</text>
            <path d="M 268 80 L 188 82" stroke="#64748b" stroke-width="1.1"/>
          </g>
          <!-- Layer 3 (Line 9+): More surface area callout -->
          <g class="zb-layer ${activeLine1Based >= 9 ? 'zb-show' : ''}">
            <text x="108" y="146" class="zb-lbl zb-teal">more surface area ↑</text>
            <path d="M 138 134 L 138 96" stroke="#0d9488" stroke-width="1.2" stroke-dasharray="3,2"/>
          </g>
          <!-- Layer 4 (Line 13+): Circular DNA + 70S ribosomes -->
          <g class="zb-layer ${activeLine1Based >= 13 ? 'zb-show' : ''}">
            <ellipse cx="62" cy="74" rx="11" ry="8" fill="none" stroke="#0d9488" stroke-width="2"/>
            <text x="24" y="133" class="zb-lbl zb-teal">circular DNA</text>
            <path d="M 60 121 L 62 84" stroke="#0d9488" stroke-width="1.1"/>
            <circle cx="116" cy="60" r="2.3" fill="#0d9488"/>
            <circle cx="154" cy="60" r="2.3" fill="#0d9488"/>
            <circle cx="168" cy="95" r="2.3" fill="#0d9488"/>
            <circle cx="206" cy="70" r="2.3" fill="#0d9488"/>
            <circle cx="76" cy="92" r="2.3" fill="#0d9488"/>
            <text x="166" y="133" class="zb-lbl zb-teal">70S ribosomes</text>
            <path d="M 192 121 L 170 98" stroke="#0d9488" stroke-width="1.1"/>
          </g>
          <!-- Layer 5 (Line 14+): Divides by fission mini-sketch -->
          <g class="zb-layer ${activeLine1Based >= 14 ? 'zb-show' : ''}">
            <rect x="260" y="102" width="38" height="18" rx="9" fill="#eef2ff" stroke="#4f46e5" stroke-width="1.8"/>
            <path d="M 267 111 Q 273 106, 279 111 T 291 111" fill="none" stroke="#4f46e5" stroke-width="1.3"/>
            <rect x="304" y="102" width="38" height="18" rx="9" fill="#eef2ff" stroke="#4f46e5" stroke-width="1.8"/>
            <path d="M 311 111 Q 317 106, 323 111 T 335 111" fill="none" stroke="#4f46e5" stroke-width="1.3"/>
            <text x="260" y="136" class="zb-lbl zb-bold">divides by fission</text>
          </g>
        </svg>`;
    }

    // 2. 8.5.5 Plastids / Chloroplast
    if (topicCode === '8.5.5') {
      return `
        <svg viewBox="0 0 360 148" class="zb-svg" aria-label="Chloroplast progressive diagram">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <ellipse cx="145" cy="76" rx="112" ry="46" fill="#ecfdf5" stroke="#059669" stroke-width="2.5"/>
            <ellipse cx="145" cy="76" rx="102" ry="38" fill="#f0fdf4" stroke="#059669" stroke-width="1.8"/>
            <text x="44" y="22" class="zb-lbl">Double membrane</text>
            <path d="M 90 25 L 95 34" stroke="#64748b" stroke-width="1.1"/>
          </g>
          <g class="zb-layer ${activeLine1Based >= 6 ? 'zb-show' : ''}">
            <text x="268" y="42" class="zb-lbl zb-bold">Stroma</text>
            <path d="M 264 40 L 222 58" stroke="#64748b" stroke-width="1.1"/>
          </g>
          <g class="zb-layer ${activeLine1Based >= 9 ? 'zb-show' : ''}">
            <!-- Grana coin stacks -->
            <g fill="#bbf7d0" stroke="#047857" stroke-width="1.5">
              <rect x="74" y="54" width="34" height="9" rx="4"/>
              <rect x="74" y="65" width="34" height="9" rx="4"/>
              <rect x="74" y="76" width="34" height="9" rx="4"/>
              <rect x="74" y="87" width="34" height="9" rx="4"/>
              <rect x="136" y="50" width="34" height="9" rx="4"/>
              <rect x="136" y="61" width="34" height="9" rx="4"/>
              <rect x="136" y="72" width="34" height="9" rx="4"/>
              <rect x="136" y="83" width="34" height="9" rx="4"/>
              <rect x="192" y="62" width="32" height="9" rx="4"/>
              <rect x="192" y="73" width="32" height="9" rx="4"/>
              <rect x="192" y="84" width="32" height="9" rx="4"/>
            </g>
            <text x="268" y="66" class="zb-lbl zb-bold">Grana (coins)</text>
            <path d="M 264 64 L 224 72" stroke="#64748b" stroke-width="1.1"/>
          </g>
          <g class="zb-layer ${activeLine1Based >= 11 ? 'zb-show' : ''}">
            <line x1="108" y1="69" x2="136" y2="65" stroke="#047857" stroke-width="2.5"/>
            <line x1="170" y1="76" x2="192" y2="77" stroke="#047857" stroke-width="2.5"/>
            <text x="266" y="92" class="zb-lbl zb-teal">Stroma lamellae</text>
            <path d="M 264 89 L 182 78" stroke="#0d9488" stroke-width="1.1"/>
          </g>
          <g class="zb-layer ${activeLine1Based >= 14 ? 'zb-show' : ''}">
            <ellipse cx="122" cy="100" rx="10" ry="6" fill="none" stroke="#4f46e5" stroke-width="1.8"/>
            <circle cx="182" cy="54" r="2.4" fill="#4f46e5"/>
            <circle cx="116" cy="52" r="2.4" fill="#4f46e5"/>
            <text x="64" y="139" class="zb-lbl zb-bold">ds circular DNA + 70S ribosomes (NOT 80S!)</text>
          </g>
        </svg>`;
    }

    // 3. 8.5.1 Cell Membrane (Fluid Mosaic Model)
    if (topicCode === '8.5.1') {
      const heads = [40,56,72,88,104,120,136,152,196,212,228,244,260,276,292];
      const topRow = heads.map(x => `<circle cx="${x}" cy="56" r="6" fill="#38bdf8" stroke="#0369a1" stroke-width="1.3"/><path d="M ${x-2} 62 L ${x-2} 76 M ${x+2} 62 L ${x+2} 76" stroke="#0284c7" stroke-width="1.2"/>`).join('');
      const botRow = heads.map(x => `<circle cx="${x}" cy="98" r="6" fill="#38bdf8" stroke="#0369a1" stroke-width="1.3"/><path d="M ${x-2} 92 L ${x-2} 78 M ${x+2} 92 L ${x+2} 78" stroke="#0284c7" stroke-width="1.2"/>`).join('');
      return `
        <svg viewBox="0 0 360 148" class="zb-svg" aria-label="Fluid Mosaic Model">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            ${topRow}${botRow}
            <text x="26" y="24" class="zb-lbl zb-bold">Phospholipid bilayer (polar head out, tail in)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 7 ? 'zb-show' : ''}">
            <rect x="160" y="44" width="28" height="66" rx="12" fill="#818cf8" stroke="#4338ca" stroke-width="2"/>
            <text x="148" y="136" class="zb-lbl zb-bold">Integral protein</text>
            <path d="M 174 124 L 174 111" stroke="#4338ca" stroke-width="1.2"/>
            <ellipse cx="96" cy="40" rx="18" ry="8" fill="#c084fc" stroke="#7e22ce" stroke-width="1.6"/>
            <text x="218" y="38" class="zb-lbl">Peripheral (surface)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 12 ? 'zb-show' : ''}">
            <text x="24" y="136" class="zb-lbl zb-teal">RBC: 52% Protein · 40% Lipid</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 18 ? 'zb-show' : ''}">
            <path d="M 322 36 L 322 114" stroke="#0d9488" stroke-width="2.2" stroke-dasharray="4,2"/>
            <text x="296" y="130" class="zb-lbl zb-teal">ATP → Active</text>
            <text x="296" y="142" class="zb-lbl zb-teal">(Na⁺/K⁺ pump)</text>
          </g>
        </svg>`;
    }

    // 4. 8.4 / 8.4.1 Prokaryotic Cell
    if (topicCode === '8.4' || topicCode === '8.4.1') {
      return `
        <svg viewBox="0 0 360 148" class="zb-svg" aria-label="Prokaryotic Cell">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <rect x="30" y="32" width="200" height="84" rx="42" fill="#fef3c7" stroke="#d97706" stroke-width="3" stroke-dasharray="6,3"/>
            <rect x="38" y="40" width="184" height="68" rx="34" fill="#eef2ff" stroke="#4f46e5" stroke-width="2.2"/>
            <rect x="44" y="46" width="172" height="56" rx="28" fill="#ffffff" stroke="#0d9488" stroke-width="1.6"/>
            <text x="242" y="40" class="zb-lbl">1. Glycocalyx (outer)</text>
            <text x="242" y="56" class="zb-lbl">2. Cell wall (shape)</text>
            <text x="242" y="72" class="zb-lbl">3. Plasma membrane</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <path d="M 92 74 C 102 58, 128 92, 144 68 C 154 54, 168 88, 152 86 C 134 84, 114 58, 92 74 Z" fill="none" stroke="#4f46e5" stroke-width="1.8"/>
            <text x="58" y="134" class="zb-lbl zb-bold">Naked Genomic DNA</text>
            <circle cx="192" cy="74" r="10" fill="none" stroke="#dc2626" stroke-width="2"/>
            <text x="172" y="134" class="zb-lbl zb-teal">Plasmid (antibiotic resist.)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 10 ? 'zb-show' : ''}">
            <path d="M 60 46 C 60 62, 74 62, 74 46" fill="#ccfbf1" stroke="#0d9488" stroke-width="1.8"/>
            <text x="24" y="22" class="zb-lbl zb-teal">Mesosome (infolding!)</text>
            <path d="M 67 25 L 67 48" stroke="#0d9488" stroke-width="1.1"/>
          </g>
        </svg>`;
    }

    // 5. 8.5.3.2 Golgi Apparatus
    if (topicCode === '8.5.3.2') {
      return `
        <svg viewBox="0 0 360 145" class="zb-svg" aria-label="Golgi Apparatus">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <path d="M 90 36 Q 160 18, 230 36 Q 160 32, 90 36 Z" fill="#ede9fe" stroke="#6d28d9" stroke-width="2"/>
            <path d="M 80 58 Q 160 38, 240 58 Q 160 52, 80 58 Z" fill="#ede9fe" stroke="#6d28d9" stroke-width="2"/>
            <path d="M 86 80 Q 160 60, 234 80 Q 160 74, 86 80 Z" fill="#ede9fe" stroke="#6d28d9" stroke-width="2"/>
            <path d="M 98 102 Q 160 84, 222 102 Q 160 96, 98 102 Z" fill="#ede9fe" stroke="#6d28d9" stroke-width="2"/>
            <text x="252" y="64" class="zb-lbl zb-bold">Cisternae</text>
            <text x="252" y="78" class="zb-lbl">(0.5–1.0 µm)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <text x="16" y="34" class="zb-lbl zb-teal">Convex cis</text>
            <text x="16" y="47" class="zb-lbl zb-teal">(Forming face)</text>
            <text x="16" y="106" class="zb-lbl zb-bold">Concave trans</text>
            <text x="16" y="119" class="zb-lbl zb-bold">(Maturing face)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 8 ? 'zb-show' : ''}">
            <circle cx="160" cy="14" r="6" fill="#ccfbf1" stroke="#0d9488" stroke-width="1.6"/>
            <text x="172" y="18" class="zb-lbl">ER vesicle enters</text>
            <circle cx="160" cy="124" r="7" fill="#fef3c7" stroke="#d97706" stroke-width="1.6"/>
            <text x="174" y="128" class="zb-lbl zb-teal">Glycoproteins &amp; Glycolipids!</text>
          </g>
        </svg>`;
    }

    // 6. 8.5.8 Cilia & Flagella (9+2 array)
    if (topicCode === '8.5.8') {
      let doublets = '';
      let spokes = '';
      for (let i = 0; i < 9; i++) {
        const ang = (i * 40 - 90) * Math.PI / 180;
        const x = 130 + Math.cos(ang) * 42;
        const y = 74 + Math.sin(ang) * 42;
        const sx = 130 + Math.cos(ang) * 18;
        const sy = 74 + Math.sin(ang) * 18;
        doublets += `<circle cx="${(x-3).toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#e0e7ff" stroke="#4f46e5" stroke-width="1.5"/>
                     <circle cx="${(x+3.5).toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#e0e7ff" stroke="#4f46e5" stroke-width="1.5"/>`;
        spokes += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${sx.toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#0d9488" stroke-width="1.2"/>`;
      }
      return `
        <svg viewBox="0 0 360 148" class="zb-svg" aria-label="9+2 Axoneme">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <circle cx="130" cy="74" r="56" fill="#f8fafc" stroke="#059669" stroke-width="2.2"/>
            <text x="206" y="34" class="zb-lbl">Plasma membrane</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            ${doublets}
            <text x="206" y="60" class="zb-lbl zb-bold">9 Peripheral doublets</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 8 ? 'zb-show' : ''}">
            ${spokes}
            <circle cx="130" cy="74" r="18" fill="#f0fdfa" stroke="#0d9488" stroke-width="1.5" stroke-dasharray="3,2"/>
            <circle cx="123" cy="74" r="5" fill="#c7d2fe" stroke="#4338ca" stroke-width="1.6"/>
            <circle cx="137" cy="74" r="5" fill="#c7d2fe" stroke="#4338ca" stroke-width="1.6"/>
            <line x1="128" y1="74" x2="132" y2="74" stroke="#4338ca" stroke-width="2"/>
            <text x="206" y="86" class="zb-lbl zb-teal">2 Central microtubules</text>
            <text x="206" y="106" class="zb-lbl zb-bold">→ 9 + 2 Axoneme Array!</text>
            <text x="206" y="124" class="zb-lbl">9 Radial spokes</text>
          </g>
        </svg>`;
    }

    // 7. 1.2 Taxonomic Hierarchy Ladder
    if (topicCode === '1.2' || topicCode === '1.2.7') {
      const ranks = ['Kingdom', 'Phylum / Division', 'Class', 'Order', 'Family', 'Genus', 'Species'];
      const items = ranks.map((r, idx) => {
        const y = 16 + idx * 18;
        const show = activeLine1Based >= Math.max(1, Math.floor((idx + 1) * 1.1));
        return `<g class="zb-layer ${show ? 'zb-show' : ''}">
          <rect x="34" y="${y}" width="134" height="15" rx="4" fill="${idx === 6 ? '#dcfce7' : '#eef2ff'}" stroke="#4f46e5" stroke-width="1.3"/>
          <text x="101" y="${y + 11}" text-anchor="middle" class="zb-lbl zb-bold">${r}</text>
        </g>`;
      }).join('');
      return `
        <svg viewBox="0 0 360 150" class="zb-svg" aria-label="Taxonomic Hierarchy">
          ${items}
          <g class="zb-layer zb-show">
            <line x1="200" y1="132" x2="200" y2="24" stroke="#0d9488" stroke-width="2.2"/>
            <polygon points="200,18 195,28 205,28" fill="#0d9488"/>
            <text x="214" y="46" class="zb-lbl zb-bold">Species → Kingdom</text>
            <text x="214" y="66" class="zb-lbl zb-teal">Common characters ↓</text>
            <text x="214" y="84" class="zb-lbl zb-teal">Complexity ↑</text>
            <text x="214" y="114" class="zb-lbl">Trick: Keep Pots Clean</text>
            <text x="214" y="128" class="zb-lbl">Or Family Gets Sick!</text>
          </g>
        </svg>`;
    }

    // 8. 9.8.2 Activation Energy Curve
    if (topicCode === '9.8.2') {
      return `
        <svg viewBox="0 0 360 148" class="zb-svg" aria-label="Activation Energy Graph">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <line x1="42" y1="126" x2="320" y2="126" stroke="#334155" stroke-width="2"/>
            <line x1="42" y1="126" x2="42" y2="18" stroke="#334155" stroke-width="2"/>
            <text x="148" y="142" class="zb-lbl">Progress of reaction →</text>
            <text x="14" y="82" transform="rotate(-90 14 82)" class="zb-lbl">Potential Energy</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 6 ? 'zb-show' : ''}">
            <path d="M 48 76 Q 115 76, 152 24 Q 190 76, 250 110 L 306 110" fill="none" stroke="#dc2626" stroke-width="2.4"/>
            <text x="158" y="24" class="zb-lbl zb-bold">Transition state</text>
            <text x="196" y="44" class="zb-lbl">Ea without enzyme</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 12 ? 'zb-show' : ''}">
            <path d="M 48 76 Q 115 76, 152 56 Q 190 88, 250 110" fill="none" stroke="#0d9488" stroke-width="2.6"/>
            <text x="196" y="64" class="zb-lbl zb-teal">Ea WITH enzyme (lower!)</text>
            <text x="52" y="69" class="zb-lbl zb-bold">Substrate (S)</text>
            <text x="256" y="104" class="zb-lbl zb-bold">Product (P)</text>
          </g>
        </svg>`;
    }


    // 9. Cell Cycle Wheel (10.1 / 10.1.1)
    if (topicCode === '10.1' || topicCode === '10.1.1') {
      return `
        <svg viewBox="0 0 360 154" class="zb-svg" aria-label="Cell Cycle Wheel">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <circle cx="130" cy="78" r="54" fill="#f8fafc" stroke="#4c1d95" stroke-width="2.5"/>
            <circle cx="130" cy="78" r="26" fill="#fff" stroke="#cbd5e1" stroke-width="1.5"/>
            <text x="115" y="82" class="zb-lbl zb-bold">24 hr</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <path d="M 130 24 A 54 54 0 0 1 182 92 L 155 85 A 26 26 0 0 0 130 52 Z" fill="#fef3c7" stroke="#d97706" stroke-width="1.4"/>
            <text x="150" y="54" class="zb-lbl zb-bold">G1</text>
            <path d="M 182 92 A 54 54 0 0 1 92 117 L 112 97 A 26 26 0 0 0 155 85 Z" fill="#ccfbf1" stroke="#0d9488" stroke-width="1.4"/>
            <text x="134" y="122" class="zb-lbl zb-bold">S (2C→4C)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 10 ? 'zb-show' : ''}">
            <path d="M 92 117 A 54 54 0 0 1 95 36 L 113 58 A 26 26 0 0 0 112 97 Z" fill="#e0e7ff" stroke="#4f46e5" stroke-width="1.4"/>
            <text x="80" y="82" class="zb-lbl zb-bold">G2</text>
            <path d="M 95 36 A 54 54 0 0 1 130 24 L 130 52 A 26 26 0 0 0 113 58 Z" fill="#fce7f3" stroke="#be185d" stroke-width="1.8"/>
            <text x="103" y="42" class="zb-lbl zb-bold">M</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 16 ? 'zb-show' : ''}">
            <path d="M 164 36 Q 198 16 218 28" fill="none" stroke="#0d9488" stroke-width="2" stroke-dasharray="3,2"/>
            <rect x="218" y="16" width="128" height="36" rx="8" fill="#f0fdfa" stroke="#0d9488" stroke-width="1.4"/>
            <text x="226" y="31" class="zb-lbl zb-bold">G₀ Quiescent Stage</text>
            <text x="226" y="45" class="zb-lbl zb-teal">Active, no division!</text>
            <text x="216" y="76" class="zb-lbl">• Interphase &gt; 95% time</text>
            <text x="216" y="94" class="zb-lbl">• M Phase ≈ 1 hour</text>
            <text x="216" y="112" class="zb-lbl zb-bold">• S: DNA 2C→4C, Chr = 2n</text>
            <text x="216" y="130" class="zb-lbl">• Yeast cycle ≈ 90 min</text>
          </g>
        </svg>`;
    }

    // 10. Z-Scheme of Light Reaction (11.6 / 11.6.2)
    if (topicCode === '11.6' || topicCode === '11.6.2') {
      return `
        <svg viewBox="0 0 360 154" class="zb-svg" aria-label="Z-Scheme of Light Reaction">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <rect x="24" y="102" width="68" height="30" rx="12" fill="#dcfce7" stroke="#15803d" stroke-width="2"/>
            <text x="35" y="121" class="zb-lbl zb-bold">PS II (P680)</text>
            <line x1="58" y1="102" x2="58" y2="44" stroke="#dc2626" stroke-width="2.4"/>
            <polygon points="58,38 53,48 63,48" fill="#dc2626"/>
            <ellipse cx="58" cy="28" rx="34" ry="12" fill="#fee2e2" stroke="#dc2626" stroke-width="1.5"/>
            <text x="34" y="32" class="zb-lbl zb-bold">e⁻ acceptor</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 4 ? 'zb-show' : ''}">
            <line x1="92" y1="32" x2="188" y2="92" stroke="#4f46e5" stroke-width="2.2"/>
            <rect x="116" y="50" width="52" height="24" rx="6" fill="#eef2ff" stroke="#4f46e5" stroke-width="1.5"/>
            <text x="128" y="66" class="zb-lbl zb-bold">ETS</text>
            <text x="108" y="92" class="zb-lbl zb-teal">ADP+Pi → ATP</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 6 ? 'zb-show' : ''}">
            <rect x="184" y="88" width="68" height="30" rx="12" fill="#dcfce7" stroke="#15803d" stroke-width="2"/>
            <text x="195" y="107" class="zb-lbl zb-bold">PS I (P700)</text>
            <line x1="218" y1="88" x2="218" y2="40" stroke="#dc2626" stroke-width="2.4"/>
            <polygon points="218,34 213,44 223,44" fill="#dc2626"/>
            <ellipse cx="218" cy="24" rx="34" ry="12" fill="#fee2e2" stroke="#dc2626" stroke-width="1.5"/>
            <text x="194" y="28" class="zb-lbl zb-bold">e⁻ acceptor</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 8 ? 'zb-show' : ''}">
            <line x1="252" y1="26" x2="294" y2="54" stroke="#0d9488" stroke-width="2.2"/>
            <rect x="276" y="54" width="76" height="32" rx="8" fill="#f0fdfa" stroke="#0d9488" stroke-width="1.8"/>
            <text x="282" y="68" class="zb-lbl zb-bold">NADP⁺ →</text>
            <text x="282" y="81" class="zb-lbl zb-teal">NADPH + H⁺</text>
            <text x="18" y="148" class="zb-lbl zb-teal">H₂O → 2e⁻ + 2H⁺ + [O] (at PS II)</text>
          </g>
        </svg>`;
    }

    // 11. Calvin Cycle (11.7.2)
    if (topicCode === '11.7.2') {
      return `
        <svg viewBox="0 0 360 154" class="zb-svg" aria-label="Calvin Cycle">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <circle cx="140" cy="80" r="48" fill="none" stroke="#4f46e5" stroke-width="2.4" stroke-dasharray="6,3"/>
            <rect x="98" y="14" width="84" height="24" rx="8" fill="#eef2ff" stroke="#4f46e5" stroke-width="1.5"/>
            <text x="108" y="30" class="zb-lbl zb-bold">RuBP (5C)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <rect x="196" y="42" width="110" height="28" rx="8" fill="#fef3c7" stroke="#d97706" stroke-width="1.5"/>
            <text x="202" y="55" class="zb-lbl zb-bold">1. Carboxylation</text>
            <text x="202" y="66" class="zb-lbl">RuBisCO → 2×3-PGA</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 10 ? 'zb-show' : ''}">
            <rect x="196" y="82" width="110" height="28" rx="8" fill="#ccfbf1" stroke="#0d9488" stroke-width="1.5"/>
            <text x="202" y="95" class="zb-lbl zb-bold">2. Reduction</text>
            <text x="202" y="106" class="zb-lbl">2 ATP + 2 NADPH / CO₂</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 14 ? 'zb-show' : ''}">
            <rect x="12" y="64" width="88" height="30" rx="8" fill="#fce7f3" stroke="#be185d" stroke-width="1.5"/>
            <text x="18" y="77" class="zb-lbl zb-bold">3. Regeneration</text>
            <text x="18" y="89" class="zb-lbl">1 ATP → RuBP</text>
            <text x="108" y="146" class="zb-lbl zb-bold">1 Glucose = 6 CO₂ + 18 ATP + 12 NADPH</text>
          </g>
        </svg>`;
    }

    // 12. Cellular Respiration Flow (12.2 / 12.4.1 / 12.4.2)
    if (topicCode === '12.2' || topicCode === '12.4.1' || topicCode === '12.4.2') {
      return `
        <svg viewBox="0 0 360 150" class="zb-svg" aria-label="Cellular Respiration Pathway">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <rect x="14" y="24" width="96" height="48" rx="10" fill="#fef3c7" stroke="#d97706" stroke-width="1.8"/>
            <text x="24" y="42" class="zb-lbl zb-bold">1. Glycolysis</text>
            <text x="24" y="55" class="zb-lbl">Cytoplasm · EMP</text>
            <text x="24" y="66" class="zb-lbl zb-teal">Glu → 2 Pyruvate</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <line x1="110" y1="48" x2="132" y2="48" stroke="#475569" stroke-width="2"/>
            <rect x="132" y="24" width="98" height="48" rx="10" fill="#eef2ff" stroke="#4f46e5" stroke-width="1.8"/>
            <text x="140" y="42" class="zb-lbl zb-bold">2. TCA / Krebs</text>
            <text x="140" y="55" class="zb-lbl">Mito. Matrix</text>
            <text x="140" y="66" class="zb-lbl zb-teal">Acetyl-CoA → CO₂</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 10 ? 'zb-show' : ''}">
            <line x1="230" y1="48" x2="250" y2="48" stroke="#475569" stroke-width="2"/>
            <rect x="250" y="24" width="96" height="48" rx="10" fill="#ccfbf1" stroke="#0d9488" stroke-width="1.8"/>
            <text x="258" y="42" class="zb-lbl zb-bold">3. ETS (I–V)</text>
            <text x="258" y="55" class="zb-lbl">Inner Membrane</text>
            <text x="258" y="66" class="zb-lbl zb-teal">4H⁺ → 1 ATP!</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 14 ? 'zb-show' : ''}">
            <rect x="24" y="92" width="312" height="42" rx="10" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.4"/>
            <text x="36" y="109" class="zb-lbl zb-bold">1 NADH = 3 ATP · 1 FADH₂ = 2 ATP · Final acceptor = O₂</text>
            <text x="36" y="125" class="zb-lbl zb-teal">Net Aerobic Yield = 38 ATP | Fermentation = 2 ATP only</text>
          </g>
        </svg>`;
    }

    // 13. Respiratory Volumes & Capacities (14.2.1)
    if (topicCode === '14.2.1') {
      return `
        <svg viewBox="0 0 360 152" class="zb-svg" aria-label="Respiratory Volumes">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <rect x="24" y="18" width="140" height="32" rx="6" fill="#dbeafe" stroke="#2563eb" stroke-width="1.5"/>
            <text x="34" y="38" class="zb-lbl zb-bold">IRV: 2500–3000 mL</text>
            <rect x="24" y="52" width="140" height="22" rx="6" fill="#ccfbf1" stroke="#0d9488" stroke-width="1.8"/>
            <text x="34" y="67" class="zb-lbl zb-bold">TV: 500 mL (Normal)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 6 ? 'zb-show' : ''}">
            <rect x="24" y="76" width="140" height="28" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="1.5"/>
            <text x="34" y="94" class="zb-lbl zb-bold">ERV: 1000–1100 mL</text>
            <rect x="24" y="106" width="140" height="30" rx="6" fill="#fee2e2" stroke="#dc2626" stroke-width="1.5"/>
            <text x="34" y="125" class="zb-lbl zb-bold">RV: 1100–1200 mL</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 10 ? 'zb-show' : ''}">
            <text x="180" y="34" class="zb-lbl zb-bold">IC = TV + IRV</text>
            <text x="180" y="54" class="zb-lbl zb-bold">EC = TV + ERV</text>
            <text x="180" y="76" class="zb-lbl zb-teal">FRC = ERV + RV</text>
            <text x="180" y="98" class="zb-lbl zb-bold">VC = ERV + TV + IRV</text>
            <text x="180" y="120" class="zb-lbl zb-bold">TLC = VC + RV</text>
            <text x="180" y="138" class="zb-lbl">(RV ≠ measured by spirometer)</text>
          </g>
        </svg>`;
    }

    // 14. Standard ECG Trace (15.3.3)
    if (topicCode === '15.3.3') {
      return `
        <svg viewBox="0 0 360 148" class="zb-svg" aria-label="Standard ECG">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <line x1="20" y1="92" x2="340" y2="92" stroke="#cbd5e1" stroke-width="1.2" stroke-dasharray="3,3"/>
            <path d="M 24 92 L 62 92 Q 74 72 86 92 L 116 92" fill="none" stroke="#0d9488" stroke-width="2.6"/>
            <text x="68" y="64" class="zb-lbl zb-bold">P</text>
            <text x="36" y="114" class="zb-lbl zb-teal">Atrial depol.</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 6 ? 'zb-show' : ''}">
            <path d="M 116 92 L 130 104 L 146 24 L 162 110 L 176 92" fill="none" stroke="#4c1d95" stroke-width="2.8"/>
            <text x="142" y="18" class="zb-lbl zb-bold">R</text>
            <text x="122" y="118" class="zb-lbl zb-bold">Q</text>
            <text x="164" y="120" class="zb-lbl zb-bold">S</text>
            <text x="114" y="138" class="zb-lbl zb-bold">Ventricular depol.</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 10 ? 'zb-show' : ''}">
            <path d="M 176 92 L 222 92 Q 246 62 270 92 L 334 92" fill="none" stroke="#dc2626" stroke-width="2.6"/>
            <text x="242" y="58" class="zb-lbl zb-bold">T</text>
            <text x="218" y="114" class="zb-lbl">Ventricular repol.</text>
            <text x="218" y="132" class="zb-lbl zb-teal">End of T = end systole!</text>
          </g>
        </svg>`;
    }

    // 15. Nephron & Counter-Current Gradient (16.1 / 16.3 / 16.4)
    if (topicCode === '16.1' || topicCode === '16.3' || topicCode === '16.4') {
      return `
        <svg viewBox="0 0 360 154" class="zb-svg" aria-label="Nephron Counter-Current">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <rect x="14" y="14" width="332" height="36" fill="#fef9c3" opacity="0.5"/>
            <text x="248" y="34" class="zb-lbl zb-bold">Cortex (300)</text>
            <rect x="14" y="50" width="332" height="90" fill="#fee2e2" opacity="0.35"/>
            <text x="236" y="132" class="zb-lbl zb-bold">Inner Medulla (1200)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 4 ? 'zb-show' : ''}">
            <circle cx="48" cy="34" r="14" fill="#fca5a5" stroke="#b91c1c" stroke-width="2"/>
            <text x="24" y="64" class="zb-lbl">Bowman's</text>
            <path d="M 62 34 L 96 34 L 96 124 Q 114 140 132 124 L 132 34 L 182 34 L 182 134" fill="none" stroke="#4c1d95" stroke-width="3.2"/>
            <text x="72" y="26" class="zb-lbl zb-bold">PCT</text>
            <text x="146" y="26" class="zb-lbl zb-bold">DCT</text>
            <text x="188" y="72" class="zb-lbl zb-bold">CD</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 8 ? 'zb-show' : ''}">
            <text x="58" y="92" class="zb-lbl zb-teal">H₂O out ↓</text>
            <text x="138" y="92" class="zb-lbl zb-bold">↑ NaCl out</text>
            <text x="188" y="114" class="zb-lbl zb-teal">H₂O + Urea</text>
            <text x="232" y="74" class="zb-lbl">• GFR = 125 mL/min</text>
            <text x="232" y="92" class="zb-lbl">• 4× concentrated!</text>
            <text x="232" y="110" class="zb-lbl zb-teal">• NaCl + Urea gradient</text>
          </g>
        </svg>`;
    }

    // 16. Sarcomere Sliding Filament (17.2 / 17.2.2)
    if (topicCode === '17.2' || topicCode === '17.2.2') {
      return `
        <svg viewBox="0 0 360 148" class="zb-svg" aria-label="Sarcomere">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <line x1="44" y1="30" x2="44" y2="112" stroke="#1e293b" stroke-width="3.5"/>
            <line x1="316" y1="30" x2="316" y2="112" stroke="#1e293b" stroke-width="3.5"/>
            <text x="30" y="22" class="zb-lbl zb-bold">Z-line</text>
            <text x="298" y="22" class="zb-lbl zb-bold">Z-line</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <line x1="44" y1="46" x2="148" y2="46" stroke="#0d9488" stroke-width="2.2"/>
            <line x1="44" y1="96" x2="148" y2="96" stroke="#0d9488" stroke-width="2.2"/>
            <line x1="212" y1="46" x2="316" y2="46" stroke="#0d9488" stroke-width="2.2"/>
            <line x1="212" y1="96" x2="316" y2="96" stroke="#0d9488" stroke-width="2.2"/>
            <text x="58" y="75" class="zb-lbl zb-teal">I-band (Actin)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 10 ? 'zb-show' : ''}">
            <line x1="108" y1="62" x2="252" y2="62" stroke="#b91c1c" stroke-width="4.5"/>
            <line x1="108" y1="80" x2="252" y2="80" stroke="#b91c1c" stroke-width="4.5"/>
            <line x1="180" y1="40" x2="180" y2="104" stroke="#4f46e5" stroke-width="1.6" stroke-dasharray="3,2"/>
            <text x="164" y="34" class="zb-lbl zb-bold">H-zone</text>
            <text x="128" y="126" class="zb-lbl zb-bold">A-band = CONSTANT · I &amp; H shorten!</text>
          </g>
        </svg>`;
    }

    // 17. Neuron Action Potential (18.3.1)
    if (topicCode === '18.3.1') {
      return `
        <svg viewBox="0 0 360 148" class="zb-svg" aria-label="Nerve Impulse Conduction">
          <g class="zb-layer ${activeLine1Based >= 1 ? 'zb-show' : ''}">
            <rect x="24" y="42" width="312" height="44" rx="8" fill="#f8fafc" stroke="#334155" stroke-width="2"/>
            <text x="38" y="35" class="zb-lbl zb-bold">Site A (Depolarised)</text>
            <text x="206" y="35" class="zb-lbl zb-bold">Site B (Polarised)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 6 ? 'zb-show' : ''}">
            <rect x="24" y="42" width="120" height="44" rx="6" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/>
            <text x="48" y="60" class="zb-lbl zb-bold">Inside: + + +</text>
            <text x="44" y="76" class="zb-lbl zb-teal">Na⁺ influx!</text>
            <text x="52" y="102" class="zb-lbl">Outside: − − −</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 11 ? 'zb-show' : ''}">
            <text x="200" y="60" class="zb-lbl">Inside: − − − (K⁺ high)</text>
            <text x="200" y="78" class="zb-lbl">Outside: + + + (Na⁺ high)</text>
            <text x="34" y="126" class="zb-lbl zb-bold">Na⁺-K⁺ Pump: 3 Na⁺ out / 2 K⁺ in | K⁺ efflux = Repolarisation</text>
          </g>
        </svg>`;
    }


    // 18. EMBRYO SAC (7-celled, 8-nucleate) — Class 12 Ch 1 (1.2.2)
    if (code === '1.2.2' || title.includes('embryo sac') || title.includes('megasporangium')) {
      return `
        <svg viewBox="0 0 360 155" class="zb-svg zb-grid" aria-label="Embryo Sac 7-celled 8-nucleate">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Mature Embryo Sac (7-celled, 8-nucleate)</text>
            <ellipse cx="145" cy="84" rx="54" ry="58" fill="#f0fdf4" stroke="#16a34a" stroke-width="2.5"/>
            <text x="208" y="34" class="zb-lbl zb-bold">Chalazal end</text>
            <text x="208" y="142" class="zb-lbl zb-bold">Micropylar end</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 6 ? 'zb-show' : ''}">
            <circle cx="127" cy="46" r="9" fill="#bbf7d0" stroke="#15803d" stroke-width="1.5"/>
            <circle cx="145" cy="42" r="9" fill="#bbf7d0" stroke="#15803d" stroke-width="1.5"/>
            <circle cx="163" cy="46" r="9" fill="#bbf7d0" stroke="#15803d" stroke-width="1.5"/>
            <text x="208" y="50" class="zb-lbl zb-teal">3 Antipodals (n)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 14 ? 'zb-show' : ''}">
            <circle cx="138" cy="84" r="6" fill="#fde68a" stroke="#b45309" stroke-width="1.5"/>
            <circle cx="152" cy="84" r="6" fill="#fde68a" stroke="#b45309" stroke-width="1.5"/>
            <text x="208" y="86" class="zb-lbl zb-bold">Central Cell (2 Polar nuclei)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 22 ? 'zb-show' : ''}">
            <circle cx="145" cy="112" r="10" fill="#ddd6fe" stroke="#6d28d9" stroke-width="1.8"/>
            <circle cx="126" cy="122" r="8" fill="#bae6fd" stroke="#0369a1" stroke-width="1.5"/>
            <circle cx="164" cy="122" r="8" fill="#bae6fd" stroke="#0369a1" stroke-width="1.5"/>
            <text x="208" y="114" class="zb-lbl zb-bold">Egg (1) + Synergids (2)</text>
            <text x="208" y="128" class="zb-lbl zb-teal">Filiform apparatus → pollen tube!</text>
          </g>
        </svg>`;
    }

    // 19. INCOMPLETE DOMINANCE (Snapdragon 1:2:1) — Class 12 Ch 4 (4.2.2.1)
    if (code === '4.2.2.1' || title.includes('incomplete dominance')) {
      return `
        <svg viewBox="0 0 360 148" class="zb-svg zb-grid" aria-label="Incomplete Dominance">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Incomplete Dominance (Antirrhinum / Snapdragon)</text>
            <circle cx="65" cy="52" r="18" fill="#ef4444" stroke="#991b1b" stroke-width="2"/>
            <text x="53" y="56" class="zb-lbl" fill="#fff">RR</text>
            <text x="95" y="56" class="zb-lbl zb-bold">×</text>
            <circle cx="132" cy="52" r="18" fill="#ffffff" stroke="#64748b" stroke-width="2"/>
            <text x="124" y="56" class="zb-lbl zb-bold">rr</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <path d="M156 52 L196 52" stroke="#4f46e5" stroke-width="2"/>
            <circle cx="222" cy="52" r="18" fill="#f9a8d4" stroke="#be185d" stroke-width="2"/>
            <text x="213" y="56" class="zb-lbl zb-bold">Rr</text>
            <text x="250" y="56" class="zb-lbl zb-teal">F₁ = All Pink!</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 10 ? 'zb-show' : ''}">
            <rect x="18" y="92" width="324" height="44" rx="8" fill="#fdf2f8" stroke="#be185d" stroke-width="1.5"/>
            <text x="30" y="110" class="zb-lbl zb-bold">F₂ Selfing (Rr × Rr):  1 Red (RR) : 2 Pink (Rr) : 1 White (rr)</text>
            <text x="30" y="126" class="zb-lbl zb-teal">Phenotypic Ratio = Genotypic Ratio = 1 : 2 : 1 (NEET ★)</text>
          </g>
        </svg>`;
    }

    // 20. DNA REPLICATION FORK (5'→3') — Class 12 Ch 5 (5.4.2)
    if (code === '5.4.2' || code === '5.4' || title.includes('machinery and the enzymes')) {
      return `
        <svg viewBox="0 0 360 148" class="zb-svg zb-grid" aria-label="DNA Replication Fork">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">DNA Replication Fork (DNA Pol = 5'→3' ONLY!)</text>
            <path d="M24 72 L130 72 L285 38" fill="none" stroke="#1e3a8a" stroke-width="3"/>
            <path d="M24 84 L130 84 L285 118" fill="none" stroke="#1e3a8a" stroke-width="3"/>
            <text x="292" y="42" class="zb-lbl zb-bold">3' (Template)</text>
            <text x="292" y="122" class="zb-lbl zb-bold">5' (Template)</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 7 ? 'zb-show' : ''}">
            <path d="M275 50 L145 76" fill="none" stroke="#16a34a" stroke-width="2.5" stroke-dasharray="none"/>
            <text x="160" y="54" class="zb-lbl zb-teal">Continuous (Leading) 5'→3'</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 13 ? 'zb-show' : ''}">
            <path d="M150 86 L186 95 M196 97 L232 106 M242 108 L275 114" fill="none" stroke="#dc2626" stroke-width="2.5"/>
            <text x="132" y="138" class="zb-lbl zb-bold">Discontinuous (Okazaki) → joined by DNA Ligase</text>
          </g>
        </svg>`;
    }

    // 21. TRANSCRIPTION UNIT — Class 12 Ch 5 (5.5.1 / 5.5.3)
    if (code === '5.5.1' || code === '5.5.3' || title.includes('transcription unit')) {
      return `
        <svg viewBox="0 0 360 145" class="zb-svg zb-grid" aria-label="Transcription Unit">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Transcription Unit (Reference = Coding Strand!)</text>
            <rect x="22" y="42" width="76" height="32" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
            <text x="32" y="62" class="zb-lbl zb-bold">Promoter</text>
            <rect x="104" y="42" width="146" height="32" rx="6" fill="#e0e7ff" stroke="#4f46e5" stroke-width="2"/>
            <text x="134" y="62" class="zb-lbl zb-bold">Structural Gene</text>
            <rect x="256" y="42" width="82" height="32" rx="6" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/>
            <text x="266" y="62" class="zb-lbl zb-bold">Terminator</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <text x="22" y="92" class="zb-lbl zb-teal">Template: 3' ─────────────────────────► 5'</text>
            <text x="22" y="108" class="zb-lbl zb-bold">Coding:   5' ─────────────────────────► 3'</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 9 ? 'zb-show' : ''}">
            <text x="22" y="130" class="zb-lbl zb-teal">Promoter = 5'-end (upstream) · Terminator = 3'-end (downstream)</text>
          </g>
        </svg>`;
    }

    // 22. LAC OPERON SWITCH — Class 12 Ch 5 (5.8.1)
    if (code === '5.8.1' || title.includes('lac operon')) {
      return `
        <svg viewBox="0 0 360 148" class="zb-svg zb-grid" aria-label="Lac Operon">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Lac Operon (Jacob & Monod · Inducible)</text>
            <rect x="18" y="38" width="38" height="30" rx="5" fill="#fde68a" stroke="#b45309" stroke-width="1.8"/>
            <text x="33" y="57" class="zb-lbl zb-bold">i</text>
            <rect x="62" y="38" width="38" height="30" rx="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.8"/>
            <text x="77" y="57" class="zb-lbl zb-bold">p</text>
            <rect x="106" y="38" width="38" height="30" rx="5" fill="#fecaca" stroke="#dc2626" stroke-width="1.8"/>
            <text x="121" y="57" class="zb-lbl zb-bold">o</text>
            <rect x="150" y="38" width="60" height="30" rx="5" fill="#bbf7d0" stroke="#15803d" stroke-width="1.8"/>
            <text x="175" y="57" class="zb-lbl zb-bold">z</text>
            <rect x="216" y="38" width="60" height="30" rx="5" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="1.8"/>
            <text x="242" y="57" class="zb-lbl zb-bold">y</text>
            <rect x="282" y="38" width="60" height="30" rx="5" fill="#ddd6fe" stroke="#6d28d9" stroke-width="1.8"/>
            <text x="308" y="57" class="zb-lbl zb-bold">a</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 8 ? 'zb-show' : ''}">
            <text x="152" y="84" class="zb-lbl zb-teal">β-gal</text>
            <text x="218" y="84" class="zb-lbl zb-teal">Permease</text>
            <text x="282" y="84" class="zb-lbl zb-teal">Transacetyl.</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 14 ? 'zb-show' : ''}">
            <rect x="18" y="98" width="324" height="38" rx="8" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/>
            <text x="28" y="114" class="zb-lbl zb-bold">+ Lactose (Inducer) → inactivates Repressor → Operon ON!</text>
            <text x="28" y="129" class="zb-lbl zb-teal">− Lactose → Repressor binds Operator (o) → Operon OFF</text>
          </g>
        </svg>`;
    }

    // 23. HARDY-WEINBERG & NATURAL SELECTION — Class 12 Ch 6 (6.7)
    if (code === '6.7' || title.includes('hardy-weinberg')) {
      return `
        <svg viewBox="0 0 360 148" class="zb-svg zb-grid" aria-label="Hardy-Weinberg Selection Curves">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Hardy-Weinberg: p² + 2pq + q² = 1  (p + q = 1)</text>
            <path d="M24 105 Q64 28 104 105" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
            <text x="30" y="122" class="zb-lbl zb-bold">Stabilising</text>
            <text x="30" y="135" class="zb-lbl zb-teal">Mean↑ Narrow</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 10 ? 'zb-show' : ''}">
            <path d="M138 105 Q196 32 222 105" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
            <text x="146" y="122" class="zb-lbl zb-bold">Directional</text>
            <text x="146" y="135" class="zb-lbl zb-teal">Peak shifts →</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 18 ? 'zb-show' : ''}">
            <path d="M250 105 Q272 36 296 92 Q320 36 342 105" fill="#fce7f3" stroke="#db2777" stroke-width="2"/>
            <text x="262" y="122" class="zb-lbl zb-bold">Disruptive</text>
            <text x="262" y="135" class="zb-lbl zb-teal">2 Peaks!</text>
          </g>
        </svg>`;
    }

    // 24. ANTIBODY H2L2 STRUCTURE — Class 12 Ch 7 (7.2.2)
    if (code === '7.2.2' || title.includes('acquired immunity')) {
      return `
        <svg viewBox="0 0 360 150" class="zb-svg zb-grid" aria-label="Antibody H2L2 Structure">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Antibody Molecule (H₂L₂ · Y-shaped)</text>
            <path d="M120 132 L120 84 L82 44" fill="none" stroke="#4f46e5" stroke-width="5" stroke-linecap="round"/>
            <path d="M136 132 L136 84 L174 44" fill="none" stroke="#4f46e5" stroke-width="5" stroke-linecap="round"/>
            <text x="206" y="114" class="zb-lbl zb-bold">2 Heavy (H) chains</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 8 ? 'zb-show' : ''}">
            <path d="M104 82 L68 46" fill="none" stroke="#0d9488" stroke-width="4" stroke-linecap="round"/>
            <path d="M152 82 L188 46" fill="none" stroke="#0d9488" stroke-width="4" stroke-linecap="round"/>
            <line x1="120" y1="90" x2="136" y2="90" stroke="#dc2626" stroke-width="2"/>
            <line x1="120" y1="98" x2="136" y2="98" stroke="#dc2626" stroke-width="2"/>
            <text x="206" y="88" class="zb-lbl zb-teal">2 Light (L) chains + S–S bonds</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 14 ? 'zb-show' : ''}">
            <circle cx="72" cy="40" r="8" fill="#fef08a" stroke="#ca8a04" stroke-width="1.6"/>
            <circle cx="184" cy="40" r="8" fill="#fef08a" stroke="#ca8a04" stroke-width="1.6"/>
            <text x="206" y="54" class="zb-lbl zb-bold">Antigen-binding site (N-term)</text>
            <text x="206" y="136" class="zb-lbl zb-teal">IgA, IgM, IgE, IgG (B-cells)</text>
          </g>
        </svg>`;
    }

    // 25. pBR322 VECTOR & PCR CYCLES — Class 12 Ch 9 (9.2.2 / 9.3.3)
    if (code === '9.2.2' || code === '9.3.3' || title.includes('cloning vectors') || title.includes('pcr')) {
      return `
        <svg viewBox="0 0 360 150" class="zb-svg zb-grid" aria-label="pBR322 and PCR">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">pBR322 Vector + PCR Amplification</text>
            <circle cx="92" cy="86" r="44" fill="none" stroke="#4f46e5" stroke-width="5"/>
            <text x="72" y="90" class="zb-lbl zb-bold">pBR322</text>
            <text x="34" y="52" class="zb-lbl zb-teal">ampᴿ (PstI)</text>
            <text x="122" y="52" class="zb-lbl zb-teal">tetᴿ (BamHI)</text>
            <text x="78" y="142" class="zb-lbl zb-bold">ori + rop</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 4 ? 'zb-show' : ''}">
            <rect x="192" y="34" width="154" height="30" rx="6" fill="#fee2e2" stroke="#dc2626" stroke-width="1.5"/>
            <text x="200" y="53" class="zb-lbl zb-bold">1. Denaturation (~94°C)</text>
            <rect x="192" y="70" width="154" height="30" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="1.5"/>
            <text x="200" y="89" class="zb-lbl zb-bold">2. Annealing (Primers)</text>
            <rect x="192" y="106" width="154" height="30" rx="6" fill="#dcfce7" stroke="#16a34a" stroke-width="1.5"/>
            <text x="200" y="125" class="zb-lbl zb-teal">3. Extension (Taq Pol)</text>
          </g>
        </svg>`;
    }

    // 26. GENETICALLY ENGINEERED INSULIN (Eli Lilly 1983) — Class 12 Ch 10 (10.2.1)
    if (code === '10.2.1' || title.includes('genetically engineered insulin')) {
      return `
        <svg viewBox="0 0 360 150" class="zb-svg zb-grid" aria-label="Pro-insulin to Mature Insulin">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Pro-insulin → Mature Insulin (Eli Lilly, 1983)</text>
            <rect x="18" y="34" width="70" height="22" rx="6" fill="#dbeafe" stroke="#2563eb" stroke-width="1.8"/>
            <text x="32" y="49" class="zb-lbl zb-bold">A-peptide</text>
            <rect x="88" y="34" width="84" height="22" rx="6" fill="#fee2e2" stroke="#dc2626" stroke-width="1.8" stroke-dasharray="4 2"/>
            <text x="98" y="49" class="zb-lbl" fill="#b91c1c">C-peptide ✂</text>
            <rect x="172" y="34" width="70" height="22" rx="6" fill="#dcfce7" stroke="#16a34a" stroke-width="1.8"/>
            <text x="186" y="49" class="zb-lbl zb-teal">B-peptide</text>
            <text x="252" y="49" class="zb-lbl">Pro-hormone</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <path d="M 130 60 L 130 82" stroke="#475569" stroke-width="2" marker-end="url(#arr)"/>
            <text x="140" y="75" class="zb-lbl" fill="#dc2626">C-peptide removed on maturation!</text>
            <rect x="44" y="88" width="96" height="20" rx="6" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
            <text x="64" y="102" class="zb-lbl zb-bold">A-chain (E. coli)</text>
            <line x1="72" y1="108" x2="72" y2="122" stroke="#d97706" stroke-width="2.2"/>
            <line x1="112" y1="108" x2="112" y2="122" stroke="#d97706" stroke-width="2.2"/>
            <rect x="44" y="122" width="96" height="20" rx="6" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
            <text x="64" y="136" class="zb-lbl zb-teal">B-chain (E. coli)</text>
            <text x="152" y="116" class="zb-lbl zb-bold" fill="#d97706">S–S Disulphide bonds</text>
            <text x="152" y="132" class="zb-lbl">Mature Insulin (NO C-peptide)</text>
          </g>
        </svg>`;
    }

    // 27. POPULATION GROWTH CURVES (Exponential J vs Logistic S) — Class 12 Ch 11 (11.1.2)
    if (code === '11.1.2' || title.includes('population growth')) {
      return `
        <svg viewBox="0 0 360 150" class="zb-svg zb-grid" aria-label="Population Growth Curves">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Population Growth: J-curve vs Logistic S-curve</text>
            <line x1="36" y1="130" x2="210" y2="130" stroke="#334155" stroke-width="2"/>
            <line x1="36" y1="130" x2="36" y2="30" stroke="#334155" stroke-width="2"/>
            <text x="14" y="42" class="zb-lbl zb-bold">N</text>
            <text x="196" y="144" class="zb-lbl zb-bold">Time (t)</text>
            <path d="M 38 126 Q 90 122 118 34" fill="none" stroke="#dc2626" stroke-width="2.4"/>
            <text x="122" y="42" class="zb-lbl zb-bold" fill="#dc2626">a: J-curve</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <line x1="36" y1="56" x2="206" y2="56" stroke="#0d9488" stroke-width="1.5" stroke-dasharray="4 3"/>
            <text x="42" y="51" class="zb-lbl zb-teal">K (Carrying Capacity)</text>
            <path d="M 38 126 C 85 124, 105 62, 202 58" fill="none" stroke="#2563eb" stroke-width="2.6"/>
            <text x="150" y="74" class="zb-lbl zb-bold" fill="#2563eb">b: S-curve</text>
            <rect x="218" y="34" width="132" height="44" rx="6" fill="#fef2f2" stroke="#dc2626" stroke-width="1.4"/>
            <text x="225" y="51" class="zb-lbl zb-bold" fill="#dc2626">Exponential:</text>
            <text x="225" y="68" class="zb-lbl">dN/dt = rN (unlimited)</text>
            <rect x="218" y="86" width="132" height="46" rx="6" fill="#eff6ff" stroke="#2563eb" stroke-width="1.4"/>
            <text x="225" y="103" class="zb-lbl zb-bold" fill="#2563eb">Verhulst-Pearl:</text>
            <text x="225" y="120" class="zb-lbl">dN/dt = rN((K−N)/K)</text>
          </g>
        </svg>`;
    }

    // 28. ECOLOGICAL PYRAMIDS & 10% ENERGY LAW — Class 12 Ch 12 (12.4 / 12.5)
    if (code === '12.5' || code === '12.4' || title.includes('ecological pyramids') || title.includes('energy flow')) {
      return `
        <svg viewBox="0 0 360 150" class="zb-svg zb-grid" aria-label="Ecological Pyramids">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Pyramid of Energy (ALWAYS Upright · 10% Law)</text>
            <polygon points="104,34 128,56 80,56" fill="#fecaca" stroke="#dc2626" stroke-width="1.6"/>
            <text x="96" y="51" class="zb-lbl zb-bold">TC 10J</text>
            <polygon points="74,58 134,58 148,80 60,80" fill="#fed7aa" stroke="#ea580c" stroke-width="1.6"/>
            <text x="82" y="73" class="zb-lbl zb-bold">SC 100 J</text>
            <polygon points="54,82 154,82 168,104 40,104" fill="#fef08a" stroke="#ca8a04" stroke-width="1.6"/>
            <text x="74" y="97" class="zb-lbl zb-bold">PC 1,000 J</text>
            <polygon points="34,106 174,106 188,128 20,128" fill="#bbf7d0" stroke="#16a34a" stroke-width="1.8"/>
            <text x="58" y="121" class="zb-lbl zb-teal">Producers 10,000 J</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <rect x="200" y="34" width="148" height="44" rx="6" fill="#ecfdf5" stroke="#0d9488" stroke-width="1.5"/>
            <text x="208" y="51" class="zb-lbl zb-teal">PAR &lt; 50% incident</text>
            <text x="208" y="68" class="zb-lbl">Plants capture 2–10%</text>
            <rect x="200" y="86" width="148" height="46" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="1.5"/>
            <text x="208" y="103" class="zb-lbl zb-bold" fill="#b45309">Sea Biomass: INVERTED!</text>
            <text x="208" y="120" class="zb-lbl">Small phytoplank → Fishes</text>
          </g>
        </svg>`;
    }

    // 29. SPECIES-AREA RELATIONSHIP (Humboldt) — Class 12 Ch 13 (13.1.2)
    if (code === '13.1.2' || title.includes('patterns of biodiversity')) {
      return `
        <svg viewBox="0 0 360 150" class="zb-svg zb-grid" aria-label="Species Area Relationship">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Humboldt Species-Area Relationship</text>
            <line x1="36" y1="130" x2="206" y2="130" stroke="#334155" stroke-width="2"/>
            <line x1="36" y1="130" x2="36" y2="30" stroke="#334155" stroke-width="2"/>
            <text x="10" y="42" class="zb-lbl zb-bold">S</text>
            <text x="176" y="144" class="zb-lbl zb-bold">Area (A)</text>
            <path d="M 38 128 Q 70 62 198 48" fill="none" stroke="#2563eb" stroke-width="2.5"/>
            <text x="116" y="44" class="zb-lbl zb-bold" fill="#2563eb">S = CAᶻ</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 5 ? 'zb-show' : ''}">
            <line x1="38" y1="126" x2="194" y2="62" stroke="#0d9488" stroke-width="2.2" stroke-dasharray="5 3"/>
            <text x="86" y="114" class="zb-lbl zb-teal">log S = log C + Z log A</text>
            <rect x="214" y="34" width="136" height="96" rx="6" fill="#f0fdfa" stroke="#0d9488" stroke-width="1.5"/>
            <text x="222" y="52" class="zb-lbl zb-bold">NEET Z-values:</text>
            <text x="222" y="70" class="zb-lbl">• Normal: 0.1 – 0.2</text>
            <text x="222" y="88" class="zb-lbl">• Continents: 0.6 – 1.2</text>
            <text x="222" y="106" class="zb-lbl zb-teal">• Frugivorous birds:</text>
            <text x="222" y="122" class="zb-lbl zb-bold">  Z = 1.15 ★ PYQ</text>
          </g>
        </svg>`;
    }

    // 30. GAMETOGENESIS & SPERM STRUCTURE — Class 12 Ch 2 (2.3)
    if (code === '2.3' || title.includes('gametogenesis')) {
      return `
        <svg viewBox="0 0 360 150" class="zb-svg zb-grid" aria-label="Spermatogenesis and Sperm Structure">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Spermatogenesis (2n→n) + Sperm Structure</text>
            <rect x="14" y="30" width="110" height="22" rx="6" fill="#dbeafe" stroke="#2563eb" stroke-width="1.5"/>
            <text x="20" y="45" class="zb-lbl zb-bold">Spermatogonia (46)</text>
            <text x="58" y="64" class="zb-lbl" fill="#475569">↓ Mitosis → 1° (46)</text>
            <rect x="14" y="70" width="110" height="22" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="1.5"/>
            <text x="20" y="85" class="zb-lbl zb-bold">2° Spermatocyte (23)</text>
            <text x="58" y="104" class="zb-lbl" fill="#475569">↓ Meiosis II</text>
            <rect x="14" y="110" width="110" height="24" rx="6" fill="#dcfce7" stroke="#16a34a" stroke-width="1.5"/>
            <text x="20" y="126" class="zb-lbl zb-teal">4 Spermatids → Sperm</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 10 ? 'zb-show' : ''}">
            <ellipse cx="182" cy="78" rx="18" ry="11" fill="#e0e7ff" stroke="#4f46e5" stroke-width="2"/>
            <path d="M 164 78 Q 168 65 182 67" fill="#f59e0b" stroke="#b45309" stroke-width="1.5"/>
            <rect x="200" y="72" width="38" height="12" rx="4" fill="#fef08a" stroke="#ca8a04" stroke-width="1.6"/>
            <path d="M 238 78 Q 272 64 298 78 T 346 76" fill="none" stroke="#334155" stroke-width="2.2"/>
            <text x="150" y="54" class="zb-lbl zb-bold" fill="#b45309">Acrosome</text>
            <text x="154" y="106" class="zb-lbl zb-bold">Head (n)</text>
            <text x="196" y="54" class="zb-lbl zb-teal">Middle piece</text>
            <text x="194" y="106" class="zb-lbl">(Mitochondria)</text>
            <text x="284" y="56" class="zb-lbl zb-bold">Tail (motility)</text>
            <text x="160" y="132" class="zb-lbl zb-teal">LH→Leydig · FSH→Sertoli ★ PYQ</text>
          </g>
        </svg>`;
    }

    // 31. MENSTRUAL CYCLE (LH Surge & Ovarian/Uterine Phases) — Class 12 Ch 2 (2.4)
    if (code === '2.4' || title.includes('menstrual cycle')) {
      return `
        <svg viewBox="0 0 360 150" class="zb-svg zb-grid" aria-label="Menstrual Cycle Hormones">
          <g class="zb-layer zb-show">
            <text x="14" y="18" class="zb-lbl zb-bold">Menstrual Cycle (28/29 Days · Day 14 LH Surge)</text>
            <line x1="28" y1="122" x2="344" y2="122" stroke="#334155" stroke-width="1.8"/>
            <line x1="184" y1="28" x2="184" y2="122" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="4 3"/>
            <text x="34" y="138" class="zb-lbl">Days 1–5</text>
            <text x="98" y="138" class="zb-lbl">Follicular</text>
            <text x="166" y="138" class="zb-lbl zb-bold" fill="#dc2626">Day 14</text>
            <text x="234" y="138" class="zb-lbl">Luteal (Secretory)</text>
            <path d="M 30 104 L 154 98 Q 178 96 184 34 Q 190 96 216 100 L 340 104" fill="none" stroke="#dc2626" stroke-width="2.4"/>
            <text x="192" y="42" class="zb-lbl zb-bold" fill="#dc2626">LH Surge → Ovulation!</text>
          </g>
          <g class="zb-layer ${activeLine1Based >= 10 ? 'zb-show' : ''}">
            <path d="M 30 112 Q 116 108 168 68 Q 204 102 264 90 L 340 112" fill="none" stroke="#2563eb" stroke-width="2"/>
            <text x="92" y="66" class="zb-lbl zb-bold" fill="#2563eb">Estrogen</text>
            <path d="M 30 116 L 184 116 Q 238 50 278 58 Q 314 68 340 116" fill="none" stroke="#0d9488" stroke-width="2.4"/>
            <text x="236" y="48" class="zb-lbl zb-teal">Progesterone</text>
            <text x="236" y="76" class="zb-lbl">(Corpus Luteum)</text>
          </g>
        </svg>`;
    }

    // 32. DYNAMIC LIVE ROUGH-WORK NOTEBOOK BOARD (for all other topics!) (for all other 123 topics!)
    // Draws progressive rough-work sticky/chalk concepts synced to activeLine1Based!
    const lines = (topic && topic.lines) || [];
    const metas = (topic && topic.meta) || [];
    const roughNotes = [];
    for (let i = 0; i < Math.min(lines.length, activeLine1Based); i++) {
      const m = metas[i] || {};
      const key = m.b || m.u || m.c || m.n;
      if (key) {
        roughNotes.push({ lineNo: i + 1, label: key, note: m.n || '', pyq: m.p || '' });
      }
    }
    // Always show at least current line's distilled rough-work keyword
    const shown = roughNotes.slice(-4);
    if (!shown.length && lines[activeLine1Based - 1]) {
      const words = lines[activeLine1Based - 1].replace(/[^A-Za-z0-9µ%\- ]/g, '').split(/\s+/).filter(w => w.length > 4);
      shown.push({ lineNo: activeLine1Based, label: words.slice(0, 3).join(' ') || topic.title, note: 'Key NCERT concept', pyq: '' });
    }

    const cardsSvg = shown.map((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 14 + col * 170;
      const y = 30 + row * 54;
      const lbl = escapeXml(String(item.label).slice(0, 24));
      const sub = escapeXml(String(item.note || (item.pyq ? '★ ' + item.pyq : 'Line ' + item.lineNo)).slice(0, 28));
      return `
        <g class="zb-layer zb-show">
          <rect x="${x}" y="${y}" width="160" height="44" rx="10" fill="${item.pyq ? '#fef3c7' : '#f5f3ff'}" stroke="${item.pyq ? '#d97706' : '#4f46e5'}" stroke-width="1.6"/>
          <text x="${x + 10}" y="${y + 18}" class="zb-lbl zb-bold">L${item.lineNo} · ${lbl}</text>
          <text x="${x + 10}" y="${y + 34}" class="zb-lbl zb-teal">${sub}</text>
        </g>`;
    }).join('');

    return `
      <svg viewBox="0 0 360 142" class="zb-svg zb-grid" aria-label="Zero's Live Rough Work">
        <text x="14" y="18" class="zb-lbl zb-bold">✏️ Live Rough Work · ${escapeXml((topic.code || '') + ' ' + (topic.title || '')).slice(0, 42)}</text>
        ${cardsSvg}
      </svg>`;
  }

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function escapeXml(s) {
    return escapeHtml(s).replace(/'/g, '&apos;');
  }
  function escapeRegExp(s) {
    return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // =========================================================================
  // DYNAMIC PACK LOADER (loads data/lbl_c11_01_09.js + future batches)
  // =========================================================================
  const PACK_FILES = [
    './data/lbl_c11_01_09.js',
    './data/lbl_c11_10_19.js',
    './data/lbl_c12_01_13.js'
  ];
  let packsLoaded = false;

  function loadDataPacks() {
    if (packsLoaded) return Promise.resolve();
    packsLoaded = true;
    const loads = PACK_FILES.map((src) => new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false); // optional future packs
      document.head.appendChild(s);
    }));
    return Promise.all(loads);
  }

  // =========================================================================
  // LICENSE & STORAGE HELPERS
  // =========================================================================
  function isProUser() {
    try {
      if (window.AtlasLicense && typeof window.AtlasLicense.isPro === 'function') {
        return Boolean(window.AtlasLicense.isPro());
      }
    } catch (_) {}
    return false;
  }

  function isChapterLocked(chId) {
    if (isProUser()) return false;
    return !FREE_CHAPTER_IDS.has(chId);
  }

  function getSavedJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }
  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  // API on/off toggle: default OFF. OFF = device voice + offline explanations only, no API calls, no key nagging.
  const API_TOGGLE_KEY = 'nz_api_enabled_v1';
  function isApiEnabled() {
    try { return localStorage.getItem(API_TOGGLE_KEY) === '1'; } catch (_) { return false; }
  }
  function setApiEnabled(on) {
    try { localStorage.setItem(API_TOGGLE_KEY, on ? '1' : '0'); } catch (_) {}
  }

  // Explanation model (Om's decision): WRITTEN Hinglish explanation card is
  // the main thing — always shown, never auto-spoken by default (Hindi TTS
  // language/voice problems made the spoken explainer unreliable). Student
  // can tap the speaker on the card to hear it, or turn this toggle ON to
  // get the old auto-speak behaviour. Default OFF.
  const EXPLAIN_VOICE_AUTO_KEY = 'nz_explain_voice_auto_v1';
  function isExplainVoiceAuto() {
    try { return localStorage.getItem(EXPLAIN_VOICE_AUTO_KEY) === '1'; } catch (_) { return false; }
  }
  function setExplainVoiceAuto(on) {
    try { localStorage.setItem(EXPLAIN_VOICE_AUTO_KEY, on ? '1' : '0'); } catch (_) {}
  }
  const EXPLAIN_FALLBACK_TEXT = 'ध्यान दो: इस line का हर keyword NEET के लिए बहुत ज़रूरी है। Exact NCERT wording याद रखो — exam में यहीं से statement बनता है।';

  function getGeminiKey() {
    if (!isApiEnabled()) return '';
    try {
      const vc = JSON.parse(localStorage.getItem('ncertzero_voice_cfg_v1') || '{}');
      if (vc && vc.geminiKey && vc.geminiKey.trim()) return vc.geminiKey.trim();
    } catch (_) {}
    const keys = ['pyqzero_private_ai_cfg_v1', 'ncertzero_private_ai_key', 'ncertzero_gemini_key', 'atlas_ai_key'];
    for (const k of keys) {
      try {
        const v = localStorage.getItem(k);
        if (!v) continue;
        if (v.startsWith('{')) {
          const parsed = JSON.parse(v);
          if (parsed && parsed.apiKey) return parsed.apiKey;
        } else if (v.startsWith('AIza')) {
          return v.trim();
        }
      } catch (_) {}
    }
    return '';
  }

  // =========================================================================
  // SYLLABUS CHAPTER CATALOG (STRICT 32 NEET UG 2027 CHAPTERS ONLY)
  // =========================================================================
  function getSyllabusChapters() {
    const all = Array.isArray(window.__BIOSCOPE_CHAPTERS__) ? window.__BIOSCOPE_CHAPTERS__ : [];
    const packs = window.__NCERT_LBL_PACKS__ || {};
    const custom = getSavedJson(STORAGE_KEY_CUSTOM, {});

    const filtered = all.filter((c) => !DELETED_SYLLABUS_IDS.has(c.id));
    let c11Num = 0, c12Num = 0;

    return filtered.map((c) => {
      const is11 = String(c.id || '').startsWith('c11-');
      const newNum = is11 ? ++c11Num : ++c12Num;
      const pack = packs[c.id] || custom[c.id] || null;
      const totalLines = pack ? pack.topics.reduce((acc, t) => acc + (t.lines ? t.lines.length : 0), 0) : 0;
      return {
        id: c.id,
        cls: is11 ? 11 : 12,
        newNum,
        title: c.title,
        hasExactPack: Boolean(pack),
        topicCount: pack ? pack.topics.length : 0,
        lineCount: totalLines,
        pack,
      };
    });
  }

  function getFallbackTopicForUnpackedChapter(ch) {
    const richMap = window.__BIOSCOPE_RICH_NOTES__ || {};
    // Match rich notes key like "11-8" or "12-2"
    const rawChNum = parseInt(String(ch.id).split('-')[1], 10);
    const rich = richMap[`${ch.cls}-${rawChNum}`];
    const lines = (rich && Array.isArray(rich.ncertLines) && rich.ncertLines.length)
      ? rich.ncertLines
      : [`Upload or paste NCERT PDF text for ${ch.title} using "+ Load NCERT" to unlock 100% verbatim line-by-line reading.`];
    return {
      code: `${ch.newNum}.1`,
      title: `${ch.title} (High-Yield Summary)`,
      lines,
      meta: lines.map(() => ({})),
      five: lines.slice(0, 5).map((l, i) => [`Point ${i + 1}`, l.slice(0, 95)]),
      isFallback: true
    };
  }

  // =========================================================================
  // INSTANT OFFLINE HINGLISH EXPLAINER + BYOK GEMINI UPGRADE
  // =========================================================================
  function buildOfflineHinglish(line, meta, topicCode, lineIdx) {
    if (CURATED_HINGLISH[topicCode] && CURATED_HINGLISH[topicCode][lineIdx]) {
      return CURATED_HINGLISH[topicCode][lineIdx];
    }
    const ln = String(line || '').trim();
    const m = meta || {};
    const keyTerm = m.b || m.u || m.c || '';
    const note = m.n ? `। खास बात: ${m.n}` : '';
    if (m.p) {
      return `यह सीधा ${m.p} का सवाल है! यहाँ "${keyTerm || ln.slice(0, 52)}" पर ध्यान दो${note}। NEET में इस line के exact words से सीधा statement-based सवाल बनता है।`;
    }
    const defMatch = ln.match(/is called (?:a |an |the )?([^.,;]+)/i) || ln.match(/are called (?:the )?([^.,;]+)/i) || ln.match(/known as (?:a |an |the )?([^.,;]+)/i);
    if (defMatch) {
      return `परिभाषा पर ध्यान दो: यहाँ "${defMatch[1].trim()}" को define किया गया है${note}। NEET में अक्सर term और definition आपस में बदलकर trap बनाते हैं।`;
    }
    const contrastMatch = ln.match(/(.{12,75}?)(?:,\s*(?:whereas|while|but)\s+)(.{12,75})/i);
    if (contrastMatch) {
      return `तुलना ध्यान से देखो: एक तरफ "${contrastMatch[1].trim()}" है और दूसरी तरफ "${contrastMatch[2].trim().replace(/[.,;]+$/, '')}"${note}। दोनों का अंतर पक्का याद रखो।`;
    }
    const numMatch = ln.match(/(\d+(?:[.,–-]\d+)?\s*(?:%|per cent|°\s*C|nm|µm|mm|cm|mL|L|days|weeks|months|years|bp|million|billion|tons|S|ATP|NADH|FADH2|chromosomes))/i);
    if (numMatch) {
      return `Exact NCERT value याद रखो: "${numMatch[1]}"${keyTerm ? ` (${keyTerm})` : ''}${note}। Exam में number थोड़ा सा बदलकर गलत statement बना देते हैं।`;
    }
    if (keyTerm && m.c && keyTerm !== m.c) {
      return `आसान भाषा में: यहाँ मुख्य concept "${keyTerm}" और इसकी खास value "${m.c}" है${note}। इस exact pair को दिमाग में पक्का बैठा लो।`;
    }
    if (keyTerm) {
      return `मुख्य NCERT point: यहाँ पूरा focus "${keyTerm}" पर है${note}। इसकी exact wording Assertion-Reason सवालों के लिए बहुत ज़रूरी है।`;
    }
    return `ध्यान से समझो: यह NCERT की exact line है — इसका हर keyword NEET के Statement और Assertion-Reason सवालों में सीधा पूछा जा सकता है।`;
  }

  function getActiveGeminiModel() {
    const retired = new Set(['gemini-2.0-flash', 'gemini-1.5-pro', 'gemini-1.5-flash']);
    try {
      const parsed = JSON.parse(localStorage.getItem('pyqzero_private_ai_cfg_v1') || '{}');
      const m = (parsed.customModel || parsed.model || '').trim();
      if (m && !retired.has(m)) return m;
    } catch (_) {}
    return 'gemini-2.5-flash-lite';
  }

    let cachedFastGeminiModel = '';
  const inFlightExplain = new Map();
  const inFlightTopicBatch = new Set();

  async function callGeminiFast(prompt, apiKey, timeoutMs = 7000) {
    if (!isApiEnabled() || !apiKey) return '';
    const primary = getActiveGeminiModel();
    const candidates = Array.from(new Set([
      cachedFastGeminiModel,
      'gemini-2.5-flash-lite',
      'gemini-2.5-flash',
      primary
    ].filter(Boolean)));

    for (const model of candidates) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
      try {
        const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: ctrl ? ctrl.signal : undefined,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.4, maxOutputTokens: 180 }
          })
        });
        if (timer) clearTimeout(timer);
        if (!resp.ok) continue;
        const data = await resp.json();
        const text = (data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
        if (text) {
          cachedFastGeminiModel = model;
          return text;
        }
      } catch (_) {
        if (timer) clearTimeout(timer);
      }
    }
    return '';
  }

  async function prefetchTopicExplanations(ch, topic) {
    if (!isApiEnabled()) return;
    if (!ch || !topic || !Array.isArray(topic.lines) || !topic.lines.length) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const apiKey = getGeminiKey();
    if (!apiKey) return;
    const batchId = `${ch.id}_${topic.code}`;
    if (inFlightTopicBatch.has(batchId)) return;

    const cache = getSavedJson(STORAGE_KEY_AI_CACHE, {});
    const missing = [];
    for (let i = 0; i < topic.lines.length; i++) {
      const ck = `${ch.id}_${topic.code}_${i}`;
      const hasCur = Boolean(CURATED_HINGLISH[topic.code] && CURATED_HINGLISH[topic.code][i]);
      if (!hasCur && !cache[ck]) missing.push({ i, line: topic.lines[i] });
    }
    if (!missing.length) return;

    inFlightTopicBatch.add(batchId);
    try {
      // Process up to 12 lines in ONE single ultra-fast JSON batch call (~1.5s total for the whole page!)
      const chunk = missing.slice(0, 12);
      const numbered = chunk.map((m) => `${m.i}: ${m.line}`).join('\n');
      const prompt = `You are an elite urban Indian NEET Biology teacher. For each numbered NCERT line from "${topic.title}", write a crisp 1-2 sentence Hinglish explanation (max 170 chars each, Devanagari Hindi + English biology terms, include NEET trap if relevant). Plain spoken text ONLY — NO markdown, NO asterisks, NO emojis. Return ONLY valid JSON object mapping index string to explanation string (e.g. {"0":"...","1":"..."}):\n${numbered}`;
      const primary = getActiveGeminiModel();
      const candidates = Array.from(new Set([cachedFastGeminiModel, 'gemini-2.5-flash-lite', 'gemini-2.5-flash', primary].filter(Boolean)));
      for (const model of candidates) {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
        try {
          const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ctrl ? ctrl.signal : undefined,
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.35, maxOutputTokens: 1600 }
            })
          });
          if (timer) clearTimeout(timer);
          if (!resp.ok) continue;
          const data = await resp.json();
          const rawTxt = (data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
          const cleanedJson = rawTxt.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
          const parsed = JSON.parse(cleanedJson);
          if (parsed && typeof parsed === 'object') {
            cachedFastGeminiModel = model;
            const latestCache = getSavedJson(STORAGE_KEY_AI_CACHE, {});
            for (const item of chunk) {
              const val = stripMarkdownSymbols(parsed[String(item.i)] || '');
              if (val && val.length > 10) {
                latestCache[`${ch.id}_${topic.code}_${item.i}`] = val;
              }
            }
            saveJson(STORAGE_KEY_AI_CACHE, latestCache);
            break;
          }
        } catch (_) {
          if (timer) clearTimeout(timer);
        }
      }
    } finally {
      inFlightTopicBatch.delete(batchId);
    }
  }

  async function fetchGeminiHinglish(line, topicTitle, cacheKey) {
    const cache = getSavedJson(STORAGE_KEY_AI_CACHE, {});
    if (cache[cacheKey]) return stripMarkdownSymbols(cache[cacheKey]);
    if (inFlightExplain.has(cacheKey)) return inFlightExplain.get(cacheKey);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
    if (!isApiEnabled()) return null;
    const apiKey = getGeminiKey();
    if (!apiKey) return null;

    const job = (async () => {
      const prompt = `You are an elite urban Indian NEET Biology teacher. Explain this exact NCERT line from "${topicTitle}" in 1-2 short, super-crisp Hinglish sentences (under 170 characters total so audio never clips): write Hindi words in clean Devanagari script and keep all English/Biology terms in English. Add a quick NEET trap tip if relevant. Plain spoken text ONLY — NO markdown, NO asterisks, NO bullets, NO emojis, NO greeting:\n"${line}"`;
      const raw = await callGeminiFast(prompt, apiKey, 6500);
      const text = stripMarkdownSymbols(raw);
      if (text && text.length > 10) {
        const latestCache = getSavedJson(STORAGE_KEY_AI_CACHE, {});
        latestCache[cacheKey] = text;
        saveJson(STORAGE_KEY_AI_CACHE, latestCache);
        return text;
      }
      return null;
    })();
    inFlightExplain.set(cacheKey, job);
    try { return await job; } finally { inFlightExplain.delete(cacheKey); }
  }

  // =========================================================================
  // AUTO-BUILDER FOR TRAP RECALL & TEST MCQS (for all 131 topics!)
  // =========================================================================
  // =========================================================================
  // SMART QUESTION & DISTRACTOR ENGINE (v10.0 — 0 Mismatches Across 424 Topics)
  // =========================================================================
  const JUNK_TERM_START_RE = /^(figure|fig\.?|table|box|section|chapter|in addition|as over|though all|in animals|in plants|in fact|for example|however|therefore|moreover|similarly|actually|basically|generally|usually|sometimes|often|always|never|these|those|this|that|there|here|when|where|while|which|what|such|some|many|most|each|every|both|other|another|only|also|thus|hence|since|because|although|after|before|during|about|into|from|with|without|under|within|between|through|on the|of the|in the|to the|at the|by the|as the|for the|and the|is the|are the|was the|were the|it is|they are|there are|this is|these are|even though|not only|as well|in order)\b/i;
  const JUNK_TERM_END_RE = /\b(too|also|very|and|or|of|in|on|to|for|with|by|the|a|an|is|are|was|were|which|that|can|may|will|from|into|than|then|but|so|if|as)$/i;

  function isJunkTerm(raw) {
    const s = String(raw || '').trim();
    if (!s || s.length < 2 || s.length > 34) return true;
    if (/^[^A-Za-z0-9]+$/.test(s)) return true;
    if (JUNK_TERM_START_RE.test(s)) return true;
    if (JUNK_TERM_END_RE.test(s)) return true;
    // Reject broken clause fragments with > 4 words
    if (s.split(/\s+/).length > 4) return true;
    return false;
  }

  function isQuantLike(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (!s) return false;
    // Bio identifiers starting with letters like P700, pBR322, C4 pathway, F1, G0, S phase, CO2, H2O are NOT quantities
    if (/^[a-z]/i.test(s)) return false;
    if (/^\d/.test(s)) return true;
    return false;
  }

  function replaceWholeTerm(line, target, blankStr, replaceAll) {
    if (!line || !target) return null;
    const esc = escapeRegExp(target);
    const flags = replaceAll ? 'gi' : 'i';
    // Match target only when not immediately preceded or followed by an alphanumeric character
    const re = new RegExp(`(?<![A-Za-z0-9])${esc}(?![A-Za-z0-9])`, flags);
    if (!re.test(line)) return null;
    // Reset lastIndex and replace
    const re2 = new RegExp(`(?<![A-Za-z0-9])${esc}(?![A-Za-z0-9])`, flags);
    return line.replace(re2, blankStr);
  }

  function collectChapterTerms(ch, excludeLower) {
    const seen = new Set();
    const terms = [];
    const add = (raw) => {
      const t = String(raw || '').trim().replace(/^[,.;:()\-–—]+|[,.;:()\-–—]+$/g, '');
      if (isJunkTerm(t) || t.length < 3) return;
      const low = t.toLowerCase();
      if (excludeLower && (low === excludeLower || low.includes(excludeLower) || excludeLower.includes(low))) return;
      if (seen.has(low)) return;
      seen.add(low);
      terms.push(t);
    };
    const topics = (ch && Array.isArray(ch.topics)) ? ch.topics : [];
    for (const tp of topics) {
      const metas = tp.meta || [];
      for (const m of metas) {
        if (!m) continue;
        if (m.b) add(m.b);
        if (m.c) add(m.c);
        if (m.u) add(m.u);
      }
    }
    // Also mine clean domain terms (acronyms or single/hyphenated bio terms, never sentence-start stop phrases)
    if (terms.length < 24) {
      const stop = new Set(['The','This','These','That','Those','However','Therefore','Moreover','Also','Thus','Hence','When','Where','While','Since','Because','Although','After','Before','During','Chapter','Figure','Table','NCERT','Some','Many','Most','Each','Every','Such','Both','Other','Another','Under','Within','Between','Through','About','Into','From','With','Without','According','Note','Here','Now','Similarly','Generally','Usually','Actually','Basically','Sometimes','Often','Always','Never','Only','What','Which','Though','Even','Whereas','Besides','Further','Indeed','Still','Yet','Then','Thus','Rather','Instead','Unlike','Among','Upon','Over','Above','Below','Around','Across','Along','Behind','Beyond','Inside','Outside']);
      for (const tp of topics) {
        for (const ln of (tp.lines || [])) {
          // Skip first word of sentence to avoid capitalized transition words
          const body = String(ln).replace(/^\s*[A-Z][a-z]+\b/, '');
          const matches = body.match(/\b(?:[A-Z]{2,6}|[a-z]{4,16}-[a-z]{3,14}|[A-Z][a-z]{3,18})\b/g) || [];
          for (const w of matches) {
            if (stop.has(w) || isJunkTerm(w)) continue;
            add(w);
            if (terms.length >= 60) break;
          }
          if (terms.length >= 60) break;
        }
        if (terms.length >= 60) break;
      }
    }
    return terms;
  }

  function makeSmartDistractors(target, lineText, topic, ch, count) {
    const t = String(target || '').trim();
    const tLow = t.toLowerCase();
    const lnLow = String(lineText || '').toLowerCase();
    const targetQuant = isQuantLike(t);
    const out = [];

    const ANTONYM_ALLOW = new Set(['aerobic|anaerobic', 'anaerobic|aerobic', 'mitosis|amitosis', 'amitosis|mitosis', 'biotic|abiotic', 'abiotic|biotic', 'sexual|asexual', 'asexual|sexual', 'symmetrical|asymmetrical', 'asymmetrical|symmetrical']);

    const pushIfValid = (cand, allowSubstr) => {
      const c = String(cand || '').trim();
      const cLow = c.toLowerCase();
      if (!c || cLow === tLow || isJunkTerm(c)) return;
      if (out.some(x => x.toLowerCase() === cLow)) return;
      // HARD TYPE BARRIER: never mix numeric/percentage quantities with text/noun terms
      if (isQuantLike(c) !== targetQuant) return;
      // Prevent trivial substring overlap unless explicitly allowed biological antonym
      if (!allowSubstr && tLow.length >= 4 && cLow.length >= 4 && !ANTONYM_ALLOW.has(`${tLow}|${cLow}`)) {
        if (tLow.includes(cLow) || cLow.includes(tLow)) return;
      }
      if (lnLow.includes(cLow) && cLow.length > 3 && !targetQuant) return;
      out.push(c);
    };

    // 1. Year trap (e.g., 1951 -> 1961, 1971, 1941)
    if (/^(18|19|20)\d{2}$/.test(t)) {
      const yr = parseInt(t, 10);
      for (const d of [10, -10, 5, -5, 20, -20]) {
        const ny = yr + d;
        if (ny >= 1800 && ny <= 2025) pushIfValid(String(ny), true);
        if (out.length >= count) return out.slice(0, count);
      }
    }

    // 2A. Numeric range + optional multi-word unit (e.g., "90-92 per cent", "6-15 pairs", "12-16 gms", "0.2-1.0 µm", "40-50 per cent")
    const rangeMatch = t.match(/^(\d+(?:\.\d+)?)\s*([-–—])\s*(\d+(?:\.\d+)?)(\s+.*|\s*[%°µμA-Za-z].*)?$/);
    if (rangeMatch) {
      const a = parseFloat(rangeMatch[1]);
      const dash = rangeMatch[2];
      const b = parseFloat(rangeMatch[3]);
      const unit = rangeMatch[4] || '';
      const isInt = !rangeMatch[1].includes('.') && !rangeMatch[3].includes('.');
      const isPct = /%|per\s*cent/i.test(unit);
      const span = Math.max(b - a, isInt ? 1 : 0.2);
      const shifts = isPct
        ? [ -20, -30, 15, -10, 25, -40, 10 ]
        : [ span * 1.5, -span, span * 2.5, span * 0.5, -span * 0.5 ];
      for (const sh of shifts) {
        let na = a + sh;
        let nb = b + sh;
        if (na <= 0 || nb <= na) continue;
        if (isPct && nb > 99) continue;
        const fa = isInt ? Math.round(na) : Number(na.toFixed(1));
        const fb = isInt ? Math.round(nb) : Number(nb.toFixed(1));
        if (fa === a && fb === b) continue;
        pushIfValid(`${fa}${dash}${fb}${unit}`, true);
        if (out.length >= count) return out.slice(0, count);
      }
    }

    // 2B. Single number + optional multi-word/complex unit (e.g., "55 per cent", "0.04 per cent", "360 µlL-1", "18 ATP", "2 billion", "70S")
    const numUnit = t.match(/^(\d+(?:\.\d+)?)(\s+.*|\s*[A-Za-z%°µμ].*)?$/);
    if (numUnit) {
      const rawNum = numUnit[1];
      const val = parseFloat(rawNum);
      const unit = numUnit[2] || '';
      const decMatch = rawNum.match(/\.(\d+)/);
      const decPlaces = decMatch ? decMatch[1].length : 0;
      const isPct = /%|per\s*cent/i.test(unit);
      let steps;
      if (isPct && val < 1) {
        steps = [0.02, -0.02, 0.05, 0.1, -0.01, 0.2];
      } else if (isPct) {
        steps = [-15, 15, -25, 25, -10, 10, -35, 35];
      } else if (val >= 100) {
        steps = [50, -50, 100, -100, 150, -25];
      } else if (val >= 10) {
        steps = [10, -5, 5, 20, -10, 15];
      } else if (val >= 1) {
        steps = [1, 2, -1, 3, 4, 5];
      } else {
        steps = [0.2, -0.1, 0.5, 1.0, 0.3];
      }
      for (const d of steps) {
        const nv = val + d;
        if (nv <= 0) continue;
        if (isPct && nv >= 100) continue;
        const formatted = decPlaces > 0 ? nv.toFixed(decPlaces) : String(Math.round(nv));
        if (formatted === rawNum) continue;
        pushIfValid(formatted + unit, true);
        if (out.length >= count) return out.slice(0, count);
      }
    }

    // 3. Semantic NEET Biology antonym & related-term bank
    const pairMap = {
      'aerobic': ['anaerobic', 'fermentative', 'facultative'],
      'anaerobic': ['aerobic', 'oxidative', 'respiratory'],
      'haploid': ['diploid', 'triploid', 'polyploid'],
      'diploid': ['haploid', 'triploid', 'tetraploid'],
      'mitosis': ['meiosis', 'amitosis', 'binary fission'],
      'meiosis': ['mitosis', 'amitosis', 'budding'],
      'prokaryotic': ['eukaryotic', 'multicellular', 'acellular'],
      'eukaryotic': ['prokaryotic', 'acellular', 'unicellular'],
      'autotrophic': ['heterotrophic', 'saprophytic', 'parasitic'],
      'heterotrophic': ['autotrophic', 'chemoautotrophic', 'photosynthetic'],
      'dominant': ['recessive', 'codominant', 'incomplete dominant'],
      'recessive': ['dominant', 'codominant', 'epistatic'],
      'in situ': ['ex situ', 'in vitro', 'in vivo'],
      'ex situ': ['in situ', 'in vivo', 'natural habitat'],
      'active': ['passive', 'facilitated', 'osmotic'],
      'passive': ['active', 'energy-dependent', 'symport'],
      'serum': ['lymph', 'plasma', 'fibrinogen'],
      'lymph': ['serum', 'plasma', 'interstitial fluid'],
      'plasma': ['serum', 'lymph', 'cytoplasm'],
      'arteries': ['veins', 'capillaries', 'venules'],
      'veins': ['arteries', 'arterioles', 'capillaries'],
      'systole': ['diastole', 'depolarisation', 'repolarisation'],
      'diastole': ['systole', 'contraction', 'ventricular ejection'],
      'xylem': ['phloem', 'cambium', 'pericycle'],
      'phloem': ['xylem', 'cortex', 'endodermis'],
      'p700': ['P680', 'PS II', 'plastocyanin'],
      'p680': ['P700', 'PS I', 'ferredoxin'],
      'pbr322': ['pUC18', 'Ti plasmid', 'bacteriophage'],
      'c3 pathway': ['C4 pathway', 'CAM pathway', 'photorespiration'],
      'c4 pathway': ['C3 pathway', 'CAM pathway', 'Calvin cycle'],
      'mitochondria': ['chloroplast', 'ribosome', 'lysosome'],
      'chloroplast': ['mitochondria', 'leucoplast', 'chromoplast'],
      'grana': ['stroma', 'cristae', 'cisternae'],
      'stroma': ['grana', 'matrix', 'lumen'],
      'inspiration': ['expiration', 'diffusion', 'ventilation'],
      'expiration': ['inspiration', 'inhalation', 'perfusion'],
      'ureotelic': ['uricotelic', 'ammonotelic', 'osmoconformer'],
      'uricotelic': ['ureotelic', 'ammonotelic', 'osmoregulator'],
      'ammonotelic': ['ureotelic', 'uricotelic', 'poikilotherm']
    };
    if (pairMap[tLow]) {
      for (const p of pairMap[tLow]) {
        pushIfValid(p, true);
        if (out.length >= count) return out.slice(0, count);
      }
    }

    // 4. Same-topic key terms first, then same-chapter key terms (strictly same type!)
    const topicTerms = [];
    for (const m of (topic && topic.meta ? topic.meta : [])) {
      if (!m) continue;
      if (m.b) topicTerms.push(m.b);
      if (m.u) topicTerms.push(m.u);
      if (m.c) topicTerms.push(m.c);
    }
    const chTerms = collectChapterTerms(ch, tLow);
    const allCands = topicTerms.concat(chTerms).filter(c => !isJunkTerm(c) && isQuantLike(c) === targetQuant);
    const targetWords = t.split(/\s+/).length;
    allCands.sort((a, b) => {
      const pa = Math.abs(a.split(/\s+/).length - targetWords) * 10 + Math.abs(a.length - t.length);
      const pb = Math.abs(b.split(/\s+/).length - targetWords) * 10 + Math.abs(b.length - t.length);
      return pa - pb;
    });
    for (const c of allCands) {
      pushIfValid(c, false);
      if (out.length >= count) return out.slice(0, count);
    }

    // 5. Same-type biology fallback bank (never mixes numeric with text!)
    const fallbackBank = targetQuant
      ? ['10 per cent', '25 per cent', '50 per cent', '75 per cent']
      : ['cytoplasm', 'ribosome', 'parenchyma', 'epithelium', 'chromatin', 'homeostasis'];
    for (const g of fallbackBank) {
      pushIfValid(g, false);
      if (out.length >= count) break;
    }
    return out.slice(0, count);
  }

  function pickCleanTargetForLine(line, meta) {
    const candidates = [meta && meta.b, meta && meta.c, meta && meta.u].filter(Boolean);
    for (const raw of candidates) {
      const target = String(raw).trim();
      if (isJunkTerm(target) || target.length < 2 || target.length > 32) continue;
      // Must appear as a whole word/term in line
      const blanked = replaceWholeTerm(line, target, '______', true);
      if (!blanked || !blanked.includes('______')) continue;
      // Reject if blank appears as a leading colon heading ("______: The mode...")
      if (/^\s*______\s*:/.test(blanked)) continue;
      // Reject if target still leaks verbatim elsewhere in the blanked sentence
      if (target.length > 3 && blanked.toLowerCase().includes(target.toLowerCase())) continue;
      return { target, blanked };
    }
    return null;
  }

  function getTrapsForTopic(topic, ch) {
    if (CURATED_TRAPS[topic.code]) return CURATED_TRAPS[topic.code];
    const traps = [];
    const lines = topic.lines || [];
    const metas = topic.meta || [];
    for (let i = 0; i < lines.length && traps.length < 4; i++) {
      const picked = pickCleanTargetForLine(lines[i], metas[i]);
      if (!picked) continue;
      const { target, blanked } = picked;
      const wrongs = makeSmartDistractors(target, lines[i], topic, ch, 1);
      if (!wrongs.length) continue;
      const wrong = wrongs[0];
      traps.push({
        prompt: blanked,
        correct: target,
        wrong,
        trapMsg: `Exact NCERT Line ${i + 1} me "${target}" likha hai — "${wrong}" se confuse mat hona!`
      });
    }
    return traps;
  }

  function getTestsForTopic(topic, ch) {
    if (CURATED_TESTS[topic.code]) return CURATED_TESTS[topic.code];
    const qs = [];
    const lines = topic.lines || [];
    const metas = topic.meta || [];
    for (let i = 0; i < lines.length && qs.length < 5; i++) {
      if (!lines[i] || lines[i].length < 35) continue;
      const m = metas[i] || {};
      // Prefer b -> u -> c for test questions
      const picked = pickCleanTargetForLine(lines[i], { b: m.b, c: m.u, u: m.c });
      if (!picked) continue;
      const { target: ansWord, blanked } = picked;
      const blanked8 = blanked.replace(/______/g, '________');
      const wrongs = makeSmartDistractors(ansWord, lines[i], topic, ch, 3);
      if (wrongs.length < 3) continue;
      const opts = [ansWord, ...wrongs.slice(0, 3)];
      const shift = (i + ansWord.length) % opts.length;
      const rotated = opts.slice(shift).concat(opts.slice(0, shift));
      qs.push({
        q: `Fill in the exact NCERT blank (${topic.code} ${topic.title}):\n"${blanked8}"`,
        opts: rotated,
        ans: rotated.indexOf(ansWord),
        line: i + 1,
        pyq: m.p || 'NCERT Direct',
        exp: `Exact NCERT Line ${i + 1}: "${lines[i]}"`
      });
    }
    return qs;
  }

  // =========================================================================
  // LIVE BOOK-MARKING HTML RENDERER (animates in for lines <= activeIdx!)
  // =========================================================================
  function renderMarkedLineHtml(line, meta, isMarked) {
    let html = escapeHtml(line);
    if (!isMarked || !meta) return html;

    // 1. Star-box around critical phrase
    if (meta.b) {
      const re = new RegExp(`(${escapeRegExp(escapeHtml(meta.b))})`, 'i');
      html = html.replace(re, '<span class="lbl-box"><span class="lbl-star">★</span>$1</span>');
    }
    // 2. Hand-drawn purple oval around key number/term
    if (meta.c) {
      const re = new RegExp(`(${escapeRegExp(escapeHtml(meta.c))})`, 'i');
      html = html.replace(re, '<span class="lbl-circle">$1</span>');
    }
    // 3. Hand-drawn wavy purple underline
    if (meta.u && (!meta.b || meta.u.toLowerCase() !== meta.b.toLowerCase())) {
      const re = new RegExp(`(${escapeRegExp(escapeHtml(meta.u))})`, 'i');
      html = html.replace(re, '<span class="lbl-u">$1</span>');
    }
    return html;
  }

  // =========================================================================
  // SPEECH ENGINE (Dual-Voice: en-IN exact NCERT -> hi-IN Hinglish explainer)
  // =========================================================================
  function stripMarkdownSymbols(raw) {
    return String(raw || '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/[*`#~]/g, '')
      .replace(/^\s*[-•]\s+/gm, '')
      // Emoji / pictographs / dingbats: several Android TTS engines stall or
      // error out on these instead of skipping them.
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Final TTS-only sanitizer: keep letters (Latin + Devanagari), digits and
  // sentence punctuation; turn brackets/quotes/symbols into pauses or spaces.
  // Symbols like [ ] { } < > = + / \\ ^ _ | can make some engines stop mid-line.
  function sanitizeForTts(raw) {
    return String(raw || '')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ')
      .replace(/[\[\]{}<>]/g, ', ')
      .replace(/["“”«»]/g, ' ')
      .replace(/[=+\\^_|~`#$@%*]/g, ' ')
      .replace(/\s*([,;:])\s*/g, '$1 ')
      .replace(/(,\s*){2,}/g, ', ')
      .replace(/\s+/g, ' ')
      .replace(/^[,;:\s]+/, '')
      .trim();
  }

  // Split into short utterances (max ~120 chars). Long single utterances are
  // the #1 cause of "voice stops in the middle" on Android Chrome / Google
  // TTS (the ~15s cut-off); short chunks also mean one bad chunk can be
  // retried/skipped without losing the whole line or explanation.
  function chunkSpeechText(raw, maxLen) {
    const limit = maxLen || 120;
    const text = sanitizeForTts(raw);
    if (!text) return [];
    if (text.length <= limit) return [text];
    const pieces = [];
    // Sentence-ish pieces first, then clause pieces, then word wrap.
    const sentences = text.split(/(?<=[.!?।])\s+/).filter(Boolean);
    const pushWrapped = (str) => {
      let rest = str.trim();
      while (rest.length > limit) {
        let cut = rest.lastIndexOf(' ', limit);
        if (cut < limit * 0.45) cut = limit;
        pieces.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      if (rest) pieces.push(rest);
    };
    sentences.forEach((sentence) => {
      if (sentence.length <= limit) { pieces.push(sentence.trim()); return; }
      const clauses = sentence.split(/(?<=[,;:])\s+/).filter(Boolean);
      let buf = '';
      clauses.forEach((clause) => {
        if (clause.length > limit) {
          if (buf) { pieces.push(buf.trim()); buf = ''; }
          pushWrapped(clause);
        } else if ((buf + ' ' + clause).trim().length <= limit) {
          buf = (buf + ' ' + clause).trim();
        } else {
          if (buf) pieces.push(buf.trim());
          buf = clause;
        }
      });
      if (buf) pieces.push(buf.trim());
    });
    return pieces.filter(Boolean);
  }

  // v11.8 — Hinglish -> Devanagari Speech Converter (for native hi-IN Female pronunciation)
  const HINGLISH_DEVA_MAP = {
    hai:'है', hain:'हैं', tha:'था', thi:'थी', the:'थे', ho:'हो', hoga:'होगा', hogi:'होगी', honge:'होंगे',
    hota:'होता', hoti:'होती', hote:'होते', hua:'हुआ', hui:'हुई', hue:'हुए',
    ka:'का', ki:'की', ke:'के', ko:'को', me:'में', mein:'में', se:'से', par:'पर', pe:'पे', tak:'तक',
    ye:'ये', yeh:'ये', wo:'वो', woh:'वो', is:'इस', us:'उस', in:'इन', un:'उन',
    iske:'इसके', iski:'इसकी', iska:'इसका', isko:'इसको', isme:'इसमें', ismein:'इसमें', isse:'इससे',
    uske:'उसके', uski:'उसकी', uska:'उसका', usko:'उसको', usme:'उसमें', usmein:'उसमें', usse:'उससे',
    inke:'इनके', inki:'इनकी', inka:'इनका', inko:'इनको', inme:'इनमें',
    unke:'उनके', unki:'उनकी', unka:'उनका', unko:'उनको', unme:'उनमें',
    jiske:'जिसके', jiski:'जिसकी', jiska:'जिसका', jisko:'जिसको', jisme:'जिसमें', jis:'जिस', jise:'जिसे', jinhe:'जिन्हें', jinke:'जिनके', jo:'जो',
    aur:'और', ya:'या', lekin:'लेकिन', magar:'मगर', parantu:'परंतु', nahi:'नहीं', nahin:'नहीं', mat:'मत', na:'ना',
    bhi:'भी', hi:'ही', toh:'तो', to:'तो', kyunki:'क्योंकि', taaki:'ताकि', isliye:'इसलिए', agar:'अगर', jab:'जब', tab:'तब', phir:'फिर', fir:'फिर',
    jaise:'जैसे', jaisa:'जैसा', jaisi:'जैसी', waise:'वैसे', aisa:'ऐसा', aisi:'ऐसी', aise:'ऐसे', kaisa:'कैसा',
    har:'हर', ek:'एक', do:'दो', teen:'तीन', char:'चार', dono:'दोनों', sab:'सब', sabhi:'सभी', sabse:'सबसे', kuch:'कुछ', koi:'कोई', kai:'कई', bahut:'बहुत', bohot:'बहुत', kaafi:'काफी', zyada:'ज़्यादा', jyada:'ज़्यादा', kam:'कम',
    alag:'अलग', poora:'पूरा', pura:'पूरा', poori:'पूरी', puri:'पूरी', poore:'पूरे', aadha:'आधा', sirf:'सिर्फ़', keval:'केवल', bilkul:'बिल्कुल',
    andar:'अंदर', bahar:'बाहर', bahari:'बाहरी', upar:'ऊपर', neeche:'नीचे', niche:'नीचे', beech:'बीच', paas:'पास', door:'दूर', saath:'साथ', bina:'बिना', taraf:'तरफ़', aage:'आगे', peeche:'पीछे', piche:'पीछे', pehle:'पहले', baad:'बाद', baadme:'बाद में',
    kaam:'काम', naam:'नाम', jagah:'जगह', tarah:'तरह', prakar:'प्रकार', roop:'रूप', bhag:'भाग', hissa:'हिस्सा', ginti:'गिनती', matra:'मात्रा', sankhya:'संख्या',
    aam:'आम', taur:'तौर', seedha:'सीधा', sidha:'सीधा', aasani:'आसानी', asani:'आसानी', gaadha:'गाढ़ा', gadha:'गाढ़ा', patla:'पतला', mota:'मोटा', chota:'छोटा', chhota:'छोटा', bada:'बड़ा', badi:'बड़ी', bade:'बड़े', lamba:'लंबा', gol:'गोल',
    banta:'बनता', banti:'बनती', bante:'बनते', ban:'बन', bana:'बना', bani:'बनी', bane:'बने',
    banata:'बनाता', banati:'बनाती', banate:'बनाते', banana:'बनाना',
    badhana:'बढ़ाना', badhata:'बढ़ाता', badhati:'बढ़ाती', badhate:'बढ़ाते', badhta:'बढ़ता', badhti:'बढ़ती', badhte:'बढ़ते',
    karta:'करता', karti:'करती', karte:'करते', kar:'कर', karna:'करना', kiya:'किया', kiye:'किये',
    kehte:'कहते', kehta:'कहता', kehti:'कहती', kaha:'कहा', bolte:'बोलते', bolta:'बोलता', bolti:'बोलती',
    poochta:'पूछता', puchta:'पूछता', poochte:'पूछते', aata:'आता', aati:'आती', aate:'आते', aaya:'आया', aayi:'आई',
    jata:'जाता', jati:'जाती', jate:'जाते', gaya:'गया', gayi:'गई', gaye:'गए',
    deta:'देता', deti:'देती', dete:'देते', dena:'देना', diya:'दिया',
    leta:'लेता', leti:'लेती', lete:'लेते', lena:'लेना', liya:'लिया',
    milta:'मिलता', milti:'मिलती', milte:'मिलते', mila:'मिला', mili:'मिली',
    dikhta:'दिखता', dikhti:'दिखती', dikhte:'दिखते', dekh:'देख', dekho:'देखो',
    rehta:'रहता', rehti:'रहती', rehte:'रहते', rehna:'रहना', rakhta:'रखता', rakhti:'रखती', rakhte:'रखते',
    chalta:'चलता', chalti:'चलती', chalte:'चलते', ruk:'रुक', rukta:'रुकता',
    bhara:'भरा', bhari:'भरी', bhare:'भरे', mud:'मुड़', mudkar:'मुड़कर', juda:'जुड़ा', judi:'जुड़ी', jude:'जुड़े',
    toot:'टूट', tootta:'टूटता', tootti:'टूटती', nikalta:'निकलता', nikalti:'निकलती', nikalte:'निकलते',
    paya:'पाया', payi:'पाई', paye:'पाए', paaya:'पाया', paayi:'पाई', paaye:'पाए',
    sakta:'सकता', sakti:'सकती', sakte:'सकते', sake:'सके', chahiye:'चाहिए', padta:'पड़ता', padti:'पड़ती', padte:'पड़ते',
    wala:'वाला', wali:'वाली', wale:'वाले', apna:'अपना', apni:'अपनी', apne:'अपने', khud:'ख़ुद', yaad:'याद', rakhna:'रखना', rakho:'रखो', dhyan:'ध्यान', zaroori:'ज़रूरी', jaroori:'ज़रूरी', zaruri:'ज़रूरी',
    ab:'अब', abhi:'अभी', yahan:'यहाँ', wahan:'वहाँ', kahan:'कहाँ', kya:'क्या', kyun:'क्यों', kaise:'कैसे', kab:'कब', kaun:'कौन',
    matlab:'मतलब', yaani:'यानी', yani:'यानी', sidhe:'सीधे', seedhe:'सीधे', bilkul:'बिल्कुल', sahi:'सही', galat:'गलत'
  };
  function hinglishToDevanagariForSpeech(text) {
    if (!text) return text;
    return String(text).replace(/\b([a-zA-Z]+)\b/g, (word) => {
      // Keep ALL-CAPS acronyms (ATP, DNA, NEET) untouched
      if (word.length >= 2 && word === word.toUpperCase()) return word;
      const mapped = HINGLISH_DEVA_MAP[word.toLowerCase()];
      return mapped || word;
    });
  }

  function cleanForSpeech(raw, isHindi) {
    const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
    const numToWords = (numStr) => {
      const n = Number(numStr);
      const map = {
        0:'zero',1:'one',2:'two',3:'three',4:'four',5:'five',6:'six',7:'seven',8:'eight',9:'nine',
        10:'ten',11:'eleven',12:'twelve',13:'thirteen',14:'fourteen',15:'fifteen',16:'sixteen',
        17:'seventeen',18:'eighteen',19:'nineteen',20:'twenty',30:'thirty',40:'forty',50:'fifty',
        60:'sixty',70:'seventy',80:'eighty',90:'ninety',100:'hundred'
      };
      if (map[n] !== undefined) return map[n];
      if (n > 20 && n < 100) return `${map[Math.floor(n/10)*10]} ${map[n%10]}`;
      return numStr;
    };

    let s = stripMarkdownSymbols(raw);
    s = s.replace(/[★☆•✂⚡🔒✓✨🔥💡🎯📌🧠]/g, ' ');
    s = s.replace(/\(sing\.:?\s*([^)]+)\)/gi, '(singular $1)');
    s = s.replace(/\be\.g\./gi, 'for example');
    s = s.replace(/\bi\.e\./gi, 'that is');
    s = s.replace(/\betc\./gi, 'etcetera');
    s = s.replace(/\bapprox\./gi, 'approximately');

    // 1. Scientific cubic/square & per-unit expressions BEFORE number-range rules
    s = s.replace(/\bper\s+mm[3³]\b/gi, 'per cubic millimeter');
    s = s.replace(/\bmm\s*[–−-]\s*3\b|\bmm⁻³\b/gi, 'per cubic millimeter');
    s = s.replace(/\bmm[3³]\b/gi, 'cubic millimeter');
    s = s.replace(/\bper\s+cm[3³]\b/gi, 'per cubic centimeter');
    s = s.replace(/\bcm\s*[–−-]\s*3\b|\bcm⁻³\b/gi, 'per cubic centimeter');
    s = s.replace(/\bcm[3³]\b/gi, 'cubic centimeter');
    s = s.replace(/\bper\s+m[3³]\b/gi, 'per cubic meter');
    s = s.replace(/\bm\s*[–−-]\s*3\b|\bm⁻³\b/gi, 'per cubic meter');
    s = s.replace(/\bm[3³]\b/gi, 'cubic meter');
    s = s.replace(/\bmm[2²]\b/gi, 'square millimeter');
    s = s.replace(/\bcm[2²]\b/gi, 'square centimeter');
    s = s.replace(/\bm[2²]\b/gi, 'square meter');
    s = s.replace(/\bmm\s*Hg\b/g, 'millimeters of mercury');

    // 2. Plural & singular NCERT Biology acronyms (prevents "R B C S" -> natural "R B Cees")
    const BIO_PRON = [
      [/\bRBCs\b/g, 'R B Cees'], [/\bRBC\b/g, 'R B C'],
      [/\bWBCs\b/g, 'W B Cees'], [/\bWBC\b/g, 'W B C'],
      [/\bIUDs\b/g, 'I U Dees'], [/\bIUD\b/g, 'I U D'],
      [/\bSTIs\b/g, 'S T Eyes'], [/\bSTDs\b/g, 'S T Dees'],
      [/\bPGRs\b/g, 'P G Ars'], [/\bGMOs\b/g, 'G M Ohs'], [/\bGMO\b/g, 'G M O'],
      [/\bVNTRs\b/g, 'V N T Ars'], [/\bSNPs\b/g, 'S N Pees'],
      [/\bmRNAs\b/g, 'M R N Ays'], [/\bmRNA\b/g, 'M R N A'],
      [/\btRNAs\b/g, 'T R N Ays'], [/\btRNA\b/g, 'T R N A'],
      [/\brRNAs\b/g, 'R R N Ays'], [/\brRNA\b/g, 'R R N A'],
      [/\bARTs\b/g, 'A R Tees'],
      [/\bpO2\b|\bpO₂\b/g, 'partial pressure of oxygen'],
      [/\bpCO2\b|\bpCO₂\b/g, 'partial pressure of carbon dioxide'],
      [/\bO2\b|\bO₂\b/g, 'oxygen'],
      [/\bCO2\b|\bCO₂\b/g, 'carbon dioxide'],
      [/\bH2O\b|\bH₂O\b/g, 'water'],
      [/\bNH3\b|\bNH₃\b/g, 'ammonia'],
      [/\bFADH2\b|\bFADH₂\b/g, 'F A D H two'],
      [/\bNADPH\b/g, 'N A D P H'], [/\bNADH\b/g, 'N A D H'],
      [/\bHb\b/g, 'haemoglobin'], [/\bpH\b/g, 'P H'],
      [/\bECG\b/g, 'E C G'], [/\bGFR\b/g, 'G F R'], [/\bADH\b/g, 'A D H'],
      [/\bFSH\b/g, 'F S H'], [/\bLH\b/g, 'L H'], [/\bGnRH\b/g, 'G N R H'],
      [/\bHCG\b/g, 'H C G'], [/\bPCR\b/g, 'P C R'], [/\bBOD\b/g, 'B O D'],
      [/\bELISA\b/g, 'Elisa'], [/\bRuBisCO\b/g, 'Rubisco']
    ];
    for (const [rePat, rep] of BIO_PRON) s = s.replace(rePat, rep);

    // 3. Measurement units attached to numbers
    s = s.replace(/(\d)\s*gms?\b/gi, '$1 grams');
    s = s.replace(/(\d)\s*m[lL]\b/g, '$1 milliliters');
    s = s.replace(/(\d)\s*mg\b/gi, '$1 milligrams');
    s = s.replace(/(\d)\s*nm\b/gi, '$1 nanometers');
    s = s.replace(/(\d)\s*kg\b/gi, '$1 kilograms');
    s = s.replace(/(\d)\s*µm|\b(\d)\s*μm/g, '$1$2 micrometers');

    // Ribosome / Svedberg units: 70S -> seventy S, 80S -> eighty S
    s = s.replace(/\b(30|40|50|60|70|80)S\b/g, (_, n) => `${numToWords(n)} S`);
    // Ranges: 0.2-1.0 -> 0.2 to 1.0 (never "se" which triggers Hindi "shunya")
    s = s.replace(/(\d)\s*[–-]\s*(\d)/g, '$1 to $2');
    // Decimals: 0.2 -> zero point two, 4.1 -> four point one
    s = s.replace(/\b(\d+)\.(\d+)\b/g, (_, a, b) => {
      const aW = numToWords(a);
      const bW = b.split('').map((d) => DIGITS[Number(d)] || d).join(' ');
      return `${aW} point ${bW}`;
    });
    // Standalone 0 or small numbers in Hindi explain so TTS never says "shunya" or "sattar"
    if (isHindi) {
      s = s.replace(/\b0\b/g, 'zero');
      s = s.replace(/\b(\d{1,2})\b/g, (_, n) => numToWords(n));
    }
    s = s.replace(/°\s*C/g, ' degree Celsius');
    s = s.replace(/µm|μm/g, ' micrometer');
    s = s.replace(/5'\s*→\s*3'/g, 'five prime to three prime');
    s = s.replace(/3'\s*→\s*5'/g, 'three prime to five prime');
    s = s.replace(/\bATP\b/g, 'A T P');
    s = s.replace(/\bDNA\b/g, 'D N A');
    s = s.replace(/\bRNA\b/g, 'R N A');
    s = s.replace(/[—–]+/g, ', ').replace(/[|•]/g, ', ').replace(/\s+,/g, ',').replace(/,\s*,+/g, ',');
    s = s.replace(/\s+/g, ' ').trim();
    return sanitizeForTts(s);
  }

  // Helper: wrap raw 24kHz 16-bit mono PCM (from Gemini TTS) into a playable WAV Blob URL
  function pcmBase64ToWavBlob(b64, sampleRate = 24000) {
    const bin = atob(b64);
    const len = bin.length;
    const buf = new ArrayBuffer(44 + len);
    const view = new DataView(buf);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + len, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, len, true);
    const bytes = new Uint8Array(buf, 44);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([buf], { type: 'audio/wav' });
  }
  function pcmBase64ToWavUrl(b64, sampleRate = 24000) {
    return URL.createObjectURL(pcmBase64ToWavBlob(b64, sampleRate));
  }

  const STORAGE_KEY_VOICE = 'ncertzero_voice_cfg_v1';
  // Paste your free Cloudflare R2 or GitHub/jsDelivr audio base URL here once hosted (e.g. 'https://cdn.jsdelivr.net/gh/YOUR_USER/ncertzero-audio@main')
  const DEFAULT_AUDIO_CDN_BASE = '';

  // ============================================================
  // NCERTZero v11.0 — Studio TTS Engine v2 (Multi-Provider)
  // ============================================================
  // --- Voice gender classification (reader MUST be male) ---
  // Android Google TTS: en-in-x-ene / en-in-x-end are the male en-IN
  // variants, en-in-x-ena / en-in-x-enc female. The generic unnamed
  // "English (India)" / "Google हिन्दी" voice is FEMALE by default on
  // most phones, so unknown/generic voices are treated as female-risk
  // for the reader and ranked below ANY explicit male voice.
  const MALE_VOICE_RE = /en-in-x-ene|en-in-x-end|hi-in-x-hid|hi-in-x-hie|hi-in-x-cfn|en-us-x-iom|en-us-x-iol|en-gb-x-rjs|en-gb-x-gba|\bmale\b|\bravi\b|prabhat|hemant|madhur|\brishi\b|\bdavid\b|\bdaniel\b|\bjames\b|\bgeorge\b|\bguy\b|\bandrew\b|\bmark\b|christopher|\beric\b|\bbrian\b|\bryan\b|\bthomas\b|\balex\b/;
  const FEMALE_VOICE_RE = /en-in-x-ena|en-in-x-enc|en-in-x-ahp|hi-in-x-hia|hi-in-x-hic|en-us-x-sfg|en-us-x-tpc|\bfemale\b|neerja|heera|swara|lekha|veena|kalpana|\bzira\b|samantha|\baria\b|\bjenny\b|\bsonia\b|\bjoanna\b|\bsalli\b|\bivy\b|\bemma\b|\bamy\b|google हिन्दी/;
  function voiceGenderOf(v) {
    if (!v) return 'unknown';
    const name = ((v.name || '') + ' ' + (v.voiceURI || '')).toLowerCase();
    const isMale = MALE_VOICE_RE.test(name);
    const isFemale = FEMALE_VOICE_RE.test(name);
    if (isMale && !isFemale) return 'male';
    if (isFemale && !isMale) return 'female';
    return 'unknown'; // generic/unnamed Google voices land here = female-risk
  }
  // Force male neural voices for the NCERT reading role regardless of
  // what was saved in settings (old duo setup saved female voices).
  function sanitizeReaderNeuralVoices(cfg) {
    const out = { ...cfg };
    const openAiMale = ['onyx', 'echo', 'ash', 'ballad', 'verse'];
    if (!openAiMale.includes(String(out.openaiVoice || '').toLowerCase())) out.openaiVoice = 'onyx';
    const sarvamMale = ['shubh', 'aditya', 'rahul', 'rohan', 'amit', 'dev', 'varun', 'manan', 'sumit', 'kabir', 'aayan', 'ashutosh', 'advait', 'anand', 'tarun', 'sunny', 'mani', 'gokul', 'vijay', 'mohit', 'rehan', 'soham'];
    if (!sarvamMale.includes(String(out.sarvamSpeaker || '').toLowerCase())) out.sarvamSpeaker = 'shubh';
    out.geminiMale = 'Charon'; // Gemini reading voice is always Charon (male)
    return out;
  }

  function getAiVoiceConfig() {
    try {
      const vc = JSON.parse(localStorage.getItem(STORAGE_KEY_VOICE) || '{}');
      // Respect what the student saved in BioScope/Home settings (provider + keys).
      // Previously this hardcoded 'offline' and dropped every saved key, so API voice could never work.
      let provider = vc.provider || vc.voiceEngine || '';
      if (!['offline', 'gemini', 'sarvam', 'elevenlabs', 'openai'].includes(provider)) {
        provider = vc.geminiKey ? 'gemini' : (vc.sarvamKey ? 'sarvam' : 'offline');
      }
      if (!isApiEnabled()) provider = 'offline';
      const baseCfg = {
        ...vc,
        provider,
        voiceEngine: provider,
        apiEnabled: isApiEnabled(),
        geminiKey: vc.geminiKey || '',
        sarvamKey: vc.sarvamKey || '',
        elevenlabsKey: vc.elevenlabsKey || '',
        elevenlabsVoiceId: vc.elevenlabsVoiceId || '',
        openaiKey: vc.openaiKey || '',
        openaiVoice: vc.openaiVoice || 'onyx', // male reading voice by default
        geminiFemale: vc.geminiFemale || 'Aoede',
        sarvamFemale: vc.sarvamFemale || 'ishita',
        sarvamSpeaker: vc.sarvamSpeaker || 'shubh',
        audioCdnBase: vc.audioCdnBase || DEFAULT_AUDIO_CDN_BASE,
        offlineMaleVoice: vc.offlineMaleVoice || 'auto',
        offlineFemaleVoice: vc.offlineFemaleVoice || 'auto',
        allowOfflineFallback: vc.allowOfflineFallback !== false,
        maxCacheEntries: 150,
      };
      if (typeof window !== 'undefined' && window.__tmpVoiceOverride) {
        return sanitizeReaderNeuralVoices({ ...baseCfg, ...window.__tmpVoiceOverride });
      }
      return sanitizeReaderNeuralVoices(baseCfg);
    } catch (_) {
      return { provider: 'offline', voiceEngine: 'offline', apiEnabled: false, audioCdnBase: '', offlineMaleVoice: 'auto', offlineFemaleVoice: 'auto', allowOfflineFallback: true, maxCacheEntries: 150 };
    }
  }
  function saveAiVoiceConfig(next) {
    // Merge instead of overwrite so saving device voices never wipes saved API keys/provider.
    try {
      const prev = JSON.parse(localStorage.getItem(STORAGE_KEY_VOICE) || '{}');
      const merged = { ...prev, ...(next || {}) };
      if (merged.apiEnabled !== undefined) setApiEnabled(Boolean(merged.apiEnabled));
      localStorage.setItem(STORAGE_KEY_VOICE, JSON.stringify(merged));
    } catch (_) {}
  }

  // --- v2 IndexedDB Audio Cache (LRU 150 clips) ---
  const audioDbPromise = (typeof indexedDB !== 'undefined') ? new Promise((resolve) => {
    try {
      const req = indexedDB.open('nz_tts_audio_cache_v1', 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('clips')) req.result.createObjectStore('clips');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (_) { resolve(null); }
  }) : Promise.resolve(null);

  async function idbGetClip(key) {
    try {
      const db = await audioDbPromise;
      if (!db) return null;
      return await new Promise((resolve) => {
        const tx = db.transaction('clips', 'readonly');
        const req = tx.objectStore('clips').get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (_) { return null; }
  }
  async function idbPutClip(key, blob) {
    try {
      const db = await audioDbPromise;
      if (!db) return;
      const tx = db.transaction('clips', 'readwrite');
      tx.objectStore('clips').put(blob, key);
    } catch (_) {}
  }

  const neuralAudioCache = new Map();
  let lastVoiceBadge = '';
  const inFlightTts = new Map();
  const MAX_MEM_CACHE = 150;

  function makeCacheKey(engineTag, voiceId, langTag, textHash) {
    return `${engineTag}_${voiceId}_${langTag}:${textHash}`;
  }
  function cachePut(engineTag, voiceId, langTag, textHash, blob, url) {
    const key = makeCacheKey(engineTag, voiceId, langTag, textHash);
    if (neuralAudioCache.has(key)) neuralAudioCache.delete(key);
    neuralAudioCache.set(key, url);
    while (neuralAudioCache.size > MAX_MEM_CACHE) {
      const fk = neuralAudioCache.keys().next().value;
      const fu = neuralAudioCache.get(fk);
      if (fu && fu.startsWith('blob:')) URL.revokeObjectURL(fu);
      neuralAudioCache.delete(fk);
    }
    idbPutClip(key, blob);
  }
  function cacheGet(engineTag, voiceId, langTag, textHash) {
    const key = makeCacheKey(engineTag, voiceId, langTag, textHash);
    return neuralAudioCache.has(key) ? neuralAudioCache.get(key) : null;
  }
  async function cacheGetIdb(engineTag, voiceId, langTag, textHash) {
    const key = makeCacheKey(engineTag, voiceId, langTag, textHash);
    const blob = await idbGetClip(key);
    if (blob) {
      const u = URL.createObjectURL(blob);
      cachePut(engineTag, voiceId, langTag, textHash, blob, u);
      return u;
    }
    return null;
  }

  async function fetchCdnAudioUrl(clipMeta, isHindi) {
    if (!isApiEnabled()) return null;
    if (!clipMeta || !clipMeta.chId || !clipMeta.topicCode || clipMeta.lineIdx === undefined) return null;
    const cfg = getAiVoiceConfig();
    if (cfg.voiceEngine !== 'gemini' || !cfg.audioCdnBase) return null;
    const suffix = isHindi ? 'hi' : 'en';
    const relPath = `${clipMeta.chId}/${clipMeta.topicCode}/${clipMeta.lineIdx}_${suffix}.mp3`;
    const cacheKey = `cdn:${relPath}`;
    if (neuralAudioCache.has(cacheKey)) return neuralAudioCache.get(cacheKey);
    const cachedBlob = await idbGetClip(cacheKey);
    if (cachedBlob) {
      const u = URL.createObjectURL(cachedBlob);
      neuralAudioCache.set(cacheKey, u);
      return u;
    }
    if (!navigator.onLine) return null;
    try {
      const res = await fetch(`${cfg.audioCdnBase}/${relPath}`, { mode: 'cors' });
      if (res.ok) {
        const blob = await res.blob();
        if (blob && blob.size > 200) {
          idbPutClip(cacheKey, blob);
          const u = URL.createObjectURL(blob);
          neuralAudioCache.set(cacheKey, u);
          return u;
        }
      }
    } catch (_) {}
    return null;
  }

  function prefetchNextLineAudio(clipMeta) {
    if (!isApiEnabled()) return;
    if (!clipMeta || !clipMeta.chId || !clipMeta.topicCode) return;
    const nextMeta = { chId: clipMeta.chId, topicCode: clipMeta.topicCode, lineIdx: clipMeta.lineIdx + 1 };
    const { ch, topic } = getActiveContextSilent(clipMeta.chId, state.topicIdx);
    if (ch && topic && nextMeta.lineIdx < topic.lines.length) {
      const nextEng = topic.lines[nextMeta.lineIdx] || '';
      if (nextEng) fetchNeuralTtsUrl(nextEng, false, nextMeta).catch(() => {});
    }
  }

  // --- NEET Biology Phonetic Normalizer ---
  function normalizeBioSpeechText(text, isHindi) {
    if (!text) return text;
    let t = String(text);
    t = t.replace(/\bATP\b/g, 'A T P').replace(/\bNADPH\b/g, 'N A D P H')
         .replace(/\bNADP\b/g, 'N A D P').replace(/\bFADH2?\b/g, 'F A D H two')
         .replace(/\bADP\b/g, 'A D P').replace(/\bAMP\b/g, 'A M P')
         .replace(/\bDNA\b/g, 'D N A').replace(/\bRNA\b/g, 'R N A')
         .replace(/\bmRNA\b/g, 'm R N A').replace(/\btRNA\b/g, 't R N A')
         .replace(/\brRNA\b/g, 'r R N A').replace(/\bGTP\b/g, 'G T P')
         .replace(/\bCTP\b/g, 'C T P').replace(/\bUTP\b/g, 'U T P')
         .replace(/\bGDP\b/g, 'G D P').replace(/\bHIV\b/g, 'H I V')
         .replace(/\bAIDS\b/g, 'A I D S').replace(/\bNCERT\b/gi, 'N C E R T')
         .replace(/\bNEET\b/gi, 'Neet').replace(/\bPYQ\b/g, 'P Y Q')
         .replace(/\bNTA\b/g, 'N T A').replace(/\bSEM\b/g, 'S E M')
         .replace(/\bTEM\b/g, 'T E M').replace(/\bX-ray\b/gi, 'X ray')
         .replace(/\bUV\b/g, 'U V').replace(/\bpH\b/g, 'P H')
         .replace(/\b70S\b/g, '70 S').replace(/\b80S\b/g, '80 S')
         .replace(/\b50S\b/g, '50 S').replace(/\b30S\b/g, '30 S')
         .replace(/\b40S\b/g, '40 S').replace(/\b60S\b/g, '60 S')
         .replace(/CO₂/g, 'C O two').replace(/\bCO2\b/g, 'C O two')
         .replace(/O₂/g, 'O two').replace(/\bO2\b/g, 'O two')
         .replace(/H₂O/g, 'H two O').replace(/\bH2O\b/g, 'H two O')
         .replace(/N₂/g, 'N two').replace(/\bN2\b/g, 'N two')
         .replace(/H₂/g, 'H two').replace(/O₃/g, 'O three')
         .replace(/NH₃/g, 'N H three').replace(/CH₄/g, 'C H four')
         .replace(/C6H12O6/g, 'C six H twelve O six')
         .replace(/µm/g, 'micrometre').replace(/μm/g, 'micrometre')
         .replace(/\bnm\b/g, 'nanometre').replace(/\bmm\b/g, 'millimetre')
         .replace(/\bcm\b/g, 'centimetre').replace(/\b°C\b/g, 'degrees Celsius');
    if (isHindi) {
      t = t.replace(/\(Figure[\s\d.]+\)/gi, '…').replace(/\(Fig\.?\s*[\d.]+\)/gi, '…')
           .replace(/\(Table[\s\d.]+\)/gi, '…');
    }
    return t.replace(/\s+/g, ' ').trim();
  }

  async function fetchNeuralTtsUrl(text, isHindi, clipMeta) {
    if (!isApiEnabled()) return null;
    const normalized = normalizeBioSpeechText(text || '', isHindi);
    if (!normalized) return null;
    const dedupKey = `${isHindi ? 'hi' : 'en'}:${normalized}`;
    if (inFlightTts.has(dedupKey)) return inFlightTts.get(dedupKey);
    const job = (async () => {
      // Reader (English) must be male: pre-generated CDN clips and
      // ElevenLabs voice IDs have unknown gender here, so never use
      // them for reading — fall back to the device male voice instead.
      if (!isHindi && getAiVoiceConfig().provider === 'elevenlabs') {
        lastVoiceBadge = 'Device male voice';
        return null;
      }
      const cdnUrl = isHindi ? await fetchCdnAudioUrl(clipMeta, isHindi) : null;
      if (cdnUrl) { lastVoiceBadge = 'CDN · ⚡Cached'; return cdnUrl; }
      const cfg = getAiVoiceConfig();
      const engineTag = cfg.provider === 'sarvam' ? 'sv9' : cfg.provider === 'elevenlabs' ? 'el9' : cfg.provider === 'openai' ? 'oa9' : 'gm9';
      const voiceId = cfg.provider === 'sarvam'
        ? (isHindi ? (cfg.sarvamFemale || 'ishita') : (cfg.sarvamSpeaker || 'shubh'))
        : cfg.provider === 'elevenlabs'
          ? cfg.elevenlabsVoiceId
          : cfg.provider === 'openai'
            ? cfg.openaiVoice
            : (isHindi ? (cfg.geminiFemale || 'Aoede') : (cfg.geminiMale || 'Charon'));
      const langTag = isHindi ? 'hi' : 'en';
      const textHash = String(normalized).slice(0, 80);

      const memHit = cacheGet(engineTag, voiceId, langTag, textHash);
      if (memHit) { lastVoiceBadge = `${cfg.provider.toUpperCase()} · ⚡Cached`; return memHit; }
      const idbHit = await cacheGetIdb(engineTag, voiceId, langTag, textHash);
      if (idbHit) { lastVoiceBadge = `${cfg.provider.toUpperCase()} · ⚡Cached`; return idbHit; }

      if (cfg.provider === 'offline') { lastVoiceBadge = 'Offline Device'; return null; }
      if (!navigator.onLine) { lastVoiceBadge = 'Offline'; return null; }

      if (cfg.provider === 'gemini') {
        if (!cfg.geminiKey) { lastVoiceBadge = 'No Gemini Key'; return null; }
        return await tryGeminiTts(normalized, isHindi, voiceId, cfg);
      }
      if (cfg.provider === 'sarvam') {
        if (!cfg.sarvamKey) { lastVoiceBadge = 'No Sarvam Key'; return null; }
        return await trySarvamTts(normalized, isHindi, voiceId, cfg);
      }
      if (cfg.provider === 'elevenlabs') {
        if (!cfg.elevenlabsKey) { lastVoiceBadge = 'No ElevenLabs Key'; return null; }
        return await tryElevenLabsTts(normalized, voiceId, isHindi, cfg);
      }
      if (cfg.provider === 'openai') {
        if (!cfg.openaiKey) { lastVoiceBadge = 'No OpenAI Key'; return null; }
        return await tryOpenAiTts(normalized, voiceId, isHindi, cfg);
      }
      return null;
    })();
    inFlightTts.set(dedupKey, job);
    try { return await job; } finally { inFlightTts.delete(dedupKey); }
  }

  async function tryGeminiTts(text, isHindi, voiceName, cfg) {
    const stylePrompt = isHindi
      ? `Speak in a polished, modern, fluent English-medium urban Indian educator voice (like a top NEET Biology mentor). Keep pronunciation crisp and warm. Say naturally:\n${text}`
      : `Read this exact NCERT Biology textbook line clearly and calmly in a warm, polished modern English-medium Indian teacher voice. Say:\n${text}`;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 9500) : null;
    let res;
    try {
      res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=' + encodeURIComponent(cfg.geminiKey), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify({
          contents: [{ parts: [{ text: stylePrompt }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } }
          }
        })
      });
    } catch (_) {
      if (timer) clearTimeout(timer);
      lastVoiceBadge = 'Gemini Timeout';
      return null;
    }
    if (timer) clearTimeout(timer);
    if (!res.ok) { lastVoiceBadge = `Gemini TTS ${res.status}`; return null; }
    try {
      const data = await res.json();
      const inline = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inline || !inline.data) { lastVoiceBadge = 'Gemini No Audio'; return null; }
      lastVoiceBadge = `Gemini · ${voiceName}`;
      let blob;
      if (inline.mimeType && inline.mimeType.includes('wav')) {
        const bin = atob(inline.data);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        blob = new Blob([arr], { type: 'audio/wav' });
      } else {
        blob = pcmBase64ToWavBlob(inline.data, 24000);
      }
      const url = URL.createObjectURL(blob);
      cachePut('gm9', voiceName, isHindi ? 'hi' : 'en', String(text).slice(0, 80), blob, url);
      return url;
    } catch (_) { lastVoiceBadge = 'Gemini Parse Err'; return null; }
  }

  async function trySarvamTts(text, isHindi, speaker, cfg) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 9500) : null;
    let res;
    try {
      res = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-subscription-key': cfg.sarvamKey },
        signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify({
          text: String(text || '').slice(0, 1400),
          target_language_code: (isHindi && /[\u0900-\u097F]/.test(text)) ? 'hi-IN' : 'en-IN',
          model: 'bulbul:v3',
          speaker: speaker,
          pace: 1.0,
          speech_sample_rate: 22050,
          output_audio_codec: 'wav'
        })
      });
    } catch (_) {
      if (timer) clearTimeout(timer);
      lastVoiceBadge = 'Sarvam Timeout';
      return null;
    }
    if (timer) clearTimeout(timer);
    if (!res.ok) {
      let detail = '';
      try { const ej = await res.json(); detail = (ej && (ej.error?.message || ej.detail || ej.message)) ? ' · ' + String(ej.error?.message || ej.detail || ej.message).slice(0, 48) : ''; } catch (_) {}
      lastVoiceBadge = res.status === 429 ? 'Sarvam 429 Quota' : `Sarvam ${res.status}${detail}`;
      return null;
    }
    try {
      const data = await res.json();
      const b64 = data && Array.isArray(data.audios) && data.audios[0];
      if (!b64) { lastVoiceBadge = 'Sarvam No Audio'; return null; }
      lastVoiceBadge = `Sarvam · ${speaker}`;
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const blob = new Blob([arr], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      cachePut('sv9', speaker, isHindi ? 'hi' : 'en', String(text).slice(0, 80), blob, url);
      return url;
    } catch (_) { lastVoiceBadge = 'Sarvam Parse Err'; return null; }
  }

  async function tryElevenLabsTts(text, voiceId, isHindi, cfg) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 9500) : null;
    let res;
    try {
      res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'xi-api-key': cfg.elevenlabsKey },
        signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify({
          text: String(text || '').slice(0, 5000),
          model_id: 'eleven_flash_v2_5',
          voice_settings: { stability: 0.55, similarity_boost: 0.85, style: 0.3, use_speaker_boost: true }
        })
      });
    } catch (_) {
      if (timer) clearTimeout(timer);
      lastVoiceBadge = 'ElevenLabs Timeout';
      return null;
    }
    if (timer) clearTimeout(timer);
    if (!res.ok) { lastVoiceBadge = res.status === 401 ? 'ElevenLabs 401' : `ElevenLabs ${res.status}`; return null; }
    try {
      const blob = await res.blob();
      if (!blob || blob.size < 200) { lastVoiceBadge = 'ElevenLabs Empty'; return null; }
      lastVoiceBadge = `ElevenLabs · ${voiceId.slice(0, 6)}`;
      const url = URL.createObjectURL(blob);
      cachePut('el9', voiceId, isHindi ? 'hi' : 'en', String(text).slice(0, 80), blob, url);
      return url;
    } catch (_) { lastVoiceBadge = 'ElevenLabs Err'; return null; }
  }

  async function tryOpenAiTts(text, voice, isHindi, cfg) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 9500) : null;
    let res;
    try {
      res = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfg.openaiKey}` },
        signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify({
          model: 'gpt-4o-mini-tts',
          input: String(text || '').slice(0, 4000),
          voice: voice,
          instructions: 'Warm, articulate Indian NEET Biology mentor voice. Natural pacing. Emphasize key scientific terms gently.',
          response_format: 'mp3'
        })
      });
    } catch (_) {
      if (timer) clearTimeout(timer);
      lastVoiceBadge = 'OpenAI Timeout';
      return null;
    }
    if (timer) clearTimeout(timer);
    if (!res.ok) { lastVoiceBadge = res.status === 429 ? 'OpenAI 429' : `OpenAI ${res.status}`; return null; }
    try {
      const blob = await res.blob();
      if (!blob || blob.size < 200) { lastVoiceBadge = 'OpenAI Empty'; return null; }
      lastVoiceBadge = `OpenAI · ${voice}`;
      const url = URL.createObjectURL(blob);
      cachePut('oa9', voice, isHindi ? 'hi' : 'en', String(text).slice(0, 80), blob, url);
      return url;
    } catch (_) { lastVoiceBadge = 'OpenAI Err'; return null; }
  }

  // ============================================================
  // v11.0 — Speech Playback Engine
  // ============================================================
  const speech = {
    playing: false,
    speed: 1.0,
    voices: [],
    audioEl: null,
    paused: false,
    _activeUtterance: null,
    _keepAliveTimer: null,
    _restartCurrentChunk: null,
    _settleCurrent: null,
    _pausedMidChunk: false,
    _hiHintShown: false,
    _maleHintShown: false,
    // What the reader will actually speak with — shown in Reading
    // settings so Om can screenshot the picked voice name.
    readerVoiceInfo() {
      const cfg = getAiVoiceConfig();
      if (isApiEnabled() && cfg.provider && cfg.provider !== 'offline' && cfg.provider !== 'elevenlabs') {
        const neuralName = cfg.provider === 'sarvam' ? (cfg.sarvamSpeaker || 'shubh')
          : cfg.provider === 'openai' ? (cfg.openaiVoice || 'onyx')
          : (cfg.geminiMale || 'Charon');
        return { name: `${cfg.provider} · ${neuralName}`, gender: 'male', pitch: 0.96, neural: true };
      }
      const v = this.pickVoice('en-IN', 'male');
      if (!v) return { name: 'Phone default voice', gender: 'unknown', pitch: 0.85, neural: false };
      const gender = voiceGenderOf(v);
      return {
        name: v.name || v.voiceURI || 'Phone voice',
        lang: v.lang || '',
        gender,
        pitch: gender === 'male' ? 0.96 : 0.85,
        neural: false,
      };
    },
    runToken: 0,
    init() {
      if (!('speechSynthesis' in window)) return;
      const load = () => { this.voices = window.speechSynthesis.getVoices() || []; };
      load();
      // addEventListener, not onvoiceschanged assignment, so other screens' handlers are not clobbered
      try { window.speechSynthesis.addEventListener('voiceschanged', load); }
      catch (_) { window.speechSynthesis.onvoiceschanged = load; }
    },
    getAvailableVoices() {
      if (!this.voices || !this.voices.length) {
        try { this.voices = window.speechSynthesis.getVoices() || []; } catch (_) {}
      }
      return this.voices || [];
    },
    pickVoice(langPrefix, role, avoidVoiceName) {
      const list = this.getAvailableVoices();
      if (!list.length) return null;
      const cfg = getAiVoiceConfig();
      const exact = (langPrefix || 'en-IN').toLowerCase();
      const base = exact.slice(0, 2);
      const wantedName = role === 'female' ? cfg.offlineFemaleVoice : (role === 'male' ? cfg.offlineMaleVoice : 'auto');
      const maleNameRe = MALE_VOICE_RE;
      const femaleNameRe = FEMALE_VOICE_RE;
      if (wantedName && wantedName !== 'auto') {
        const direct = list.find((v) => v && (v.voiceURI === wantedName || v.name === wantedName));
        // Reading voice must be MALE: a stale saved female-named pick (from
        // the old duo setup) is ignored for the male role so the NCERT line
        // never comes out in a female voice by accident.
        if (direct && role === 'male' && voiceGenderOf(direct) !== 'male') {
          // Saved female OR generic/unnamed (female-risk) pick is ignored
          // for the reader — fall through to auto male pick below.
        } else
        // A saved English voice must not read the Hindi explanation (and vice
        // versa) — that mismatch is a classic silent/garbled explainer cause.
        // Only honour the saved pick when its language matches, or when no
        // voice for the needed language exists at all.
        {
          const hasLangVoice = list.some((v) => v && v.lang && v.lang.toLowerCase().startsWith(base));
          if (direct && (!hasLangVoice || (direct.lang || '').toLowerCase().startsWith(base))) return direct;
        }
      }
      const maleRe = maleNameRe;
      const femaleRe = femaleNameRe;
      // For the male reader, search ALL English voices (not only en-IN) so
      // the tier order below can work: en-IN male > en-IN any > en male >
      // en any. For Hindi explanation, Hindi voices first as before.
      const pool = list.filter((v) => v && v.lang && v.lang.toLowerCase().startsWith(base));
      const candidates = (role === 'male' && base === 'en')
        ? list.filter((v) => v && v.lang && v.lang.toLowerCase().startsWith('en'))
        : (pool.length ? pool : list.filter((v) => v && v.lang && (v.lang.toLowerCase().startsWith('en') || v.lang.toLowerCase().startsWith('hi'))));
      const scored = candidates
        .map((v) => {
          const lang = (v.lang || '').toLowerCase();
          const name = ((v.name || '') + ' ' + (v.voiceURI || '')).toLowerCase();
          let score = 0;
          const isExactLang = lang === exact || lang.replace('_', '-') === exact;
          if (role !== 'male') {
            if (isExactLang) score += 55;
            if (/google|natural|neural|wavenet|chirp|swara|madhur|neerja|prabhat|heera|kalpana|network/.test(name)) score += 35;
            if (/india|hindi|हिन्दी|en-in|hi-in/.test(name)) score += 18;
          }
          if (role === 'male') {
            // Hard tiers, quality bonus capped at +20 so it can never
            // cross a tier. Generic unnamed Google en-IN ("English
            // (India)") is female by default on most Android phones, so
            // unknown ranks BELOW any explicit male, even en-US/en-GB:
            // en-IN male > en male > en-IN unknown > en unknown > female.
            const gender = voiceGenderOf(v);
            if (isExactLang && gender === 'male') score += 1000;
            else if (!isExactLang && gender === 'male') score += 800;
            else if (isExactLang && gender === 'unknown') score += 400;
            else if (!isExactLang && gender === 'unknown') score += 250;
            else if (gender === 'female') score += 50;
            if (/google|natural|neural|network/.test(name)) score += 12;
            if (isExactLang) score += 8;
          } else if (role === 'female') {
            if (femaleRe.test(name)) score += 45;
            if (maleRe.test(name)) score -= 28;
          }
          if (avoidVoiceName && (v.name === avoidVoiceName || v.voiceURI === avoidVoiceName)) score -= 40;
          if (/espeak|compact|eloquence/.test(name)) score -= 35;
          if (v.localService) score += 6;
          return { v, score };
        })
        .sort((a, b) => b.score - a.score);
      return scored.length ? scored[0].v : null;
    },
    // Voices load asynchronously on Android; picking before they arrive
    // gives a null/wrong voice and silent first lines. Wait (bounded).
    waitForVoices(timeoutMs) {
      if (!('speechSynthesis' in window)) return Promise.resolve([]);
      if (this.getAvailableVoices().length) return Promise.resolve(this.voices);
      return new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          try { window.speechSynthesis.removeEventListener('voiceschanged', onChange); } catch (_) {}
          resolve(this.getAvailableVoices());
        };
        const onChange = () => { if (this.getAvailableVoices().length) finish(); };
        try { window.speechSynthesis.addEventListener('voiceschanged', onChange); } catch (_) {}
        try { window.speechSynthesis.getVoices(); } catch (_) {}
        setTimeout(finish, timeoutMs || 1500);
      });
    },
    pause() {
      if (!this.playing || this.paused) return;
      this.paused = true;
      try {
        this._pausedMidChunk = Boolean(window.speechSynthesis.speaking || window.speechSynthesis.pending || this.audioEl);
      } catch (_) { this._pausedMidChunk = Boolean(this.audioEl); }
      try { window.speechSynthesis.pause(); } catch (_) {}
      if (this.audioEl) { try { this.audioEl.pause(); } catch (_) {} }
    },
    resume() {
      if (!this.playing || !this.paused) return;
      this.paused = false;
      try { window.speechSynthesis.resume(); } catch (_) {}
      if (this.audioEl) { const p = this.audioEl.play(); if (p && p.catch) p.catch(() => {}); }
      // Android bug: pause() often never resumes — engine reports not
      // speaking and onend never fires, so the line looks dead. If nothing
      // is actually speaking shortly after resume, restart the chunk fresh.
      if (this._pausedMidChunk && !this.audioEl) {
        setTimeout(() => {
          if (!this.playing || this.paused || this.audioEl) return;
          let speaking = false;
          try { speaking = window.speechSynthesis.speaking || window.speechSynthesis.pending; } catch (_) {}
          if (!speaking && this._restartCurrentChunk) this._restartCurrentChunk();
        }, 700);
      }
      this._pausedMidChunk = false;
    },
    stop() {
      this.playing = false;
      this.paused = false;
      this._pausedMidChunk = false;
      this.runToken += 1;
      // Settle any in-flight speak promise immediately instead of leaving
      // the caller (and auto-advance) hanging on a cancelled utterance.
      if (this._settleCurrent) { const settle = this._settleCurrent; this._settleCurrent = null; try { settle(false); } catch (_) {} }
      this._restartCurrentChunk = null;
      if (this._keepAliveTimer) {
        clearInterval(this._keepAliveTimer);
        this._keepAliveTimer = null;
      }
      this._activeUtterance = null;
      try { window.speechSynthesis.cancel(); } catch (_) {}
      if (this.audioEl) {
        try { this.audioEl.pause(); this.audioEl.src = ''; } catch (_) {}
        this.audioEl = null;
      }
    },
    playAudioUrl(url, rate, token) {
      return new Promise((resolve) => {
        if (!this.playing || token !== this.runToken) return resolve(false);
        let settled = false, started = false;
        const a = new Audio();
        const done = (ok) => {
          if (settled) return;
          settled = true;
          clearInterval(wd);
          if (this.audioEl === a) this.audioEl = null;
          resolve(ok);
        };
        a.preload = 'auto';
        a.src = url;
        a.playbackRate = Math.max(0.75, Math.min(1.75, rate || 1.0));
        this.audioEl = a;
        a.onended = () => { setTimeout(() => done(true), 75); };
        a.onerror = () => done(false);
        const startPlay = () => {
          if (started || settled || !this.playing || token !== this.runToken) return;
          started = true;
          const pr = a.play();
          if (pr && typeof pr.catch === 'function') {
            pr.catch(() => { lastVoiceBadge = 'Autoplay Blocked'; done(false); });
          }
        };
        if (a.readyState >= 2) { startPlay(); }
        else {
          a.addEventListener('canplay', startPlay, { once: true });
          setTimeout(() => { if (!started && !settled && this.playing && token === this.runToken) startPlay(); }, 650);
        }
        // Stall watchdog: neural clip that loads but never plays / freezes
        // mid-way must fall back to device voice, not hang the reader.
        let lastTime = -1, stalledMs = 0, waitedMs = 0;
        const wd = setInterval(() => {
          if (settled) { clearInterval(wd); return; }
          if (!this.playing || token !== this.runToken) { done(false); return; }
          if (this.paused) return;
          waitedMs += 500;
          const dur = (a.duration && isFinite(a.duration)) ? a.duration : 0;
          const limitMs = dur ? (dur / a.playbackRate) * 1000 + 9000 : 45000;
          if (started && a.currentTime === lastTime) stalledMs += 500; else stalledMs = 0;
          lastTime = a.currentTime;
          if (stalledMs > 8000 || waitedMs > limitMs) {
            try { a.pause(); } catch (_) {}
            done(false);
          }
        }, 500);
      });
    },
    speakUtterance(text, langPref, rate, token, role) {
      return new Promise((resolve) => {
        if (!this.playing || token !== this.runToken || !('speechSynthesis' in window)) return resolve(false);
        const chunks = chunkSpeechText(text, 120);
        if (!chunks.length) return resolve(false);
        const raw = chunks.join(' ');
        const hasDevanagari = /[\u0900-\u097F]/.test(raw);
        const effectiveLang = hasDevanagari ? 'hi-IN' : (langPref || 'en-IN');
        const baseRate = Math.max(0.8, Math.min(1.5, (rate || 1.0) * (role === 'female' ? 1.02 : 0.98)));

        let idx = 0;
        let attempt = 0;          // 0 = first try, 1 = the one retry
        let seq = 0;              // invalidates stale utterance callbacks
        let settled = false;
        let anySpoken = false;
        let voice = null;
        let basePitch = role === 'female' ? 1.03 : 0.96; // natural male pitch for NCERT reading

        const clearKeepAlive = () => {
          if (this._keepAliveTimer) { clearInterval(this._keepAliveTimer); this._keepAliveTimer = null; }
        };
        const finish = (ok) => {
          if (settled) return;
          settled = true;
          clearKeepAlive();
          if (this._settleCurrent === finish) this._settleCurrent = null;
          this._restartCurrentChunk = null;
          this._activeUtterance = null;
          resolve(ok);
        };
        this._settleCurrent = finish;

        const advance = () => {
          idx += 1;
          attempt = 0;
          if (idx >= chunks.length) return finish(anySpoken);
          setTimeout(() => speakChunk(), 90);
        };

        const speakChunk = () => {
          if (settled) return;
          if (!this.playing || token !== this.runToken) return finish(false);
          if (idx >= chunks.length) return finish(anySpoken);
          const seg = chunks[idx];
          const mySeq = ++seq;
          const u = new SpeechSynthesisUtterance(seg);
          // Hold strong reference so Android Chrome never GCs it mid-line.
          this._activeUtterance = u;
          if (voice) u.voice = voice;
          // Lang MUST match the picked voice: on Android, voice=en-US male
          // + lang=en-IN makes the engine ignore the voice and use the
          // en-IN default (female) — a key cause of "male fix not working".
          u.lang = (voice && voice.lang) ? voice.lang : effectiveLang;
          u.rate = baseRate;
          u.pitch = basePitch;

          let chunkDone = false;
          let started = false;
          let elapsedMs = 0;
          let sinceResumeMs = 0;
          const estMs = Math.min(30000, Math.max(8000, (seg.length / (10 * baseRate)) * 1000 + 5000));

          const failChunk = () => {
            if (chunkDone || settled || mySeq !== seq) return;
            chunkDone = true;
            clearInterval(wd);
            if (!this.playing || token !== this.runToken) return finish(false);
            if (attempt < 1) {
              // One retry with a FRESH utterance after cancel+settle. The old
              // code either killed the whole line on 'canceled/interrupted'
              // or silently skipped the chunk — both read as "voice stopped
              // in the middle / explainer did not read".
              attempt += 1;
              seq += 1;
              try { window.speechSynthesis.cancel(); } catch (_) {}
              setTimeout(() => speakChunk(), 280);
            } else {
              advance(); // skip only this chunk, keep the rest of the line
            }
          };

          u.onstart = () => { if (mySeq === seq) started = true; };
          u.onboundary = () => { if (mySeq === seq) { started = true; elapsedMs = Math.min(elapsedMs, estMs - 4000); } };
          u.onend = () => {
            if (chunkDone || settled || mySeq !== seq) return;
            chunkDone = true;
            clearInterval(wd);
            anySpoken = true;
            if (!this.playing || token !== this.runToken) return finish(false);
            advance();
          };
          u.onerror = (ev) => {
            if (chunkDone || settled || mySeq !== seq) return;
            if (!this.playing || token !== this.runToken) return finish(false);
            // 'canceled'/'interrupted' here usually means the engine dropped
            // the utterance (or our own cancel raced it), not that the user
            // stopped — retry/skip the chunk instead of aborting everything.
            failChunk();
          };

          // Restart hook for the Android pause-never-resumes bug (see resume()).
          this._restartCurrentChunk = () => {
            if (settled || chunkDone || mySeq !== seq) return;
            chunkDone = true;
            clearInterval(wd);
            seq += 1;
            attempt = 0;
            try { window.speechSynthesis.cancel(); } catch (_) {}
            setTimeout(() => speakChunk(), 220);
          };

          try {
            window.speechSynthesis.speak(u);
          } catch (_) {
            failChunk();
            return;
          }

          // Watchdog + keepalive. NOTE: never pause()+resume() as keepalive —
          // on Android that pause is exactly what wedges the engine. resume()
          // alone is a no-op when healthy and unwedges the ~15s Chrome stall.
          const wd = setInterval(() => {
            if (chunkDone || settled || mySeq !== seq) { clearInterval(wd); return; }
            if (!this.playing || token !== this.runToken) { clearInterval(wd); finish(false); return; }
            if (this.paused) return; // user pause freezes all timers
            elapsedMs += 500;
            sinceResumeMs += 500;
            let speaking = false, enginePaused = false;
            try {
              speaking = window.speechSynthesis.speaking || window.speechSynthesis.pending;
              enginePaused = window.speechSynthesis.paused;
            } catch (_) {}
            if (speaking) started = true;
            if (enginePaused || sinceResumeMs >= 4000) {
              sinceResumeMs = 0;
              try { window.speechSynthesis.resume(); } catch (_) {}
            }
            if (!started && elapsedMs > 3000 && !speaking) { failChunk(); return; }
            if (elapsedMs > estMs) { failChunk(); }
          }, 500);
        };

        // Wait for the async voice list BEFORE picking a voice (old code
        // picked first, then waited — so the pick was null/wrong), then a
        // short settle after any prior cancel() so Android does not drop
        // the first utterance.
        this.waitForVoices(1500).then(() => {
          if (settled || !this.playing || token !== this.runToken) return finish(false);
          const malePicked = this.pickVoice('en-IN', 'male');
          voice = role === 'female'
            ? (this.pickVoice(effectiveLang, 'female', malePicked ? malePicked.name : null) || this.pickVoice('en-IN', 'female', malePicked ? malePicked.name : null))
            : (this.pickVoice(effectiveLang, 'male') || this.pickVoice((effectiveLang || 'en').slice(0, 2), 'male'));
          if (role === 'female' && voice && malePicked && voice.name === malePicked.name) basePitch = 1.12;
          if (role === 'male' && voiceGenderOf(voice) !== 'male') {
            // No explicit male voice on this phone: pitch the (female-risk)
            // voice down as a last resort and tell the student once.
            basePitch = 0.85;
            if (!this._maleHintShown) {
              this._maleHintShown = true;
              lastVoiceBadge = 'Male voice nahi mili — phone Settings > Text-to-speech me male voice download karo';
              const tag = document.getElementById('lbl-phase-tag');
              if (tag) tag.textContent = `NCERT · ${lastVoiceBadge}`;
            }
          }
          if (effectiveLang === 'hi-IN') {
            const hasHindiVoice = this.getAvailableVoices().some((v) => v && v.lang && v.lang.toLowerCase().startsWith('hi'));
            if (!hasHindiVoice && !this._hiHintShown) {
              this._hiHintShown = true;
              lastVoiceBadge = 'Hindi voice nahi mili — phone Settings > Text-to-speech me Hindi voice download karo';
              const tag = document.getElementById('lbl-phase-tag');
              if (tag) tag.textContent = `ZERO EXPLAIN · ${lastVoiceBadge}`;
            }
            // No Hindi voice: still speak with lang=hi-IN + best available
            // voice rather than staying silent.
            if (!voice) voice = this.getAvailableVoices()[0] || null;
          }
          setTimeout(() => speakChunk(), 140);
        });
      });
    },
    async speakSmart(text, isHindi, rate, token, role, clipMeta) {
      // API ON: try neural voice briefly, always fall back to reliable device voice.
      // API OFF: device voice only, zero network.
      if (isApiEnabled()) {
        try {
          const url = await Promise.race([
            fetchNeuralTtsUrl(text, isHindi, clipMeta),
            new Promise((r) => setTimeout(() => r(null), 3500)),
          ]);
          if (url && this.playing && token === this.runToken) {
            const ok = await this.playAudioUrl(url, rate, token);
            if (ok) return true;
            if (!this.playing || token !== this.runToken) return false;
          }
        } catch (_) {}
      }
      if (!this.playing || token !== this.runToken) return false;
      return this.speakUtterance(text, isHindi ? 'hi-IN' : 'en-IN', rate, token, role);
    },
    async speakLineAndExplain(engText, getHinText, onPhase, onDone, clipMeta) {
      this.stop();
      this.playing = true;
      const token = this.runToken;
      const spokenEng = cleanForSpeech(engText, false);
      if (onPhase) onPhase('reading');
      // Explanation fetch runs in parallel, but is time-capped below: a slow
      // API loop must never look like "explainer does not read at all".
      const hinTextPromise = Promise.resolve(typeof getHinText === 'function' ? getHinText() : getHinText)
        .then((t) => hinglishToDevanagariForSpeech(cleanForSpeech(t || '', true)))
        .catch(() => '');
      lastVoiceBadge = 'Built-in Auto';
      if (spokenEng) {
        // Even if the NCERT line fails after chunk retries, still explain —
        // old code stopped here, so one dropped utterance killed the line.
        await this.speakSmart(spokenEng, false, this.speed, token, 'male', clipMeta);
        if (!this.playing || token !== this.runToken) return;
      }
      if (!isExplainVoiceAuto()) {
        // Written-first model (default): explanation is already on screen
        // as text. Do NOT speak it and do NOT wait for a slow API
        // explanation — just a short glance pause, then auto-advance.
        // The written card updates itself if/when the AI text arrives.
        if (onPhase) onPhase('written');
        let waited = 0;
        while (waited < 1200) {
          if (!this.playing || token !== this.runToken) return;
          if (!this.paused) waited += 100; // user pause freezes the gap too
          await new Promise((r) => setTimeout(r, 100));
        }
        if (!this.playing || token !== this.runToken) return;
        if (onDone && this.playing && token === this.runToken) onDone();
        return;
      }
      // Explanation voice auto ON (opt-in): old behaviour — speak the
      // Hinglish explanation after the line, advance when it finishes.
      let latestHin = '';
      try {
        latestHin = await Promise.race([
          hinTextPromise,
          new Promise((r) => setTimeout(() => r(''), 5000)),
        ]);
      } catch (_) { latestHin = ''; }
      if (!this.playing || token !== this.runToken) return;
      if (!latestHin || !sanitizeForTts(latestHin)) {
        latestHin = EXPLAIN_FALLBACK_TEXT;
      }
      if (onPhase) onPhase('explaining');
      await this.speakSmart(latestHin, true, Math.min(1.4, this.speed * 1.03), token, 'female', clipMeta);
      if (!this.playing || token !== this.runToken) return;
      // Auto-advance after explanation finishes OR fails after retries —
      // never leave the reader stuck because one utterance dropped.
      if (onDone && this.playing && token === this.runToken) onDone();
    },
    // Tap-to-hear: speak ONLY the written explanation (Hindi voice), no
    // auto-advance. Used by the speaker button on the explanation card.
    async speakExplanationOnly(hinText, onDone) {
      this.stop();
      this.playing = true;
      const token = this.runToken;
      const spoken = hinglishToDevanagariForSpeech(cleanForSpeech(hinText || '', true));
      const text = (spoken && sanitizeForTts(spoken)) ? spoken : EXPLAIN_FALLBACK_TEXT;
      await this.speakSmart(text, true, Math.min(1.4, this.speed * 1.03), token, 'female', null);
      if (token !== this.runToken) return;
      this.playing = false;
      this.paused = false;
      if (onDone) onDone();
    }
  };
  speech.init();

  // =========================================================================
  // MAIN READER STATE & UI
  // =========================================================================
  const state = {
    open: false,
    chapterId: 'c11-08',
    topicIdx: 14, // default to 8.5.4 Mitochondria!
    activeLine: 0,
    maxRevealedLine: 0,
    tab: 'read', // 'read' | 'recall' | 'test'
    mode: 'zero', // 'zero' | 'self'
    showBoard: true,
    phase: 'idle', // 'idle' | 'reading' | 'explaining'
    xp: Number(localStorage.getItem(STORAGE_KEY_XP) || 0),
    trapIdx: 0,
    trapAnswer: null, // null | 'correct' | 'wrong'
    testAnswers: {},
    clozeRevealed: {},
    liveExplainText: '',
    showContents: false,
    showSettings: false,
    dockCollapsed: (() => { try { return localStorage.getItem('nz_lbl_dock_collapsed') === '1'; } catch (_) { return false; } })(),
  };

  function goToTopic(nextIdx, autoPlay) {
    const { topics } = getActiveContext();
    if (nextIdx < 0 || nextIdx >= topics.length) return;
    speech.stop();
    state.topicIdx = nextIdx; state.activeLine = 0; state.maxRevealedLine = 0;
    state.trapIdx = 0; state.trapAnswer = null; state.testAnswers = {}; state.clozeRevealed = {}; state.liveExplainText = '';
    state.showContents = false;
    if (autoPlay && state.mode === 'zero' && state.tab === 'read') playCurrentLine(true);
    else renderModal();
  }

  // ============================================================
  // v11.0 — Weak Lines Engine + Font Controls + Context
  // ============================================================
  const WEAK_LINES_KEY = 'nz_weak_lines_v1';
  const weakState = {
    entries: [],
    init() {
      try { this.entries = JSON.parse(localStorage.getItem(WEAK_LINES_KEY) || '[]'); } catch (_) { this.entries = []; }
    },
    add(data) {
      this.init();
      const idx = this.entries.findIndex((e) => e.id === data.id);
      if (idx >= 0) {
        this.entries[idx].misses = (this.entries[idx].misses || 1) + 1;
        this.entries[idx].mastered = false;
        this.entries[idx].lastMissedAt = Date.now();
      } else {
        this.entries.push({ ...data, misses: 1, lastMissedAt: Date.now(), mastered: false });
      }
      try { localStorage.setItem(WEAK_LINES_KEY, JSON.stringify(this.entries)); } catch (_) {}
    },
    markMastered(id) {
      this.init();
      const e = this.entries.find((x) => x.id === id);
      if (e) {
        e.mastered = true;
        e.masteredAt = Date.now();
        try { localStorage.setItem(WEAK_LINES_KEY, JSON.stringify(this.entries)); } catch (_) {}
      }
    },
    getAllActive() {
      this.init();
      return this.entries.filter((e) => !e.mastered);
    },
    getCount() {
      this.init();
      return this.entries.filter((e) => !e.mastered).length;
    }
  };
  weakState.init();

  const readerFontState = { size: 100 };
  function getReaderFontSize() {
    try { return Number(localStorage.getItem('nz_lbl_font_size_v1')) || 100; } catch (_) { return 100; }
  }
  function setReaderFontSize(pct) {
    readerFontState.size = Math.max(75, Math.min(150, pct));
    try { localStorage.setItem('nz_lbl_font_size_v1', String(readerFontState.size)); } catch (_) {}
  }
  function applyReaderFontSize() {
    const el = document.getElementById('nz-lbl-modal');
    if (!el) return;
    el.style.setProperty('--lbl-reader-font-scale', String((readerFontState.size || 100) / 100));
  }

  function getActiveContextSilent(chapterId, topicIdx) {
    const chapters = getSyllabusChapters();
    const ch = chapters.find((c) => c.id === (chapterId || state.chapterId)) || chapters[0];
    if (!ch) return { chapters: [], ch: null, topics: [], topic: null };
    const topics = ch.pack ? ch.pack.topics : [getFallbackTopicForUnpackedChapter(ch)];
    const tIdx = (topicIdx !== null && topicIdx !== undefined) ? topicIdx : state.topicIdx;
    const topic = (tIdx >= 0 && tIdx < topics.length) ? topics[tIdx] : topics[0];
    return { chapters, ch, topics, topic };
  }

  function getActiveContext() {
    const chapters = getSyllabusChapters();
    const ch = chapters.find((c) => c.id === state.chapterId) || chapters[0];
    if (!ch) return { chapters: [], ch: null, topics: [], topic: null };
    const topics = ch.pack ? ch.pack.topics : [getFallbackTopicForUnpackedChapter(ch)];
    if (state.topicIdx >= topics.length || state.topicIdx < 0) state.topicIdx = 0;
    const topic = topics[state.topicIdx];
    if (state.activeLine >= topic.lines.length) state.activeLine = 0;
    return { chapters, ch, topics, topic };
  }

  function playCurrentLine(autoAdvance) {
    const { ch, topic } = getActiveContext();
    if (!topic || !topic.lines.length) return;
    const idx = state.activeLine;
    const eng = topic.lines[idx];
    state.maxRevealedLine = Math.max(state.maxRevealedLine, idx);

    const hasCurated = Boolean(CURATED_HINGLISH[topic.code] && CURATED_HINGLISH[topic.code][idx]);
    const hasGemini = isApiEnabled() && Boolean(getGeminiKey());
    const metaForLine = (CURATED_META[topic.code] && CURATED_META[topic.code][idx]) || (topic.meta && topic.meta[idx]);
    const offlineExplain = buildOfflineHinglish(eng, metaForLine, topic.code, idx);
    const cacheKey = `${ch.id}_${topic.code}_${idx}`;
    const existingCache = getSavedJson(STORAGE_KEY_AI_CACHE, {})[cacheKey];

    state.liveExplainKey = `${ch.id}:${topic.code}:${idx}`;
    if (hasCurated) {
      state.liveExplainText = CURATED_HINGLISH[topic.code][idx];
    } else if (existingCache) {
      state.liveExplainText = stripMarkdownSymbols(existingCache);
    } else if (hasGemini) {
      // Written card must never sit empty/"Generating..." — show the
      // offline explanation instantly; AI text replaces it when it lands.
      state.liveExplainText = offlineExplain;
    } else {
      // API off / no key: calm offline explanation, never nag for a key
      state.liveExplainText = offlineExplain;
    }
    renderModal();

    const aiExplainPromise = (!hasCurated && hasGemini)
      ? fetchGeminiHinglish(eng, topic.title, cacheKey).then((aiTxt) => {
          if (aiTxt && state.activeLine === idx) {
            state.liveExplainText = aiTxt;
            const b = document.getElementById('lbl-explain-txt');
            if (b) b.textContent = aiTxt;
          }
          return aiTxt || '';
        })
      : Promise.resolve(hasCurated ? CURATED_HINGLISH[topic.code][idx]
          : (existingCache ? stripMarkdownSymbols(existingCache) : offlineExplain));

    if (hasGemini) {
      prefetchTopicExplanations(ch, topic).catch(() => {});
    }

    const nextEng = (idx + 1 < topic.lines.length) ? topic.lines[idx + 1] : '';
    const clipMeta = { chId: ch.id, topicCode: topic.code, lineIdx: idx, nextEng };

    speech.speakLineAndExplain(
      eng,
      async () => {
        const resolved = await aiExplainPromise;
        return resolved || (hasCurated ? CURATED_HINGLISH[topic.code][idx] : offlineExplain);
      },
      (phase) => {
        state.phase = phase;
        const tag = document.getElementById('lbl-phase-tag');
        if (tag) {
          const waveHtml = speech.playing
            ? ' <span class="lbl-wave-badge"><span class="lbl-wave-bar"></span><span class="lbl-wave-bar"></span><span class="lbl-wave-bar"></span><span class="lbl-wave-bar"></span><span class="lbl-wave-bar"></span></span>'
            : '';
          tag.innerHTML = `${escapeHtml((phase === 'reading' ? `NCERT · LINE ${idx + 1}` : (phase === 'written' ? `EXPLANATION · LINE ${idx + 1}` : 'ZERO EXPLAIN')) + (lastVoiceBadge && phase !== 'written' ? ` · ${lastVoiceBadge}` : ''))}${waveHtml}`;
        }
      },
      () => {
        if (nextEng && state.mode === 'zero') prefetchNextLineAudio(clipMeta);
        if (autoAdvance && state.mode === 'zero' && state.activeLine + 1 < topic.lines.length) {
          state.activeLine += 1;
          state.maxRevealedLine = Math.max(state.maxRevealedLine, state.activeLine);
          playCurrentLine(true);
        } else {
          state.phase = 'idle';
          renderModal();
        }
      },
      clipMeta
    );
  }

  // Speaker button on the written explanation card: hear it on demand.
  function speakCurrentExplanation() {
    if (speech.playing && state.phase === 'explaining') {
      speech.stop();
      state.phase = 'idle';
      renderModal();
      return;
    }
    const { ch, topic } = getActiveContext();
    if (!topic || !topic.lines.length) return;
    const idx = state.activeLine;
    const key = `${ch.id}:${topic.code}:${idx}`;
    const live = (state.liveExplainKey === key) ? state.liveExplainText : '';
    const meta = (CURATED_META[topic.code] && CURATED_META[topic.code][idx]) || (topic.meta && topic.meta[idx]);
    const text = (live && live !== 'Generating NEET explanation...')
      ? live
      : (buildOfflineHinglish(topic.lines[idx] || '', meta, topic.code, idx) || EXPLAIN_FALLBACK_TEXT);
    state.phase = 'explaining';
    speech.speakExplanationOnly(text, () => {
      state.phase = 'idle';
      renderModal();
    });
    renderModal(); // after start so button shows ⏹ Roko
  }

  function renderWeakTabBody(ch, topic) {
    weakState.init();
    const allWeak = weakState.getAllActive();
    const chWeak = allWeak.filter((e) => e.chapterId === ch.id);
    const topicWeak = chWeak.filter((e) => e.topicCode === topic.code);
    const otherWeak = allWeak.filter((e) => !(e.chapterId === ch.id && e.topicCode === topic.code));

    if (!allWeak.length) {
      return `<div class="lbl-card" style="text-align:center;padding:32px 18px;">
        <div style="font-size:34px;margin-bottom:8px;">💪</div>
        <h3 style="margin:0 0 6px;color:var(--lbl-ink);font-size:16px;font-weight:800;">No Weak Lines Yet</h3>
        <p style="font-size:13px;color:var(--lbl-muted);margin:0;line-height:1.5;">Jab bhi koi Recall Trap ya Test MCQ galat hoga, woh yahan auto-save ho jayega for 1-tap NEET revision.</p>
      </div>`;
    }

    const renderEntry = (entry) => {
      const isTrap = entry.type === 'trap';
      const missBadge = entry.misses > 1 ? ` <span style="background:var(--lbl-bad-bg);color:var(--lbl-bad-fg);font-size:10px;padding:1px 6px;border-radius:999px;font-weight:800;">Missed ${entry.misses}×</span>` : '';
      return `<div class="lbl-card" style="border-left:3.5px solid ${isTrap ? 'var(--lbl-accent2)' : '#f59e0b'};">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;flex-wrap:wrap;gap:6px;">
          <span style="font-size:10.5px;font-weight:800;text-transform:uppercase;color:${isTrap ? 'var(--lbl-accent2)' : '#f59e0b'};">
            ${isTrap ? '⚡ Trap Recall Miss' : '📝 Test MCQ Miss'}${missBadge}
          </span>
          <span style="font-size:10.5px;color:var(--lbl-muted);">${escapeHtml(entry.topicCode)} · Line ${(entry.lineIdx || 0) + 1}</span>
        </div>
        <p style="font-size:13.5px;font-weight:600;margin:0 0 10px;line-height:1.5;color:var(--lbl-ink);">${escapeHtml(entry.prompt)}</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="lbl-ctrl-btn" data-weak-retry="${escapeHtml(entry.id)}" style="font-size:11.5px;padding:6px 12px;">🔄 Retry ${isTrap ? 'Trap' : 'MCQ'}</button>
          <button class="lbl-ctrl-btn" data-weak-jump-line="${escapeHtml(entry.id)}" style="font-size:11.5px;padding:6px 12px;">📖 Jump to Line</button>
          <button class="lbl-ctrl-btn" data-weak-master="${escapeHtml(entry.id)}" style="font-size:11.5px;padding:6px 12px;background:var(--lbl-ok-bg);color:var(--lbl-ok-fg);border-color:var(--lbl-accent);">✓ Mark Mastered</button>
        </div>
      </div>`;
    };

    const ordered = [...topicWeak, ...otherWeak];
    return `<div class="lbl-section-label" style="font-size:11px;font-weight:800;text-transform:uppercase;color:var(--lbl-muted);margin-bottom:10px;padding:0 2px;">
      ${topicWeak.length} in this topic · ${chWeak.length} in chapter · ${allWeak.length} total weak items
    </div>
    <div style="display:flex;flex-direction:column;gap:4px;">${ordered.map(renderEntry).join('')}</div>`;
  }

  function renderModal() {
    const modal = document.getElementById('nz-lbl-modal');
    if (!modal || !state.open) return;
    const { chapters, ch, topics, topic } = getActiveContext();
    if (!ch || !topic) return;

    // Persist last read position for Home "Resume Where You Left Off" card
    try {
      localStorage.setItem('nz_last_read_v1', JSON.stringify({
        chapterId: ch.id, chapterTitle: ch.title, cls: ch.cls, chNum: ch.newNum,
        topicIdx: state.topicIdx, topicCode: topic.code, topicTitle: topic.title,
        lineIdx: state.activeLine, totalLines: (topic.lines || []).length, ts: Date.now()
      }));
    } catch (_) {}

    const prevScrollEl = modal.querySelector('#lbl-scroll-body');
    const prevScrollTop = prevScrollEl ? prevScrollEl.scrollTop : 0;
    const prevCtxKey = (modal.dataset && modal.dataset.ctxKey) || '';
    const nextCtxKey = `${ch.id}:${topic.code}:${state.tab}:${readerFontState.size}`;
    const lines = topic.lines || [];
    const total = lines.length;
    const curLine = state.activeLine;
    const isMito = topic.code === '8.5.4';
    const locked = isChapterLocked(ch.id) && !isMito;

    const segCount = Math.min(total, 24);
    const segsHtml = Array.from({ length: segCount }, (_, s) => {
      const mapped = Math.floor((s / Math.max(1, segCount)) * total);
      const cls = mapped < curLine ? 'done' : (mapped === curLine ? 'curr' : '');
      return `<div class="lbl-seg ${cls}"></div>`;
    }).join('');

    let bodyHtml = '';
    if (locked) {
      bodyHtml = `
        <div class="lbl-card" style="text-align:center;padding:28px 18px;">
          <div style="font-size:34px;margin-bottom:8px;">🔒</div>
          <h3 style="margin:0 0 8px;color:var(--lbl-ink);">Pro Chapter Locked</h3>
          <p style="font-size:13.5px;color:var(--lbl-muted);margin:0 0 14px;">
            Free plan me <b>3 full chapters</b> (Ch 1, Ch 2, aur Ch 8 — Cell: The Unit of Life) 100% open hain.
          </p>
          <button class="lbl-big-read-btn" id="lbl-go-free">✨ Open Ch 8 (8.5.4 Mitochondria) Free</button>
        </div>`;
    } else if (state.tab === 'read') {
      const boardSvg = state.showBoard ? getProgressiveBoardSVG(topic.code, curLine + 1, topic) : '';
      const linesHtml = lines.map((ln, idx) => {
        const meta = (CURATED_META[topic.code] && CURATED_META[topic.code][idx]) || (topic.meta && topic.meta[idx]) || {};
        const isMarked = idx <= state.maxRevealedLine || state.mode === 'self';
        const isActive = idx === curLine;
        const isDone = idx < curLine;
        const dim = state.mode === 'zero' && idx > curLine ? 'dim' : '';
        const pyqHtml = (isMarked && meta.p) ? `<span class="lbl-pyq">★ ${escapeHtml(meta.p)}</span>` : '';
        const noteHtml = (isMarked && meta.n) ? `<span class="lbl-handnote">✏️ ${escapeHtml(meta.n)}</span>` : '';
        return `<span class="lbl-line ${isActive ? 'active' : ''} ${isDone ? 'done' : ''} ${dim}" data-line-idx="${idx}"><span class="lbl-num">${idx + 1}</span>${pyqHtml}${renderMarkedLineHtml(ln, meta, isMarked)}${noteHtml} </span>`;
      }).join('');

      const fivePoints = topic.five || [];
      const fiveHtml = fivePoints.length ? `
        <div class="lbl-five-card">
          <div class="lbl-five-h">5 बातें, जो NEET पूछता है</div>
          ${fivePoints.map((pt, i) => `
            <div class="lbl-five-item">
              <div class="lbl-five-num">${i + 1}</div>
              <div>
                <div class="lbl-five-title">${escapeHtml(pt[0])}</div>
                <div class="lbl-five-sub">${escapeHtml(pt[1])}</div>
              </div>
            </div>`).join('')}
          <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
            <button class="lbl-big-read-btn" style="padding:10px;font-size:13px;" id="lbl-next-recall">🎯 Practice Trap Recall →</button>
            <button class="lbl-ctrl-btn" id="lbl-goto-weak">💪 Weak (${weakState.getCount()})</button>
            ${state.topicIdx + 1 < topics.length ? `<button class="lbl-ctrl-btn" id="lbl-next-topic">Next Topic →</button>` : ''}
          </div>
        </div>` : '';

      bodyHtml = `
        <div class="zb-card">
          <div class="zb-head">
            <span class="zb-title">Zero's board</span>
            <button class="zb-toggle" id="lbl-toggle-board">${state.showBoard ? 'Hide' : 'Show diagram'}</button>
          </div>
          ${state.showBoard ? boardSvg : ''}
        </div>
        <div class="lbl-page-card" style="font-size:calc(var(--lbl-reader-font-scale, 1) * 17px);">
          <div class="lbl-book-meta">NCERT CLASS ${ch.cls} · ${escapeHtml(ch.title)} · ${ch.hasExactPack ? '100% VERBATIM' : 'SUMMARY'}</div>
          <div class="lbl-topic-h">${escapeHtml(topic.code)} ${escapeHtml(topic.title)}</div>
          <div>${linesHtml}</div>
        </div>
        ${fiveHtml}`;
    } else if (state.tab === 'recall') {
      const traps = getTrapsForTopic(topic, ch);
      const tItem = traps[state.trapIdx % Math.max(1, traps.length)];
      const trapCard = tItem ? `
        <div class="lbl-card">
          <div style="font-size:11px;font-weight:900;color:var(--lbl-accent);text-transform:uppercase;">Trap-Choice Recall (${(state.trapIdx % traps.length) + 1}/${traps.length})</div>
          <p style="font-family:Georgia,serif;font-size:16px;line-height:1.7;margin:8px 0 12px;">${escapeHtml(tItem.prompt)}</p>
          ${state.trapAnswer === 'wrong' ? `<div class="lbl-feedback-trap"><b>यही TRAP है!</b><br>${escapeHtml(tItem.trapMsg)}</div>` : ''}
          ${state.trapAnswer === 'correct' ? `<div class="lbl-feedback-ok"><b>✓ बिल्कुल सही!</b> ${escapeHtml(tItem.trapMsg)}</div>` : ''}
          ${(() => {
            const wBtn = `<button class="lbl-trap-btn ${state.trapAnswer === 'wrong' ? 'bad' : ''}" data-trap-pick="wrong">${escapeHtml(tItem.wrong)}</button>`;
            const cBtn = `<button class="lbl-trap-btn ${state.trapAnswer === 'correct' ? 'ok' : ''}" data-trap-pick="correct">${escapeHtml(tItem.correct)}</button>`;
            return ((state.trapIdx + (tItem.correct || '').length + (tItem.correct ? tItem.correct.charCodeAt(0) : 0)) % 2 === 0) ? (cBtn + wBtn) : (wBtn + cBtn);
          })()}
          ${state.trapAnswer ? `<button class="lbl-big-read-btn" style="width:100%;margin-top:10px;padding:10px;font-size:13.5px;" id="lbl-trap-next">Got It · Next Trap →</button>` : ''}
        </div>` : '';

      const clozeHtml = lines.map((ln, idx) => {
        const meta = (CURATED_META[topic.code] && CURATED_META[topic.code][idx]) || (topic.meta && topic.meta[idx]) || {};
        const picked = pickCleanTargetForLine(ln, meta);
        let out = escapeHtml(ln);
        if (picked) {
          const rev = state.clozeRevealed[idx] ? 'rev' : '';
          const escWord = escapeHtml(picked.target);
          const re = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(escWord)}(?![A-Za-z0-9])`, 'i');
          out = out.replace(re, (m) => `<span class="lbl-cloze-blank ${rev}" data-cloze="${idx}">${m}</span>`);
        }
        return `<span class="lbl-num">${idx + 1}</span>${out} `;
      }).join('');

      bodyHtml = `${trapCard}
        <div class="lbl-page-card" style="font-size:calc(var(--lbl-reader-font-scale, 1) * 17px);">
          <div class="lbl-book-meta">TAP BLANKS TO REVEAL · FULL NCERT PAGE RECALL</div>
          <div>${clozeHtml}</div>
        </div>`;
    } else if (state.tab === 'test') {
      const qs = getTestsForTopic(topic, ch);
      bodyHtml = qs.length ? qs.map((q, qi) => {
        const picked = state.testAnswers[qi];
        const answered = picked !== undefined;
        const isOk = picked === q.ans;
        return `
          <div class="lbl-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <span style="font-size:11px;font-weight:900;color:var(--lbl-accent2);">Q${qi + 1} · ★ ${escapeHtml(q.pyq)}</span>
              <span style="font-size:10.5px;font-weight:800;color:var(--lbl-accent);background:var(--lbl-glow);padding:2px 8px;border-radius:999px;">NCERT · LINE ${q.line}</span>
            </div>
            <div style="font-size:14.5px;font-weight:700;margin-bottom:10px;white-space:pre-line;">${escapeHtml(q.q)}</div>
            ${q.opts.map((o, oi) => {
              let cls = '';
              if (answered && oi === q.ans) cls = 'ok';
              else if (answered && oi === picked && oi !== q.ans) cls = 'bad';
              const xpTag = (answered && oi === q.ans && isOk) ? `<span style="float:right;background:#fbbf24;color:#78350f;font-size:11px;padding:1px 7px;border-radius:999px;">+10 XP</span>` : '';
              return `<button class="lbl-trap-btn ${cls}" style="text-align:left;font-size:13.5px;padding:10px 12px;" data-test-q="${qi}" data-test-o="${oi}">${String.fromCharCode(65 + oi)}. ${escapeHtml(o)}${xpTag}</button>`;
            }).join('')}
            ${answered ? `
              <div class="${isOk ? 'lbl-feedback-ok' : 'lbl-feedback-bad'}">
                <b>${isOk ? 'सही! Exam में भी यही mark करना.' : 'ध्यान दो! सही option ऊपर green में है.'}</b><br>
                ${escapeHtml(q.exp)}
              </div>` : ''}
          </div>`;
      }).join('') : `<div class="lbl-card">Is topic ke MCQs load ho rahe hain — Read tab pe wapas jao!</div>`;
    } else if (state.tab === 'weak') {
      bodyHtml = renderWeakTabBody(ch, topic);
    }

    try {
      window.__NCERT_ACTIVE_LBL__ = {
        open: true, chId: ch.id, cls: ch.cls, chNum: ch.newNum, chTitle: ch.title,
        topicCode: topic.code, topicTitle: topic.title, lineIdx: curLine,
        totalLines: total, line: lines[curLine] || '',
        prevLine: curLine > 0 ? lines[curLine - 1] : '',
        nextLine: curLine + 1 < total ? lines[curLine + 1] : '',
        meta: (CURATED_META[topic.code] && CURATED_META[topic.code][curLine]) || (topic.meta && topic.meta[curLine]) || {},
        five: topic.five || [], lines: lines
      };
    } catch (_) {}

    const curExplainKey = `${ch.id}:${topic.code}:${curLine}`;
    const validLiveExplain = (state.liveExplainKey === curExplainKey && state.liveExplainText !== 'Generating NEET explanation...')
      ? state.liveExplainText : '';
    // Written explanation is the main thing: always the current line's
    // Hinglish explanation (curated/cache/AI if present, else offline),
    // in BOTH modes, and never empty.
    const curExplain = validLiveExplain
      || buildOfflineHinglish(lines[curLine] || '', (CURATED_META[topic.code] && CURATED_META[topic.code][curLine]) || (topic.meta && topic.meta[curLine]), topic.code, curLine)
      || EXPLAIN_FALLBACK_TEXT;

    const showDock = !locked && state.tab === 'read';
    const waveHtml = speech.playing
      ? ' <span class="lbl-wave-badge"><span class="lbl-wave-bar"></span><span class="lbl-wave-bar"></span><span class="lbl-wave-bar"></span><span class="lbl-wave-bar"></span><span class="lbl-wave-bar"></span></span>'
      : '';

    const apiOn = isApiEnabled();
    const contentsHtml = state.showContents ? `
      <div class="lbl-sheet-wrap" id="lbl-contents-wrap">
        <div class="lbl-sheet" role="dialog" aria-label="Contents">
          <div class="lbl-sheet-head"><span>Contents</span><button class="lbl-icon-btn" id="lbl-contents-close" aria-label="Close contents">✕</button></div>
          <select class="lbl-select" id="lbl-ch-sel" aria-label="Select Chapter">
            <optgroup label="Class 11 Biology">
              ${chapters.filter((c) => c.cls === 11).map((c) => `<option value="${c.id}" ${c.id === ch.id ? 'selected' : ''}>${isChapterLocked(c.id) ? '🔒 PRO · ' : 'FREE · '}Class 11 · Ch ${c.newNum} — ${escapeHtml(c.title)}</option>`).join('')}
            </optgroup>
            <optgroup label="Class 12 Biology">
              ${chapters.filter((c) => c.cls === 12).map((c) => `<option value="${c.id}" ${c.id === ch.id ? 'selected' : ''}>${isChapterLocked(c.id) ? '🔒 PRO · ' : 'FREE · '}Class 12 · Ch ${c.newNum} — ${escapeHtml(c.title)}</option>`).join('')}
            </optgroup>
          </select>
          <div class="lbl-topic-list">
            ${topics.map((t, ti) => `<button class="lbl-topic-row ${ti === state.topicIdx ? 'active' : ''}" data-topic-idx="${ti}"><span class="lbl-topic-code">${escapeHtml(t.code || '')}</span><span class="lbl-topic-name">${escapeHtml(t.title || '')}</span>${ti === state.topicIdx ? '<span>●</span>' : ''}</button>`).join('')}
          </div>
        </div>
      </div>` : '';
    const readerVoice = speech.readerVoiceInfo();
    const settingsHtml = state.showSettings ? `
      <div class="lbl-sheet-wrap" id="lbl-settings-wrap">
        <div class="lbl-sheet" role="dialog" aria-label="Reading settings">
          <div class="lbl-sheet-head"><span>Reading settings</span><button class="lbl-icon-btn" id="lbl-settings-close" aria-label="Close settings">✕</button></div>
          <div class="lbl-set-row"><span>Font size</span><span class="lbl-font-ctrl"><button class="lbl-font-btn" id="lbl-font-dec" title="Decrease font">A−</button><button class="lbl-font-btn" id="lbl-font-inc" title="Increase font">A+</button></span></div>
          <div class="lbl-set-row"><span>Theme</span><button class="lbl-theme-btn" id="lbl-theme-toggle" title="Toggle Dark / Light">${modal.classList.contains('lbl-dark') ? '☀️' : '🌙'}</button></div>
          <div class="lbl-set-row"><span>Mode</span><button class="lbl-mode-pill" id="lbl-mode-toggle">${state.mode === 'zero' ? 'With Zero' : 'On my own'}</button></div>
          <div class="lbl-set-row"><span>API (AI voice + explanations)<br><small>${apiOn ? 'On — uses your API key if saved' : 'Off — device voice, fully offline'}</small></span>
            <button class="lbl-switch ${apiOn ? 'on' : ''}" id="lbl-api-toggle" role="switch" aria-checked="${apiOn}" aria-label="API on or off"><span class="lbl-switch-knob"></span></button></div>
          <div class="lbl-set-row"><span>Explanation voice auto<br><small>${isExplainVoiceAuto() ? 'On — explanation boli bhi jayegi' : 'Off — explanation sirf likhi hui (recommended)'}</small></span>
            <button class="lbl-switch ${isExplainVoiceAuto() ? 'on' : ''}" id="lbl-explain-voice-toggle" role="switch" aria-checked="${isExplainVoiceAuto()}" aria-label="Explanation voice auto on or off"><span class="lbl-switch-knob"></span></button></div>
          <div class="lbl-set-row"><span>Reader voice<br><small>${escapeHtml(readerVoice.name)}${readerVoice.lang ? ' · ' + escapeHtml(readerVoice.lang) : ''} · ${readerVoice.gender === 'male' ? 'male ✓' : 'male voice nahi mili — phone Settings &gt; Text-to-speech me male voice download karo'}</small></span></div>
          <button class="lbl-big-read-btn" id="lbl-voice-btn" style="width:100%;margin-top:6px;">🎙 Voice &amp; API setup</button>
        </div>
      </div>` : '';

    modal.innerHTML = `
      <div class="lbl-topbar">
        <div class="lbl-topbar-inner">
          <button class="lbl-back-btn" id="lbl-close" aria-label="Back">←</button>
          <div class="lbl-title-wrap">
            <div class="lbl-title">${escapeHtml(topic.code || '')} ${escapeHtml(topic.title || ch.title)}</div>
            <div class="lbl-sub">Class ${ch.cls} · Ch ${ch.newNum} · ${locked ? '🔒 PRO' : (isProUser() ? 'PRO ✓' : 'FREE')} · Topic ${state.topicIdx + 1}/${topics.length} · Line ${curLine + 1}/${total} (${total ? Math.round(((curLine + 1) / total) * 100) : 0}%)</div>
          </div>
          <button class="lbl-icon-btn" id="lbl-contents-btn" aria-label="Contents" title="Contents">☰</button>
          <button class="lbl-icon-btn" id="lbl-settings-btn" aria-label="Reading settings" title="Reading settings">⚙</button>
        </div>
        <div class="lbl-tabs-inner">
          <div class="lbl-tabs">
            <button class="lbl-tab ${state.tab === 'read' ? 'active' : ''}" data-tab="read">Read ${curLine + 1}/${total}</button>
            <button class="lbl-tab ${state.tab === 'recall' ? 'active' : ''}" data-tab="recall">Recall</button>
            <button class="lbl-tab ${state.tab === 'test' ? 'active' : ''}" data-tab="test">Test</button>
            <button class="lbl-tab ${state.tab === 'weak' ? 'active' : ''}" data-tab="weak">Weak (${weakState.getCount()})</button>
          </div>
          <div class="lbl-xp-pill">⚡ ${state.xp}</div>
        </div>
        <div class="lbl-progress-inner" role="progressbar" aria-label="Reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${total ? Math.round(((curLine + 1) / total) * 100) : 0}">${segsHtml}</div>
      </div>

      <div class="lbl-body" id="lbl-scroll-body">${bodyHtml}</div>
      ${contentsHtml}
      ${settingsHtml}

      ${showDock ? `
        <div class="lbl-dock ${state.dockCollapsed ? 'collapsed' : ''}">
          <div class="lbl-dock-inner">
            ${state.dockCollapsed ? '' : `
            <div class="lbl-bubble">
              <div class="lbl-bubble-head">
                <div class="lbl-bubble-tag" id="lbl-phase-tag">${escapeHtml(state.phase === 'explaining' ? 'ZERO EXPLAIN' : `EXPLANATION · LINE ${curLine + 1}`)}${waveHtml}</div>
                <button class="lbl-explain-speak" id="lbl-explain-speak" aria-label="${speech.playing && state.phase === 'explaining' ? 'Stop explanation voice' : 'Explanation suno'}" title="Explanation suno">${speech.playing && state.phase === 'explaining' ? '⏹ Roko' : '🔊 Suno'}</button>
              </div>
              <div id="lbl-explain-txt">${escapeHtml(curExplain)}</div>
            </div>`}
            <div class="lbl-controls">
              ${state.mode === 'self' ? `
                <button class="lbl-ctrl-btn" id="lbl-self-prev" ${state.topicIdx <= 0 ? 'disabled style="opacity:0.4;cursor:default;"' : ''}>‹ Prev</button>
                <button class="lbl-big-read-btn" id="lbl-switch-play">▶ Read with Zero</button>
                <button class="lbl-ctrl-btn" id="lbl-self-next" ${state.topicIdx + 1 >= topics.length ? 'disabled style="opacity:0.4;cursor:default;"' : ''}>Next ›</button>
              ` : `
                <button class="lbl-ctrl-btn" id="lbl-speed">${speech.speed}×</button>
                <div class="lbl-transport">
                  <button class="lbl-ctrl-btn" id="lbl-prev" aria-label="Previous line">⏮</button>
                  <button class="lbl-play-btn" id="lbl-play" aria-label="Play or Pause">${speech.playing && !speech.paused ? '❚❚' : '▶'}</button>
                  <button class="lbl-ctrl-btn" id="lbl-next" aria-label="Next line">⏭</button>
                </div>
                <button class="lbl-ctrl-btn" id="lbl-explain-again">↻ Line</button>
              `}
              <button class="lbl-icon-btn" id="lbl-dock-toggle" aria-label="${state.dockCollapsed ? 'Show explanation' : 'Hide explanation'}" title="${state.dockCollapsed ? 'Show explanation' : 'Hide explanation'}">${state.dockCollapsed ? '▴' : '▾'}</button>
            </div>
          </div>
        </div>` : ''}
    `;

    if (modal.dataset) modal.dataset.ctxKey = nextCtxKey;
    const nextScrollEl = modal.querySelector('#lbl-scroll-body');
    if (nextScrollEl) {
      if (prevCtxKey === nextCtxKey) {
        nextScrollEl.scrollTop = prevScrollTop;
        const activeEl = nextScrollEl.querySelector('.is-active, .active, [data-active="1"]');
        if (activeEl && typeof nextScrollEl.getBoundingClientRect === 'function' && typeof activeEl.getBoundingClientRect === 'function') {
          const cRect = nextScrollEl.getBoundingClientRect();
          const aRect = activeEl.getBoundingClientRect();
          if (aRect.top < cRect.top + 16 || aRect.bottom > cRect.bottom - 24) {
            if (typeof activeEl.scrollIntoView === 'function') activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
      } else {
        nextScrollEl.scrollTop = 0;
      }
    }

    bindEvents(modal, topics);
  }

  function bindEvents(modal, topics) {
    modal.querySelector('#lbl-close')?.addEventListener('click', () => {
      if (nzReaderPushed) { history.back(); return; }
      closeReaderFromHistory();
    });

    modal.querySelector('#lbl-font-inc')?.addEventListener('click', () => {
      setReaderFontSize(readerFontState.size + 10);
      applyReaderFontSize();
      renderModal();
    });
    modal.querySelector('#lbl-font-dec')?.addEventListener('click', () => {
      setReaderFontSize(readerFontState.size - 10);
      applyReaderFontSize();
      renderModal();
    });

    modal.querySelector('#lbl-mode-toggle')?.addEventListener('click', () => {
      speech.stop();
      state.mode = state.mode === 'zero' ? 'self' : 'zero';
      state.liveExplainText = '';
      renderModal();
    });

    modal.querySelector('#lbl-ch-sel')?.addEventListener('change', (e) => {
      speech.stop();
      state.chapterId = e.target.value;
      state.topicIdx = 0; state.activeLine = 0; state.maxRevealedLine = 0;
      state.trapIdx = 0; state.trapAnswer = null; state.testAnswers = {}; state.clozeRevealed = {}; state.liveExplainText = '';
      state.showContents = false;
      renderModal();
    });

    modal.querySelectorAll('.lbl-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        speech.stop();
        state.tab = btn.dataset.tab;
        renderModal();
      });
    });

    modal.querySelector('#lbl-toggle-board')?.addEventListener('click', () => {
      state.showBoard = !state.showBoard;
      renderModal();
    });

    modal.querySelector('#lbl-go-free')?.addEventListener('click', () => {
      state.chapterId = 'c11-08'; state.topicIdx = 14; state.activeLine = 0; state.maxRevealedLine = 0;
      renderModal();
    });

    modal.querySelector('#lbl-next-recall')?.addEventListener('click', () => { speech.stop(); state.tab = 'recall'; renderModal(); });
    modal.querySelector('#lbl-goto-weak')?.addEventListener('click', () => { speech.stop(); state.tab = 'weak'; renderModal(); });
    modal.querySelector('#lbl-next-topic')?.addEventListener('click', () => {
      speech.stop();
      if (state.topicIdx + 1 < topics.length) {
        state.topicIdx += 1; state.activeLine = 0; state.maxRevealedLine = 0; state.testAnswers = {}; state.clozeRevealed = {}; state.liveExplainText = '';
        renderModal();
      }
    });

    modal.querySelectorAll('.lbl-line').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.lineIdx);
        state.activeLine = idx;
        state.maxRevealedLine = Math.max(state.maxRevealedLine, idx);
        playCurrentLine(state.mode === 'zero');
      });
    });

    modal.querySelector('#lbl-play')?.addEventListener('click', () => {
      if (speech.playing && !speech.paused) { speech.pause(); renderModal(); }
      else if (speech.playing && speech.paused) { speech.resume(); renderModal(); }
      else { playCurrentLine(true); }
    });
    modal.querySelector('#lbl-contents-btn')?.addEventListener('click', () => { state.showContents = true; state.showSettings = false; renderModal(); });
    modal.querySelector('#lbl-contents-close')?.addEventListener('click', () => { state.showContents = false; renderModal(); });
    modal.querySelector('#lbl-settings-btn')?.addEventListener('click', () => { state.showSettings = true; state.showContents = false; renderModal(); });
    modal.querySelector('#lbl-settings-close')?.addEventListener('click', () => { state.showSettings = false; renderModal(); });
    modal.querySelector('#lbl-contents-wrap')?.addEventListener('click', (e) => { if (e.target.id === 'lbl-contents-wrap') { state.showContents = false; renderModal(); } });
    modal.querySelector('#lbl-settings-wrap')?.addEventListener('click', (e) => { if (e.target.id === 'lbl-settings-wrap') { state.showSettings = false; renderModal(); } });
    modal.querySelectorAll('[data-topic-idx]').forEach((btn) => {
      btn.addEventListener('click', () => goToTopic(Number(btn.dataset.topicIdx), false));
    });
    modal.querySelector('#lbl-api-toggle')?.addEventListener('click', () => {
      const next = !isApiEnabled();
      setApiEnabled(next);
      if (!next) speech.stop();
      renderModal();
    });
    modal.querySelector('#lbl-dock-toggle')?.addEventListener('click', () => {
      state.dockCollapsed = !state.dockCollapsed;
      try { localStorage.setItem('nz_lbl_dock_collapsed', state.dockCollapsed ? '1' : '0'); } catch (_) {}
      renderModal();
    });
    // Swipe left/right = next/prev topic; keyboard arrows/space on desktop. Bound once on the persistent modal.
    if (!modal.dataset.lblNavBound) {
      modal.dataset.lblNavBound = '1';
      let tx = 0, ty = 0, tt = 0;
      modal.addEventListener('touchstart', (e) => {
        const t = e.changedTouches && e.changedTouches[0];
        if (t) { tx = t.clientX; ty = t.clientY; tt = Date.now(); }
      }, { passive: true });
      modal.addEventListener('touchend', (e) => {
        if (!state.open || state.showContents || state.showSettings) return;
        const t = e.changedTouches && e.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - tx, dy = t.clientY - ty;
        if (Date.now() - tt > 600 || Math.abs(dx) < 70 || Math.abs(dy) > 60) return;
        if (e.target.closest && e.target.closest('.lbl-dock,.lbl-topbar,.lbl-sheet-wrap,select,button')) return;
        goToTopic(state.topicIdx + (dx < 0 ? 1 : -1), false);
      }, { passive: true });
      document.addEventListener('keydown', (e) => {
        if (!state.open) return;
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
        if (e.key === 'ArrowRight') goToTopic(state.topicIdx + 1, false);
        else if (e.key === 'ArrowLeft') goToTopic(state.topicIdx - 1, false);
        else if (e.key === ' ' && state.tab === 'read' && state.mode === 'zero') {
          e.preventDefault();
          if (speech.playing && !speech.paused) speech.pause();
          else if (speech.playing && speech.paused) speech.resume();
          else playCurrentLine(true);
          renderModal();
        }
      });
    }
    modal.querySelector('#lbl-switch-play')?.addEventListener('click', () => { state.mode = 'zero'; playCurrentLine(true); });

    const goToPage = goToTopic;
    modal.querySelector('#lbl-self-prev')?.addEventListener('click', () => goToPage(state.topicIdx - 1, false));
    modal.querySelector('#lbl-self-next')?.addEventListener('click', () => goToPage(state.topicIdx + 1, false));

    modal.querySelector('#lbl-prev')?.addEventListener('click', () => {
      if (state.activeLine > 0) { state.activeLine -= 1; playCurrentLine(true); }
      else if (state.topicIdx > 0) goToPage(state.topicIdx - 1, true);
    });
    modal.querySelector('#lbl-next')?.addEventListener('click', () => {
      const { topic } = getActiveContext();
      if (topic && state.activeLine + 1 < topic.lines.length) {
        state.activeLine += 1; state.maxRevealedLine = Math.max(state.maxRevealedLine, state.activeLine);
        playCurrentLine(true);
      } else if (state.topicIdx + 1 < topics.length) goToPage(state.topicIdx + 1, true);
    });
    modal.querySelector('#lbl-explain-again')?.addEventListener('click', () => playCurrentLine(false));
    modal.querySelector('#lbl-explain-speak')?.addEventListener('click', () => speakCurrentExplanation());
    modal.querySelector('#lbl-explain-voice-toggle')?.addEventListener('click', () => {
      setExplainVoiceAuto(!isExplainVoiceAuto());
      renderModal();
    });
    modal.querySelector('#lbl-speed')?.addEventListener('click', () => {
      const speeds = [0.85, 1.0, 1.25, 1.5];
      speech.speed = speeds[(speeds.indexOf(speech.speed) + 1) % speeds.length];
      renderModal();
    });

    modal.querySelectorAll('[data-trap-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pick = btn.dataset.trapPick;
        state.trapAnswer = pick;
        if (pick === 'wrong') {
          const { ch, topic } = getActiveContext();
          const traps = getTrapsForTopic(topic, ch);
          const tItem = traps[state.trapIdx % Math.max(1, traps.length)];
          if (tItem) {
            weakState.add({
              id: `trap_${ch.id}_${topic.code}_${state.trapIdx}`,
              chapterId: ch.id, chapterTitle: ch.title,
              topicIdx: state.topicIdx, topicCode: topic.code, topicTitle: topic.title,
              lineIdx: state.activeLine, trapIdx: state.trapIdx, type: 'trap',
              prompt: tItem.prompt, correct: tItem.correct, wrong: tItem.wrong,
              opts: [tItem.correct, tItem.wrong], ans: tItem.correct, exp: tItem.trapMsg
            });
          }
        }
        renderModal();
      });
    });
    modal.querySelector('#lbl-trap-next')?.addEventListener('click', () => { state.trapIdx += 1; state.trapAnswer = null; renderModal(); });

    modal.querySelectorAll('[data-cloze]').forEach((el) => {
      el.addEventListener('click', () => { state.clozeRevealed[el.dataset.cloze] = true; renderModal(); });
    });

    modal.querySelectorAll('[data-test-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qi = Number(btn.dataset.testQ);
        const oi = Number(btn.dataset.testO);
        if (state.testAnswers[qi] !== undefined) return;
        state.testAnswers[qi] = oi;
        const { ch, topic } = getActiveContext();
        const qs = getTestsForTopic(topic, ch);
        if (qs[qi]) {
          if (qs[qi].ans === oi) {
            state.xp += 10;
            try { localStorage.setItem(STORAGE_KEY_XP, String(state.xp)); } catch (_) {}
          } else {
            weakState.add({
              id: `test_${qs[qi].id || `${ch.id}_${topic.code}_q${qi}`}`,
              chapterId: ch.id, chapterTitle: ch.title,
              topicIdx: state.topicIdx, topicCode: topic.code, topicTitle: topic.title,
              lineIdx: Math.max(0, (qs[qi].line || 1) - 1), type: 'test',
              prompt: qs[qi].q, correct: qs[qi].opts[qs[qi].ans], wrong: qs[qi].opts[oi],
              opts: qs[qi].opts, ans: qs[qi].ans, exp: qs[qi].exp || ''
            });
          }
        }
        renderModal();
      });
    });

    modal.querySelectorAll('[data-weak-retry]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const entry = weakState.entries.find((e) => e.id === btn.dataset.weakRetry);
        if (!entry) return;
        state.chapterId = entry.chapterId; state.topicIdx = entry.topicIdx;
        state.activeLine = entry.lineIdx || 0; state.maxRevealedLine = Math.max(state.maxRevealedLine, state.activeLine);
        state.tab = entry.type === 'trap' ? 'recall' : 'test';
        if (entry.type === 'trap' && entry.trapIdx !== undefined) state.trapIdx = entry.trapIdx;
        state.trapAnswer = null; state.testAnswers = {}; state.liveExplainText = '';
        renderModal();
      });
    });
    modal.querySelectorAll('[data-weak-master]').forEach((btn) => {
      btn.addEventListener('click', () => {
        weakState.markMastered(btn.dataset.weakMaster);
        state.xp += 15;
        try { localStorage.setItem(STORAGE_KEY_XP, String(state.xp)); } catch (_) {}
        renderModal();
      });
    });
    modal.querySelectorAll('[data-weak-jump-line]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const entry = weakState.entries.find((e) => e.id === btn.dataset.weakJumpLine);
        if (!entry) return;
        state.chapterId = entry.chapterId; state.topicIdx = entry.topicIdx;
        state.activeLine = entry.lineIdx || 0; state.maxRevealedLine = Math.max(state.maxRevealedLine, state.activeLine);
        state.tab = 'read'; state.liveExplainText = '';
        renderModal();
      });
    });

    modal.querySelector('#lbl-voice-btn')?.addEventListener('click', () => openStudioVoiceModal());
    modal.querySelector('#lbl-theme-toggle')?.addEventListener('click', () => {
      nzApplyTheme(nzGetTheme() === 'dark' ? 'light' : 'dark', true);
      renderModal();
    });
  }

  // ============================================================
  // v11.0 — Studio Voice Settings Modal (OLED Dark / Ivory Light)
  // ============================================================
  function openStudioVoiceModal() {
    const vc = getAiVoiceConfig();
    const existing = document.getElementById('nz-voice-modal');
    if (existing) existing.remove();
    const modalEl = document.getElementById('nz-lbl-modal');
    const isDark = nzGetTheme() === 'dark';
    const bgCard = isDark ? '#111827' : '#ffffff';
    const bgSubtle = isDark ? '#1f2937' : '#f1f5f9';
    const textMain = isDark ? '#f1f5f9' : '#0f172a';
    const textMuted = isDark ? '#94a3b8' : '#64748b';
    const borderCol = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.1)';
    const accentCol = isDark ? '#34d399' : '#047857';
    const accentBg = isDark ? 'rgba(52,211,153,0.12)' : '#f0fdf4';

    const ov = document.createElement('div');
    ov.id = 'nz-voice-modal';
    ov.style.cssText = 'position:fixed;inset:0;z-index:10080;background:rgba(9,13,22,0.62);display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);';
    ov.innerHTML = `
      <div style="background:${bgCard};color:${textMain};border-radius:20px;max-width:430px;width:100%;max-height:88vh;overflow-y:auto;padding:20px 22px;box-shadow:0 24px 64px rgba(0,0,0,0.45);border:1px solid ${borderCol};font-family:Inter,system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <div>
            <div style="font-size:15px;font-weight:800;">🎙️ Voice &amp; API Setup</div>
            <div style="font-size:11px;color:${textMuted};margin-top:2px;">API off = device voice, fully offline. API on = AI voice/explanations with your key.</div>
          </div>
          <button id="nz-v-close" style="border:none;background:${bgSubtle};border-radius:10px;padding:6px 10px;cursor:pointer;font-weight:700;font-size:13px;color:${textMuted};">✕</button>
        </div>

        <div style="background:${accentBg};border:1px solid ${accentCol}44;border-radius:12px;padding:9px 12px;margin-bottom:14px;font-size:12px;color:${accentCol};font-weight:600;display:flex;align-items:center;gap:8px;">
          <span style="width:7px;height:7px;border-radius:50%;background:${accentCol};animation:lblDotPulse 2s ease-in-out infinite;"></span>
          Active: <strong id="nz-v-active-label">${isApiEnabled() ? 'API On' : 'Built-in Auto (Male Reader + Written Explanation)'}</strong>
        </div>

        <div style="margin-bottom:12px;padding:12px;border-radius:12px;background:${bgSubtle};border:1px solid ${borderCol};">
          <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px;font-weight:800;cursor:pointer;">
            <span>API ${isApiEnabled() ? 'ON' : 'OFF'}<br><small style="font-weight:600;color:${textMuted};">Off karne par koi API call nahi hogi</small></span>
            <input type="checkbox" id="nz-v-api-toggle" ${isApiEnabled() ? 'checked' : ''} style="width:22px;height:22px;accent-color:${accentCol};cursor:pointer;" />
          </label>
          <div style="margin-top:10px;">
            <label style="display:block;font-size:11px;font-weight:700;color:${textMuted};margin-bottom:4px;">API Voice Provider</label>
            <select id="nz-v-provider" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid ${borderCol};font-size:12px;background:${bgCard};color:${textMain};font-family:inherit;">
              <option value="offline">Device voice only</option>
              <option value="gemini">Gemini</option>
              <option value="sarvam">Sarvam</option>
            </select>
          </div>
          <div style="margin-top:10px;">
            <label style="display:block;font-size:11px;font-weight:700;color:${textMuted};margin-bottom:4px;">Gemini API Key</label>
            <input type="password" id="nz-v-gemini-key" autocomplete="off" placeholder="AIza..." value="${escapeHtml(vc.geminiKey || '')}" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid ${borderCol};font-size:12px;background:${bgCard};color:${textMain};font-family:inherit;" />
          </div>
          <div style="margin-top:10px;">
            <label style="display:block;font-size:11px;font-weight:700;color:${textMuted};margin-bottom:4px;">Sarvam API Key</label>
            <input type="password" id="nz-v-sarvam-key" autocomplete="off" placeholder="Sarvam key" value="${escapeHtml(vc.sarvamKey || '')}" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid ${borderCol};font-size:12px;background:${bgCard};color:${textMain};font-family:inherit;" />
          </div>
        </div>

        <div style="margin-bottom:12px;padding:12px;border-radius:12px;background:${bgSubtle};border:1px solid ${borderCol};">
          <div style="margin-bottom:10px;">
            <label style="display:block;font-size:11px;font-weight:700;color:${textMuted};margin-bottom:4px;">NCERT Reader (Male)</label>
            <select id="nz-v-off-male" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid ${borderCol};font-size:12px;background:${bgCard};color:${textMain};font-family:inherit;">
              <option value="auto">Auto (Best Male en-IN)</option>
            </select>
          </div>
          <div style="margin-bottom:10px;">
            <label style="display:block;font-size:11px;font-weight:700;color:${textMuted};margin-bottom:4px;">Explanation Voice (🔊 Suno dabane par · Hinglish)</label>
            <select id="nz-v-off-female" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid ${borderCol};font-size:12px;background:${bgCard};color:${textMain};font-family:inherit;">
              <option value="auto">Auto (Best Female hi-IN · Natural Hindi)</option>
            </select>
          </div>
          <div style="display:flex;gap:6px;margin-bottom:8px;">
            <button id="nz-v-test-m" type="button" style="flex:1;padding:7px 8px;border-radius:8px;border:1px solid ${borderCol};background:${bgCard};color:${textMain};font-size:11.5px;font-weight:700;cursor:pointer;">▶ Test Male</button>
            <button id="nz-v-test-f" type="button" style="flex:1;padding:7px 8px;border-radius:8px;border:1px solid ${borderCol};background:${bgCard};color:${textMain};font-size:11.5px;font-weight:700;cursor:pointer;">▶ Test Explanation</button>
          </div>
          <div style="font-size:10.5px;color:${textMuted};line-height:1.45;">Tip: Best clarity ke liye Tablet Settings → Text-to-speech → Google engine → <b>English (India)</b> voice pack install rakhein.</div>
        </div>

        <div style="margin-bottom:12px;padding:12px;border-radius:12px;background:${bgSubtle};border:1px solid ${borderCol};">
          <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px;font-weight:800;cursor:pointer;">
            <span>Explanation voice auto<br><small style="font-weight:600;color:${textMuted};">Off (recommended) = explanation sirf likhi hui dikhegi, 🔊 dabane par sunegi. On = har line ke baad boli bhi jayegi.</small></span>
            <input type="checkbox" id="nz-v-explain-auto" ${isExplainVoiceAuto() ? 'checked' : ''} style="width:22px;height:22px;accent-color:${accentCol};cursor:pointer;flex-shrink:0;" />
          </label>
        </div>

        <button class="lbl-test-voice-btn" id="nz-v-test" style="margin-bottom:12px;">▶ Test Male Reader + Explanation Voice</button>

        <div style="display:flex;gap:8px;">
          <button id="nz-v-save" style="flex:1;padding:11px;border:none;border-radius:12px;background:${accentCol};color:#052e2b;font-weight:800;font-size:13.5px;cursor:pointer;">Save Voice Setup</button>
          <button id="nz-v-clear" style="padding:11px 14px;border:1px solid ${borderCol};border-radius:12px;background:${bgSubtle};color:${textMuted};font-weight:600;font-size:12.5px;cursor:pointer;">Auto Reset</button>
        </div>
      </div>`;
    document.body.appendChild(ov);

    const populateOfflineSelects = () => {
      const allV = speech.getAvailableVoices();
      const sortedV = [...allV].sort((a, b) => {
        const scoreL = (v) => {
          const l = (v.lang || '').toLowerCase();
          if (l.startsWith('en-in')) return 4;
          if (l.startsWith('hi-in')) return 3;
          if (l.startsWith('en') || l.startsWith('hi')) return 2;
          return 1;
        };
        return scoreL(b) - scoreL(a) || (a.name || '').localeCompare(b.name || '');
      });
      const fillSel = (selId, autoLbl, currentVal) => {
        const sel = ov.querySelector(selId);
        if (!sel) return;
        sel.innerHTML = `<option value="auto">${autoLbl}</option>` + sortedV.map((v) => {
          const val = v.voiceURI || v.name;
          const lbl = `${v.name} (${v.lang})`;
          return `<option value="${escapeHtml(val)}" ${currentVal === val || currentVal === v.name ? 'selected' : ''}>${escapeHtml(lbl)}</option>`;
        }).join('');
      };
      fillSel('#nz-v-off-male', 'Auto (Best Male en-IN)', vc.offlineMaleVoice || 'auto');
      fillSel('#nz-v-off-female', 'Auto (Best Female hi-IN · Natural Hindi)', vc.offlineFemaleVoice || 'auto');
    };
    populateOfflineSelects();
    setTimeout(populateOfflineSelects, 250);
    const provSel = ov.querySelector('#nz-v-provider');
    if (provSel) provSel.value = ['gemini', 'sarvam'].includes(vc.provider) ? vc.provider : (vc.geminiKey ? 'gemini' : 'offline');
    ov.querySelector('#nz-v-explain-auto')?.addEventListener('change', (e) => {
      setExplainVoiceAuto(Boolean(e.target.checked));
    });
    ov.querySelector('#nz-v-api-toggle')?.addEventListener('change', (e) => {
      setApiEnabled(Boolean(e.target.checked));
      if (!e.target.checked) speech.stop();
      const lbl = ov.querySelector('#nz-v-active-label');
      if (lbl) lbl.textContent = e.target.checked ? 'API On' : 'Built-in Auto (Male Reader + Written Explanation)';
    });

    const runOfflineRolePreview = async (role, text) => {
      const prevOv = window.__tmpVoiceOverride;
      window.__tmpVoiceOverride = {
        offlineMaleVoice: ov.querySelector('#nz-v-off-male')?.value || 'auto',
        offlineFemaleVoice: ov.querySelector('#nz-v-off-female')?.value || 'auto',
      };
      speech.stop();
      speech.playing = true;
      const prep = role === 'female' ? hinglishToDevanagariForSpeech(cleanForSpeech(text, true)) : cleanForSpeech(text, false);
      await speech.speakUtterance(prep, role === 'female' ? 'hi-IN' : 'en-IN', 1.0, speech.runToken, role);
      speech.playing = false;
      window.__tmpVoiceOverride = prevOv;
    };
    ov.querySelector('#nz-v-test-m')?.addEventListener('click', () => {
      runOfflineRolePreview('male', 'Each mitochondrion is a double membrane-bound structure with 70S ribosomes.');
    });
    ov.querySelector('#nz-v-test-f')?.addEventListener('click', () => {
      runOfflineRolePreview('female', 'Isko powerhouse of the cell bolte hain kyunki ye ATP energy banata hai!');
    });

    ov.querySelector('#nz-v-test')?.addEventListener('click', async () => {
      const testBtn = ov.querySelector('#nz-v-test');
      testBtn.textContent = '🔊 Testing Male Reader + Explanation Voice...';
      testBtn.disabled = true;
      const prevOv = window.__tmpVoiceOverride;
      window.__tmpVoiceOverride = {
        offlineMaleVoice: ov.querySelector('#nz-v-off-male')?.value || 'auto',
        offlineFemaleVoice: ov.querySelector('#nz-v-off-female')?.value || 'auto',
      };
      speech.stop();
      speech.playing = true;
      await speech.speakUtterance(normalizeBioSpeechText('Mitochondria is the powerhouse of the cell, containing circular DNA and 70S ribosomes.', false), 'en-IN', 1.0, speech.runToken, 'male');
      if (speech.playing) {
        await speech.speakUtterance(hinglishToDevanagariForSpeech(cleanForSpeech('Isko powerhouse isliye bolte hain kyunki ye ATP energy banata hai!', true)), 'hi-IN', 1.02, speech.runToken, 'female');
      }
      speech.playing = false;
      window.__tmpVoiceOverride = prevOv;
      testBtn.textContent = '▶ Test Male Reader + Explanation Voice';
      testBtn.disabled = false;
    });

    ov.querySelector('#nz-v-save').onclick = () => {
      const apiOnNow = Boolean(ov.querySelector('#nz-v-api-toggle')?.checked);
      setApiEnabled(apiOnNow);
      saveAiVoiceConfig({
        apiEnabled: apiOnNow,
        provider: ov.querySelector('#nz-v-provider')?.value || 'offline',
        voiceEngine: ov.querySelector('#nz-v-provider')?.value || 'offline',
        geminiKey: (ov.querySelector('#nz-v-gemini-key')?.value || '').trim(),
        sarvamKey: (ov.querySelector('#nz-v-sarvam-key')?.value || '').trim(),
        offlineMaleVoice: ov.querySelector('#nz-v-off-male')?.value || 'auto',
        offlineFemaleVoice: ov.querySelector('#nz-v-off-female')?.value || 'auto',
        allowOfflineFallback: true
      });
      lastVoiceBadge = 'Built-in Auto';
      speech.stop();
      ov.remove();
      renderModal();
    };

    ov.querySelector('#nz-v-clear').onclick = () => {
      // Reset device voices only; keep API toggle + saved keys intact
      saveAiVoiceConfig({ offlineMaleVoice: 'auto', offlineFemaleVoice: 'auto', allowOfflineFallback: true });
      lastVoiceBadge = 'Built-in Auto';
      speech.stop();
      ov.remove();
      renderModal();
    };
    ov.querySelector('#nz-v-close').onclick = () => ov.remove();
    ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
  }

  function injectStyles() {
    if (document.getElementById('nz-lbl-v56-css')) return;
    const style = document.createElement('style');
    style.id = 'nz-lbl-v56-css';
    style.textContent = `
      /* NCERTZero v10.5 — Opus 5.6 Flagship BioScope Reader Design System (Light Paper + OLED Dark) */
      #nz-lbl-modal {
        --lbl-bg: #faf8f4;
        --lbl-text: #1c1917;
        --lbl-muted: #78716c;
        --lbl-accent: #047857;
        --lbl-accent2: #059669;
        --lbl-card: #ffffff;
        --lbl-border: #e7e0d8;
        --lbl-glow: rgba(16, 185, 129, 0.16);
        --lbl-ink: #1c1917;
        --lbl-ink2: #57534e;
        --lbl-hair: rgba(28, 25, 23, 0.08);
        --lbl-mark: #dc2626;
        --lbl-paper: #fffdf8;
        --lbl-line-hover: rgba(16, 185, 129, 0.07);
        --lbl-dock-fade: linear-gradient(0deg, rgba(250, 248, 244, 0.98) 45%, rgba(250, 248, 244, 0));
        --lbl-ok-bg: #ecfdf5;
        --lbl-ok-fg: #065f46;
        --lbl-bad-bg: #fef2f2;
        --lbl-bad-fg: #991b1b;
        --lbl-trap-bg: #fef3c7;
        --lbl-trap-fg: #92400e;
        position: fixed; inset: 0; z-index: 10050;
        background: var(--lbl-bg); color: var(--lbl-text);
        display: none; flex-direction: column;
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
        -webkit-font-smoothing: antialiased;
        transition: background-color 0.25s ease, color 0.25s ease;
      }
      #nz-lbl-modal.open { display: flex; }
      #nz-lbl-modal.lbl-dark, #nz-lbl-modal.dark, html.dark #nz-lbl-modal {
        --lbl-bg: #090d16;
        --lbl-text: #e2e8f0;
        --lbl-muted: #94a3b8;
        --lbl-accent: #34d399;
        --lbl-accent2: #6ee7b7;
        --lbl-card: #111827;
        --lbl-border: rgba(255, 255, 255, 0.08);
        --lbl-glow: rgba(52, 211, 153, 0.16);
        --lbl-ink: #f1f5f9;
        --lbl-ink2: #cbd5e1;
        --lbl-hair: rgba(255, 255, 255, 0.07);
        --lbl-mark: #f87171;
        --lbl-paper: #0f1724;
        --lbl-line-hover: rgba(52, 211, 153, 0.09);
        --lbl-dock-fade: linear-gradient(0deg, rgba(9, 13, 22, 0.98) 45%, rgba(9, 13, 22, 0));
        --lbl-ok-bg: rgba(16, 185, 129, 0.14);
        --lbl-ok-fg: #6ee7b7;
        --lbl-bad-bg: rgba(239, 68, 68, 0.14);
        --lbl-bad-fg: #fca5a5;
        --lbl-trap-bg: rgba(245, 158, 11, 0.14);
        --lbl-trap-fg: #fcd34d;
      }

      /* Topbar */
      .lbl-topbar {
        background: var(--lbl-card);
        backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px);
        border-bottom: 1px solid var(--lbl-border);
        padding: 10px 14px; position: sticky; top: 0; z-index: 10;
      }
      .lbl-topbar-inner {
        max-width: 760px; margin: 0 auto;
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
      }
      .lbl-topbar-left { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
      .lbl-topbar-right { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
      .lbl-back-btn {
        width: 34px; height: 34px; border-radius: 10px;
        border: 1px solid var(--lbl-border); background: var(--lbl-bg); color: var(--lbl-ink);
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; font-size: 16px; font-weight: 700; transition: all 0.15s ease; flex-shrink: 0;
      }
      .lbl-back-btn:hover { background: var(--lbl-accent); color: #fff; border-color: var(--lbl-accent); }
      .lbl-title-wrap { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
      .lbl-title {
        font-size: 14.5px; font-weight: 700; letter-spacing: -0.015em;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--lbl-ink);
      }
      .lbl-sub { font-size: 12px; color: var(--lbl-muted); font-weight: 500; }
      .lbl-theme-btn {
        width: 32px; height: 32px; border-radius: 999px;
        border: 1px solid var(--lbl-border); background: var(--lbl-bg); color: var(--lbl-ink);
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; font-size: 14px; transition: all 0.18s ease; flex-shrink: 0;
      }
      .lbl-theme-btn:hover { border-color: var(--lbl-accent); transform: scale(1.05); }
      .lbl-mode-pill {
        padding: 6px 12px; border-radius: 20px; border: 1px solid var(--lbl-border);
        background: var(--lbl-bg); color: var(--lbl-ink2);
        font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.18s ease; white-space: nowrap;
      }
      .lbl-mode-pill:hover { background: var(--lbl-accent); color: #fff; border-color: var(--lbl-accent); }
      .lbl-import-btn {
        padding: 6px 11px; border-radius: 20px; border: none;
        background: var(--lbl-accent); color: #fff;
        font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.18s ease; white-space: nowrap;
      }
      #nz-lbl-modal.lbl-dark .lbl-import-btn, html.dark #nz-lbl-modal .lbl-import-btn { color: #052e2b; }
      .lbl-import-btn:hover { opacity: 0.88; transform: scale(0.97); }

      /* Selectors */
      .lbl-selectors {
        padding: 8px 14px; border-bottom: 1px solid var(--lbl-border); background: var(--lbl-bg);
      }
      .lbl-selectors-inner {
        max-width: 760px; margin: 0 auto;
        display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between;
      }
      .lbl-select {
        flex: 1 1 200px; min-width: 150px; padding: 7px 12px; border-radius: 12px;
        border: 1px solid var(--lbl-border); background: var(--lbl-card); color: var(--lbl-ink);
        font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 0.18s ease;
        outline: none; font-family: inherit;
      }
      .lbl-select:hover, .lbl-select:focus { border-color: var(--lbl-accent); }
      .lbl-page-pill {
        padding: 3px 6px; border-radius: 999px; border: 1px solid var(--lbl-border);
        background: var(--lbl-card); color: var(--lbl-ink2);
        font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;
      }
      .lbl-page-pill .lbl-ctrl-btn {
        width: 26px; height: 26px; padding: 0; border-radius: 999px;
        border: 1px solid var(--lbl-border); background: var(--lbl-bg); color: var(--lbl-ink);
        display: inline-flex; align-items: center; justify-content: center;
        font-size: 14px; line-height: 1; cursor: pointer; transition: all 0.15s;
      }
      .lbl-page-pill .lbl-ctrl-btn:hover { background: var(--lbl-accent); color: #fff; border-color: var(--lbl-accent); }

      /* Tabs & XP */
      .lbl-tabs-row {
        padding: 7px 14px; border-bottom: 1px solid var(--lbl-border); background: var(--lbl-bg);
      }
      .lbl-tabs-inner {
        max-width: 760px; margin: 0 auto;
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
      }
      .lbl-tabs {
        display: inline-flex; gap: 3px; background: var(--lbl-hair); padding: 3px;
        border-radius: 999px; border: 1px solid var(--lbl-border);
      }
      .lbl-tab {
        padding: 5px 14px; border-radius: 999px; border: none;
        background: transparent; color: var(--lbl-muted);
        font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.18s ease;
        white-space: nowrap; font-family: inherit;
      }
      .lbl-tab:hover { color: var(--lbl-ink); }
      .lbl-tab.active {
        color: #fff; background: linear-gradient(135deg, var(--lbl-accent), var(--lbl-accent2));
        box-shadow: 0 2px 8px var(--lbl-glow);
      }
      .lbl-xp-pill {
        padding: 4px 11px; border-radius: 999px;
        background: linear-gradient(135deg, rgba(245, 158, 11, 0.16), rgba(239, 68, 68, 0.12));
        color: #d97706; font-size: 12px; font-weight: 800; white-space: nowrap;
        border: 1px solid rgba(245, 158, 11, 0.25);
      }
      #nz-lbl-modal.lbl-dark .lbl-xp-pill, html.dark #nz-lbl-modal .lbl-xp-pill {
        color: #fbbf24; border-color: rgba(251, 191, 36, 0.28);
      }

      /* Progress Strip */
      .lbl-progress-strip {
        padding: 6px 14px; border-bottom: 1px solid var(--lbl-border); background: var(--lbl-bg);
      }
      .lbl-progress-inner { max-width: 760px; margin: 0 auto; display: flex; gap: 3px; }
      .lbl-seg { flex: 1; height: 4px; border-radius: 4px; background: var(--lbl-border); transition: all 0.35s ease; }
      .lbl-seg.done { background: var(--lbl-accent); box-shadow: 0 0 6px var(--lbl-glow); }
      .lbl-seg.curr { background: var(--lbl-accent2); animation: lbl-pulse 1.5s ease-in-out infinite; }
      @keyframes lbl-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }

      /* Scrollable Reader Body */
      .lbl-body {
        flex: 1; overflow-y: auto; padding: 14px 14px 180px;
        max-width: 720px; width: 100%; margin: 0 auto; box-sizing: border-box;
        -webkit-overflow-scrolling: touch;
      }
      .lbl-body::-webkit-scrollbar { width: 5px; }
      .lbl-body::-webkit-scrollbar-thumb { background: var(--lbl-border); border-radius: 4px; }

      /* Zero's Board (Architectural Blueprint Card) */
      .zb-card {
        border-radius: 16px; border: 1px solid var(--lbl-border); background: var(--lbl-paper);
        padding: 14px 16px; margin-bottom: 14px; position: relative; overflow: hidden;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
      }
      .zb-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; position: relative; z-index: 1; }
      .zb-title {
        font-family: 'JetBrains Mono', 'SF Mono', Menlo, monospace;
        font-size: 12px; font-weight: 700; color: var(--lbl-accent); letter-spacing: 0.04em; text-transform: uppercase;
      }
      .zb-toggle {
        padding: 4px 10px; border-radius: 8px; border: 1px solid var(--lbl-border);
        background: var(--lbl-bg); color: var(--lbl-ink2);
        font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.15s;
      }
      .zb-toggle:hover { background: var(--lbl-accent); color: #fff; border-color: var(--lbl-accent); }
      .zb-svg {
        width: 100%; height: auto; display: block; border-radius: 10px;
        border: 1px solid var(--lbl-border); background: rgba(255, 255, 255, 0.5);
      }
      #nz-lbl-modal.lbl-dark .zb-svg, html.dark #nz-lbl-modal .zb-svg { background: rgba(255, 255, 255, 0.03); }
      .zb-svg.zb-grid {
        background-image: linear-gradient(var(--lbl-hair) 1px, transparent 1px),
                          linear-gradient(90deg, var(--lbl-hair) 1px, transparent 1px);
        background-size: 18px 18px;
      }
      .zb-lbl { font-family: 'Inter', system-ui, sans-serif; font-size: 11px; font-weight: 600; fill: var(--lbl-ink2); pointer-events: none; }
      .zb-bold { font-weight: 800; fill: var(--lbl-ink); }
      .zb-teal { font-weight: 700; fill: var(--lbl-accent); }
      .zb-layer { opacity: 0.12; transition: opacity 0.4s ease; }
      .zb-layer.zb-show { opacity: 1; }

      /* NCERT Book Page Card (Editorial Typography) */
      .lbl-page-card {
        border-radius: 18px; border: 1px solid var(--lbl-border); background: var(--lbl-paper);
        padding: 20px 18px; margin-bottom: 16px;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04), 0 12px 28px -8px rgba(0, 0, 0, 0.06);
        font-family: Georgia, 'Iowan Old Style', 'Palatino Linotype', serif;
        font-size: 17px; line-height: 1.95; color: var(--lbl-ink);
      }
      .lbl-book-meta {
        font-family: 'JetBrains Mono', system-ui, sans-serif;
        font-size: 12px; font-weight: 700; color: var(--lbl-accent);
        letter-spacing: 0.07em; text-transform: uppercase;
        padding-bottom: 10px; margin-bottom: 12px; border-bottom: 1px solid var(--lbl-hair);
      }
      .lbl-topic-h {
        font-family: Georgia, 'Iowan Old Style', 'Palatino Linotype', serif;
        font-size: 21px; font-weight: 700; color: var(--lbl-ink);
        line-height: 1.3; letter-spacing: -0.015em; margin: 0 0 14px;
      }
      .lbl-line {
        display: inline; cursor: pointer; border-radius: 6px; padding: 2px 4px;
        transition: background 0.2s ease, opacity 0.2s ease, box-shadow 0.2s ease;
      }
      .lbl-line:hover { background: var(--lbl-line-hover); }
      .lbl-line.dim { opacity: 0.45; }
      .lbl-line.active {
        background: var(--lbl-glow); opacity: 1;
        border-radius: 6px; padding: 2px 5px;
        box-decoration-break: clone; -webkit-box-decoration-break: clone;
      }
      .lbl-num {
        display: inline-flex; align-items: center; justify-content: center;
        width: 21px; height: 21px; border-radius: 7px;
        background: var(--lbl-hair); color: var(--lbl-muted);
        font-size: 12px; font-weight: 800; font-family: system-ui, sans-serif;
        margin: 0 6px 0 2px; vertical-align: middle; position: relative; top: -1px;
      }
      .lbl-line.done .lbl-num { background: var(--lbl-accent); color: #fff; }
      .lbl-line.active .lbl-num { background: var(--lbl-accent2); color: #fff; }
      #nz-lbl-modal.lbl-dark .lbl-line.done .lbl-num, html.dark #nz-lbl-modal .lbl-line.done .lbl-num { color: #052e2b; }

      /* Live Book Markings */
      .lbl-pyq {
        display: inline-block; padding: 1px 7px; border-radius: 6px;
        background: rgba(220, 38, 38, 0.1); color: var(--lbl-mark);
        font-size: 12px; font-weight: 800; font-family: system-ui, sans-serif;
        margin-right: 5px; vertical-align: middle; letter-spacing: 0.02em;
        animation: lblPop 0.3s ease;
      }
      .lbl-u {
        text-decoration: underline wavy var(--lbl-accent);
        text-underline-offset: 4px; text-decoration-thickness: 2px;
        animation: lblPop 0.3s ease;
      }
      .lbl-circle {
        border: 2px solid var(--lbl-accent2); border-radius: 999px;
        padding: 0 7px; background: rgba(79, 70, 229, 0.08); font-weight: 700;
        animation: lblPop 0.3s ease;
      }
      .lbl-box {
        border: 1.8px solid var(--lbl-accent2); border-radius: 5px;
        padding: 1px 5px; background: rgba(79, 70, 229, 0.08); font-weight: 600;
        animation: lblPop 0.3s ease;
      }
      .lbl-star { color: #f59e0b; font-weight: 900; margin-right: 2px; font-size: 13px; }
      .lbl-handnote {
        display: inline-block; margin: 2px 6px; padding: 1px 9px; border-radius: 7px;
        border-left: 3px solid #f59e0b; background: rgba(245, 158, 11, 0.1);
        font-family: 'Inter', system-ui, sans-serif; font-size: 12px; font-weight: 600;
        color: var(--lbl-ink2); line-height: 1.5; vertical-align: middle;
        animation: lblPop 0.3s ease;
      }
      @keyframes lblPop { 0% { opacity: 0; transform: scale(0.94); } 100% { opacity: 1; transform: scale(1); } }

      /* 5 Baatein Card */
      .lbl-five-card {
        border-radius: 18px; border: 1px solid var(--lbl-border); background: var(--lbl-paper);
        padding: 18px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
        font-family: 'Inter', system-ui, sans-serif;
      }
      .lbl-five-h {
        font-family: Georgia, 'Iowan Old Style', serif;
        font-size: 17px; font-weight: 700; color: var(--lbl-ink);
        margin: 0 0 14px; padding-bottom: 10px; border-bottom: 1px solid var(--lbl-hair);
        display: flex; align-items: center; gap: 8px;
      }
      .lbl-five-h::before { content: '✦'; color: var(--lbl-accent); font-size: 15px; }
      .lbl-five-item { display: flex; gap: 12px; align-items: flex-start; padding: 10px 0; border-bottom: 1px solid var(--lbl-hair); }
      .lbl-five-item:last-child { border-bottom: none; padding-bottom: 0; }
      .lbl-five-num {
        flex-shrink: 0; width: 25px; height: 25px; border-radius: 50%;
        background: linear-gradient(135deg, var(--lbl-accent), var(--lbl-accent2));
        color: #fff; font-size: 12px; font-weight: 800;
        display: inline-flex; align-items: center; justify-content: center; margin-top: 1px;
      }
      .lbl-five-title { font-size: 14px; font-weight: 700; color: var(--lbl-ink); line-height: 1.4; }
      .lbl-five-sub { font-size: 12.5px; color: var(--lbl-muted); margin-top: 2px; line-height: 1.45; }

      /* Trap Recall & Test MCQ Cards */
      .lbl-card {
        border-radius: 18px; border: 1px solid var(--lbl-border); background: var(--lbl-paper);
        padding: 18px; margin-bottom: 14px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
        color: var(--lbl-ink);
      }
      .lbl-trap-btn {
        display: block; width: 100%; padding: 13px 16px; border-radius: 12px;
        border: 1.5px solid var(--lbl-border); background: var(--lbl-card); color: var(--lbl-ink);
        font-size: 14.5px; font-weight: 600; cursor: pointer; transition: all 0.18s ease;
        text-align: left; font-family: inherit; margin-top: 8px;
      }
      .lbl-trap-btn:hover { border-color: var(--lbl-accent); transform: translateY(-1px); box-shadow: 0 4px 12px var(--lbl-glow); }
      .lbl-trap-btn:active { transform: scale(0.985); }
      .lbl-trap-btn.ok { background: var(--lbl-ok-bg); border-color: var(--lbl-accent); color: var(--lbl-ok-fg); border-left-width: 4px; }
      .lbl-trap-btn.bad { background: var(--lbl-bad-bg); border-color: var(--lbl-mark); color: var(--lbl-bad-fg); border-left-width: 4px; }
      .lbl-feedback-ok { background: var(--lbl-ok-bg); color: var(--lbl-ok-fg); border: 1px solid var(--lbl-accent); border-radius: 12px; padding: 10px 12px; margin-top: 10px; margin-bottom: 10px; font-size: 13px; line-height: 1.5; }
      .lbl-feedback-bad { background: var(--lbl-bad-bg); color: var(--lbl-bad-fg); border: 1px solid var(--lbl-mark); border-radius: 12px; padding: 10px 12px; margin-top: 10px; margin-bottom: 10px; font-size: 13px; line-height: 1.5; }
      .lbl-feedback-trap { background: var(--lbl-trap-bg); color: var(--lbl-trap-fg); border: 1px solid var(--lbl-accent2); border-radius: 12px; padding: 10px 12px; margin-bottom: 10px; font-size: 13px; line-height: 1.5; }

      /* Tap-Blanks-to-Reveal (Keeps Answer Hidden Until Tapped!) */
      .lbl-cloze-blank {
        display: inline-block; min-width: 62px; padding: 0 8px; border-radius: 6px;
        border-bottom: 2px dashed var(--lbl-accent2); background: rgba(79, 70, 229, 0.12);
        color: transparent; user-select: none; -webkit-user-select: none;
        cursor: pointer; transition: all 0.2s ease; text-align: center;
      }
      .lbl-cloze-blank:hover { background: rgba(79, 70, 229, 0.22); }
      .lbl-cloze-blank.rev {
        background: var(--lbl-ok-bg); color: var(--lbl-ok-fg);
        border-bottom: 2px solid var(--lbl-accent); font-weight: 700;
        user-select: auto; -webkit-user-select: auto;
      }

      /* Floating Glassmorphic Bottom Tutor Dock */
      .lbl-dock {
        position: fixed; bottom: 0; left: 0; right: 0; z-index: 10060;
        padding: 12px 12px 14px; pointer-events: none;
        background: var(--lbl-dock-fade);
      }
      .lbl-dock-inner {
        pointer-events: auto; max-width: 720px; margin: 0 auto;
        background: var(--lbl-card); backdrop-filter: blur(22px); -webkit-backdrop-filter: blur(22px);
        border: 1px solid var(--lbl-border); border-radius: 20px;
        padding: 11px 14px 12px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.16);
      }
      .lbl-bubble {
        background: var(--lbl-bg); border: 1px solid var(--lbl-border);
        border-left: 3.5px solid var(--lbl-accent); border-radius: 12px;
        padding: 8px 12px; margin-bottom: 10px;
        font-size: 13px; line-height: 1.48; color: var(--lbl-ink);
      }
      .lbl-bubble-tag {
        font-size: 12px; font-weight: 800; letter-spacing: 0.05em;
        color: var(--lbl-accent); text-transform: uppercase; margin-bottom: 2px;
      }
      .lbl-bubble-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
      .lbl-bubble-head .lbl-bubble-tag { margin-bottom: 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .lbl-explain-speak {
        flex-shrink: 0; min-height: 36px; padding: 6px 12px; border-radius: 999px;
        border: 1px solid var(--lbl-accent); background: var(--lbl-glow);
        color: var(--lbl-accent); font-size: 12.5px; font-weight: 800;
        cursor: pointer; font-family: inherit;
      }
      .lbl-explain-speak:active { transform: scale(0.96); }
      #lbl-explain-txt { font-size: 14.5px; line-height: 1.55; font-weight: 550; max-height: 118px; overflow-y: auto; }
      .lbl-controls { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
      .lbl-transport { display: flex; align-items: center; gap: 10px; }
      .lbl-ctrl-btn {
        background: var(--lbl-bg); border: 1px solid var(--lbl-border); border-radius: 999px;
        padding: 8px 13px; font-weight: 700; font-size: 12px; color: var(--lbl-ink2);
        cursor: pointer; transition: all 0.16s ease;
      }
      .lbl-ctrl-btn:hover { border-color: var(--lbl-accent); color: var(--lbl-accent); }
      .lbl-ctrl-btn:active { transform: scale(0.95); }
      .lbl-play-btn {
        width: 48px; height: 48px; border-radius: 50%; border: none;
        background: linear-gradient(135deg, var(--lbl-accent), var(--lbl-accent2));
        color: #fff; font-size: 18px; font-weight: 900; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
        box-shadow: 0 4px 16px var(--lbl-glow); transition: transform 0.15s ease;
      }
      .lbl-play-btn:hover { transform: scale(1.06); }
      .lbl-play-btn:active { transform: scale(0.93); }
      .lbl-big-read-btn {
        flex: 1; background: linear-gradient(135deg, var(--lbl-accent), var(--lbl-accent2));
        color: #fff; border: none; border-radius: 999px;
        padding: 12px 18px; font-size: 14.5px; font-weight: 800; cursor: pointer;
        box-shadow: 0 4px 14px var(--lbl-glow); transition: all 0.18s ease;
      }
      .lbl-big-read-btn:hover { opacity: 0.92; transform: translateY(-1px); }
      .lbl-big-read-btn:active { transform: scale(0.97); }
      
      /* v11.0 Font Size Control */
      .lbl-font-ctrl { display: inline-flex; align-items: center; gap: 3px; margin-right: 2px; }
      .lbl-font-btn {
        width: 28px; height: 28px; border-radius: 8px;
        border: 1px solid var(--lbl-border); background: var(--lbl-bg); color: var(--lbl-ink2);
        display: inline-flex; align-items: center; justify-content: center;
        font-size: 12px; font-weight: 800; cursor: pointer; transition: all 0.15s;
        font-family: system-ui, sans-serif;
      }
      .lbl-font-btn:hover { background: var(--lbl-accent); color: #fff; border-color: var(--lbl-accent); }

      /* v11.0 Waveform Animation in Dock */
      .lbl-waveform, .lbl-wave-badge { display: inline-flex; align-items: center; gap: 2px; height: 14px; margin-left: 5px; vertical-align: middle; }
      .lbl-wave-bar { width: 2.5px; border-radius: 3px; background: var(--lbl-accent); animation: lblWave 0.75s ease-in-out infinite; }
      .lbl-wave-bar:nth-child(1) { height: 35%; animation-delay: 0s; }
      .lbl-wave-bar:nth-child(2) { height: 70%; animation-delay: 0.12s; }
      .lbl-wave-bar:nth-child(3) { height: 100%; animation-delay: 0.24s; }
      .lbl-wave-bar:nth-child(4) { height: 60%; animation-delay: 0.36s; }
      .lbl-wave-bar:nth-child(5) { height: 40%; animation-delay: 0.48s; }
      @keyframes lblWave { 0%, 100% { transform: scaleY(0.35); opacity: 0.5; } 50% { transform: scaleY(1); opacity: 1; } }
      @keyframes lblDotPulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.4; transform: scale(0.75); } }

      /* v11.0 Test Voice Button */
      .lbl-test-voice-btn {
        width: 100%; padding: 10px 12px; border-radius: 12px; border: 1.5px dashed var(--lbl-border);
        background: var(--lbl-bg); color: var(--lbl-ink2);
        font-size: 12.5px; font-weight: 700; cursor: pointer; transition: all 0.18s; font-family: inherit;
      }
      .lbl-test-voice-btn:hover { border-color: var(--lbl-accent); color: var(--lbl-accent); background: var(--lbl-glow); }
      .lbl-test-voice-btn:active { transform: scale(0.97); }
      .lbl-section-label { font-family: 'Inter', system-ui, sans-serif; }

      #nz-lbl-fab { display: none !important; }
      @media (max-width: 600px) {
        .lbl-title { font-size: 13px; }
        .lbl-topic-h { font-size: 18.5px; }
        .lbl-page-card { font-size: 15.8px; padding: 16px 14px; }
        .lbl-play-btn { width: 44px; height: 44px; font-size: 17px; }
        .lbl-body { padding: 10px 10px 165px; }
        .lbl-topbar-right { gap: 4px; }
        .lbl-mode-pill, .lbl-import-btn { padding: 5px 9px; font-size: 12px; }
        .lbl-font-btn { width: 25px; height: 25px; font-size: 12px; }
        .lbl-theme-btn { width: 28px; height: 28px; font-size: 12.5px; }
      }
    
      /* Phase 1 tokens: calm chrome, readable text, 40px+ tap targets */
      #nz-lbl-modal{--lbl-accent:#047857;--lbl-accent2:#059669}
      #nz-lbl-modal.lbl-dark{--lbl-accent:#34d399;--lbl-accent2:#6ee7b7}
      .lbl-back-btn,.lbl-theme-btn,.lbl-font-btn,.lbl-page-pill .lbl-ctrl-btn{width:40px;height:40px;min-width:40px;min-height:40px}
      .lbl-mode-pill,.lbl-import-btn,.zb-toggle{min-height:40px;display:inline-flex;align-items:center}
      .lbl-tab{min-height:44px}
      .lbl-topbar,.lbl-tabs{backdrop-filter:none;-webkit-backdrop-filter:none}

      /* Phase 3 declutter: one slim chrome bar, sheets, no vertical text wrap at 360px */
      #nz-lbl-modal{overflow-x:hidden}
      .lbl-topbar{padding:8px 10px 6px}
      .lbl-topbar-inner{max-width:760px;margin:0 auto;display:flex;align-items:center;gap:8px;min-width:0}
      .lbl-title-wrap{flex:1 1 auto;min-width:0;overflow:hidden}
      .lbl-title,.lbl-sub{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
      .lbl-sub{font-size:11.5px}
      .lbl-icon-btn{width:40px;height:40px;min-width:40px;border-radius:12px;border:1px solid var(--lbl-border);background:var(--lbl-bg);color:var(--lbl-ink);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;font-size:16px;font-weight:700;flex-shrink:0;font-family:inherit}
      .lbl-back-btn{width:40px;height:40px;min-width:40px}
      .lbl-tabs-inner{max-width:760px;margin:6px auto 0;display:flex;align-items:center;gap:6px;min-width:0}
      .lbl-tabs{flex:1 1 auto;min-width:0;display:flex}
      .lbl-tab{flex:1 1 0;min-width:0;padding:6px 4px;font-size:12px;min-height:38px;overflow:hidden;text-overflow:ellipsis}
      .lbl-xp-pill{flex-shrink:0;padding:4px 8px;font-size:11.5px}
      .lbl-progress-inner{max-width:760px;margin:6px auto 0;display:flex;gap:3px}
      .lbl-seg{height:3px}
      .lbl-body{padding:12px 12px 198px}
      .lbl-dock.collapsed .lbl-dock-inner{padding:8px 10px}
      .lbl-controls{gap:6px;min-width:0}
      .lbl-controls .lbl-ctrl-btn{flex-shrink:0}
      .lbl-sheet-wrap{position:fixed;inset:0;z-index:10070;background:rgba(9,13,22,.45);display:flex;align-items:flex-end;justify-content:center}
      .lbl-sheet{background:var(--lbl-card);color:var(--lbl-ink);width:100%;max-width:560px;max-height:82vh;overflow-y:auto;border-radius:20px 20px 0 0;padding:16px;box-sizing:border-box}
      .lbl-sheet-head{display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:800;margin-bottom:12px}
      .lbl-sheet .lbl-select{width:100%;box-sizing:border-box;margin-bottom:10px}
      .lbl-topic-list{display:flex;flex-direction:column;gap:4px}
      .lbl-topic-row{display:flex;align-items:center;gap:10px;text-align:left;padding:11px 12px;border-radius:12px;border:1px solid var(--lbl-border);background:var(--lbl-bg);color:var(--lbl-ink);cursor:pointer;font-family:inherit;font-size:13px;min-height:44px}
      .lbl-topic-row.active{border-color:var(--lbl-accent);background:var(--lbl-glow);font-weight:700}
      .lbl-topic-code{font-weight:800;color:var(--lbl-accent);flex-shrink:0}
      .lbl-topic-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .lbl-set-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--lbl-hair);font-size:13.5px;font-weight:600}
      .lbl-set-row small{color:var(--lbl-muted);font-weight:500}
      .lbl-switch{width:52px;height:30px;min-width:52px;border-radius:999px;border:1px solid var(--lbl-border);background:var(--lbl-hair);position:relative;cursor:pointer;padding:0}
      .lbl-switch-knob{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.25);transition:left .18s ease}
      .lbl-switch.on{background:var(--lbl-accent);border-color:var(--lbl-accent)}
      .lbl-switch.on .lbl-switch-knob{left:25px}
      @media (max-width:400px){
        .lbl-topbar{padding:6px 8px 5px}
        .lbl-title{font-size:13.5px}
        .lbl-tab{font-size:11.5px;padding:6px 2px}
        .lbl-body{padding:10px 10px 192px}
        .lbl-page-card{padding:16px 14px}
        .lbl-controls .lbl-ctrl-btn{padding:8px 10px}
      }
    `;
    document.head.appendChild(style);
  }

  let nzReaderPushed = false;
  function closeReaderFromHistory() {
    const modal = document.getElementById('nz-lbl-modal');
    try { speech.stop(); } catch (_) {}
    state.open = false;
    if (window.__NCERT_ACTIVE_LBL__) window.__NCERT_ACTIVE_LBL__.open = false;
    if (modal) modal.classList.remove('open');
  }
  window.addEventListener('popstate', () => {
    if (nzReaderPushed && state.open) { nzReaderPushed = false; closeReaderFromHistory(); }
  });
  function openReader(opts) {
    if (!state.open && !nzReaderPushed) { try { history.pushState({ nzReader: 1 }, ''); nzReaderPushed = true; } catch (_) {} }
    injectStyles();
    let modal = document.getElementById('nz-lbl-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'nz-lbl-modal';
      document.body.appendChild(modal);
    }
    state.open = true;
    readerFontState.size = getReaderFontSize();
    applyReaderFontSize();
    if (opts && opts.chapterId) {
      state.chapterId = opts.chapterId;
      if (opts.topicIdx !== undefined) state.topicIdx = Number(opts.topicIdx) || 0;
      if (opts.lineIdx !== undefined) state.activeLine = Number(opts.lineIdx) || 0;
    }
    try { nzSyncReaderTheme(); } catch (_) { modal.classList.toggle('lbl-dark', document.documentElement.classList.contains('dark')); }
    modal.classList.add('open');
    loadDataPacks().then(() => {
      const packs = window.__NCERT_LBL_PACKS__ || {};
      if (!opts && packs['c11-08'] && state.chapterId === 'c11-08') {
        const mitoIdx = packs['c11-08'].topics.findIndex((t) => t.code === '8.5.4');
        if (mitoIdx >= 0 && state.topicIdx === 14) state.topicIdx = mitoIdx;
      }
      renderModal();
    });
  }

  window.NCERTZeroLineReader = { open: openReader, getAiVoiceConfig, saveAiVoiceConfig, isApiEnabled, setApiEnabled, isExplainVoiceAuto, setExplainVoiceAuto, getWeakCount: () => weakState.getCount() };

  function removeStaleFab() {
    const old = document.getElementById('nz-lbl-fab');
    if (old) old.remove();
  }
  removeStaleFab();

  function checkAutoResumeFromUrl() {
    try {
      const p = new URLSearchParams(window.location.search || '');
      if (p.get('resume') === '1') {
        const ch = p.get('ch') || '';
        const t = Number(p.get('t') || 0);
        const l = Number(p.get('l') || 0);
        setTimeout(() => openReader(ch ? { chapterId: ch, topicIdx: t, lineIdx: l } : undefined), 350);
      }
    } catch (_) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { loadDataPacks(); checkAutoResumeFromUrl(); });
  } else {
    loadDataPacks();
    checkAutoResumeFromUrl();
  }
})();
