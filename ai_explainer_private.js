/* PYQZero & NCERTZero — Private Personal AI Explainer (NOT for public release)
 * Minimal, monochrome, zero-emoji editorial UI.
 * Shares API key & model config across PYQZero and NCERTZero (BioScope, ChemScope, PhyScope).
 * Updated for Gemini 3.5 / 3.6 API (removed deprecated temperature parameter & retired 2.5-flash default).
 */
(function () {
  'use strict';

  const CFG_KEY = 'pyqzero_private_ai_cfg_v1';
  // Shared API on/off toggle with the reader. Default OFF: offline answers only, no API calls, no key nagging.
  function isApiEnabled() {
    try { return localStorage.getItem('nz_api_enabled_v1') === '1'; } catch (_) { return false; }
  }
  const DEPRECATED_GEMINI = new Set(['gemini-2.0-flash', 'gemini-1.5-pro', 'gemini-1.5-flash']);
  const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash-lite';

  const MODELS = {
    gemini: [
      { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite (Fastest)' },
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Balanced)' },
      { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (Preview)' }
    ],
    openai: [
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini' },
      { id: 'gpt-4o', label: 'GPT-4o' },
      { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini' },
      { id: 'gpt-4.1', label: 'GPT-4.1' },
      { id: 'o3-mini', label: 'o3-mini' }
    ]
  };

  function loadCfg() {
    try {
      const raw = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
      const provider = raw.provider === 'openai' ? 'openai' : 'gemini';
      let model = raw.model || (provider === 'gemini' ? DEFAULT_GEMINI_MODEL : 'gpt-4o-mini');
      let customModel = (raw.customModel || '').trim();
      // Auto-migrate retired Gemini models to reliable default while allowing valid active Gemini models
      const validGeminiIds = new Set(MODELS.gemini.map(m => m.id));
      if (provider === 'gemini' && (DEPRECATED_GEMINI.has(model) || !validGeminiIds.has(model))) {
        model = DEFAULT_GEMINI_MODEL;
      }
      // Guard against accidental non-model words like "Pro" saved in customModel
      if (customModel && /^[a-zA-Z]{1,6}$/.test(customModel)) {
        customModel = '';
      }
      return {
        provider,
        model,
        customModel,
        apiKey: raw.apiKey || '',
        baseUrl: raw.baseUrl || 'https://api.openai.com/v1/chat/completions'
      };
    } catch (_) {
      return {
        provider: 'gemini',
        model: DEFAULT_GEMINI_MODEL,
        customModel: '',
        apiKey: '',
        baseUrl: 'https://api.openai.com/v1/chat/completions'
      };
    }
  }

  function saveCfg(c) {
    localStorage.setItem(CFG_KEY, JSON.stringify(c));
  }

  function activeModelId(c) {
    return (c.customModel || '').trim() || c.model;
  }

  function isNcertPage() {
    return /\/ncert\//i.test(location.pathname) || /bioscope|chemscope|physcope/i.test(document.title || '');
  }

  function getCurrentContext() {
    // 1. PYQZero active question
    try {
      if (typeof getActiveDeck === 'function' && typeof state !== 'undefined') {
        const deck = getActiveDeck();
        if (Array.isArray(deck) && deck.length && deck[state.currentIndex]) {
          const q = deck[state.currentIndex];
          const labels = ['A', 'B', 'C', 'D'];
          const optsText = Array.isArray(q.opts)
            ? q.opts.map((o, i) => `(${labels[i]}) ${o}`).join('\n')
            : '';
          const ansText = q.type === 'mcq' && Array.isArray(q.opts)
            ? `Option ${labels[q.ans]}: ${q.opts[q.ans] || ''}`
            : String(q.ans ?? '');
          return {
            id: q.id,
            label: `${q.subject} • ${q.chapter} (${q.tag || q.exam})`,
            text: [
              `Exam: ${q.exam} | Subject: ${q.subject} | Class: ${q.cls} | Chapter: ${q.chapter} | Source: ${q.tag || q.year || ''}`,
              `Question: ${q.q || ''}`,
              optsText ? `Options:\n${optsText}` : '',
              `Verified Answer: ${ansText}`,
              q.sol ? `Existing Solution: ${q.sol}` : ''
            ].filter(Boolean).join('\n\n')
          };
        }
      }
    } catch (_) {}

    // 1.5. Active BioScope Line-by-Line Reader context (exact chapter, topic, and line!)
    try {
      const lbl = window.__NCERT_ACTIVE_LBL__;
      if (lbl && lbl.open && lbl.line) {
        return {
          id: `lbl::${lbl.chId}::${lbl.topicCode}::${lbl.lineIdx}`,
          label: `BioScope LBL • ${lbl.topicCode} ${lbl.topicTitle} (Line ${lbl.lineIdx + 1}/${lbl.totalLines})`,
          lbl: lbl,
          text: [
            `Class ${lbl.cls} Chapter ${lbl.chNum}: ${lbl.chTitle}`,
            `Topic: ${lbl.topicCode} ${lbl.topicTitle}`,
            `Active NCERT Line (${lbl.lineIdx + 1}/${lbl.totalLines}): "${lbl.line}"`,
            lbl.meta && lbl.meta.p ? `PYQ Tag: ${lbl.meta.p}` : '',
            lbl.meta && lbl.meta.n ? `Exam Note: ${lbl.meta.n}` : ''
          ].filter(Boolean).join('\n')
        };
      }
    } catch (_) {}

    // 2. NCERTZero (BioScope / ChemScope / PhyScope) active page context
    const pageTitle = document.title || 'NCERTZero';
    const heading = document.querySelector('h1, h2')?.textContent?.trim() || '';
    const mainEl = document.querySelector('main') || document.body;
    const snippet = (mainEl?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 1200);
    return {
      id: `${location.pathname}::${heading}`,
      label: heading ? `${pageTitle.split('—')[0].trim()} • ${heading}` : pageTitle,
      text: `App Page: ${pageTitle}\nCurrent Section: ${heading || 'Home'}\nVisible Content Snippet:\n${snippet}`
    };
  }

  const SYSTEM_PROMPT = [
    'You are a concise, precise JEE/NEET academic tutor.',
    'Explain clearly with logical step-by-step derivations, NCERT terminology (for Biology/Chemistry), and dimensional/unit checks (for Physics/Chemistry).',
    'Format all math equations, symbols, and chemical formulas in LaTeX using $...$ for inline and $$...$$ for display math.',
    'Keep formatting minimal and clean: short paragraphs, numbered steps, or **bold** key terms. Do NOT use emojis.',
    'If the verified answer differs from a naive assumption, check the math carefully and be transparent.'
  ].join(' ');

  let cfg = loadCfg();
  saveCfg(cfg); // persist auto-migration cleanly
  let chatHistory = [];
  let lastCtxId = null;
  let isBusy = false;
  let settingsOpen = false;
  let initialized = false;

  const ICON = {
    ai: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8L19 17z"/></svg>`,
    settings: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    close: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>`,
    send: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`,
    copy: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`
  };

  function escHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function toCleanCopyText(raw) {
    let s = String(raw || '');
    // Strip markdown headings & bold/italic markers
    s = s.replace(/^#{1,6}\s*/gm, '');
    s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '$1');
    s = s.replace(/\*\*([^*]+)\*\*/g, '$1');
    s = s.replace(/^\s*[-*]\s+/gm, '• ');
    // Remove display/inline math delimiters after converting common LaTeX
    s = s.replace(/\\text\{([^}]*)\}/g, '$1');
    s = s.replace(/\\mathbf\{([^}]*)\}/g, '$1');
    s = s.replace(/\\mathrm\{([^}]*)\}/g, '$1');
    s = s.replace(/\\vec\{([^}]*)\}/g, '$1');
    // Convert simple fractions \frac{a}{b} -> (a)/(b) (2 passes for nested)
    for (let i = 0; i < 2; i++) {
      s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)');
    }
    s = s.replace(/\\sqrt\{([^{}]*)\}/g, '√($1)');
    const map = [
      ['\\implies', '⇒'], ['\\Rightarrow', '⇒'], ['\\rightarrow', '→'], ['\\to', '→'],
      ['\\equiv', '≡'], ['\\approx', '≈'], ['\\neq', '≠'], ['\\leq', '≤'], ['\\geq', '≥'],
      ['\\times', '×'], ['\\cdot', '·'], ['\\pm', '±'], ['\\mp', '∓'], ['\\infty', '∞'],
      ['\\propto', '∝'], ['\\degree', '°'], ['\\circ', '°'],
      ['\\langle', '⟨'], ['\\rangle', '⟩'],
      ['\\alpha', 'α'], ['\\beta', 'β'], ['\\gamma', 'γ'], ['\\delta', 'δ'], ['\\Delta', 'Δ'],
      ['\\theta', 'θ'], ['\\lambda', 'λ'], ['\\mu', 'μ'], ['\\nu', 'ν'], ['\\pi', 'π'],
      ['\\sigma', 'σ'], ['\\omega', 'ω'], ['\\Omega', 'Ω'], ['\\phi', 'φ'], ['\\rho', 'ρ'],
      ['\\epsilon', 'ε'], ['\\eta', 'η'], ['\\tau', 'τ'],
      ['\\left', ''], ['\\right', ''], ['\\,', ' '], ['\\;', ' '], ['\\quad', '  '],
      ['\\{', '{'], ['\\}', '}']
    ];
    for (const [k, v] of map) s = s.split(k).join(v);
    s = s.replace(/\$\$/g, '').replace(/\$/g, '');
    s = s.replace(/_\{([^{}]*)\}/g, '$1').replace(/\^\{([^{}]*)\}/g, '^$1');
    // Collapse excess blank lines
    s = s.replace(/\n{3,}/g, '\n\n').trim();
    return s;
  }

  function renderLatexExpr(expr) {
    let s = String(expr || '').trim();
    if (!s) return '';

    // Strip sizing & spacing commands
    s = s.replace(/\\(?:left|right|big|Big|bigg|Bigg)\b/g, '');
    s = s.replace(/\\(?:displaystyle|textstyle|scriptstyle)\b/g, '');
    s = s.replace(/\\quad\b/g, '  ').replace(/\\qquad\b/g, '    ');
    s = s.replace(/\\[,;:!]/g, ' ').replace(/\\ /g, ' ');

    // Escape HTML entities first
    s = escHtml(s);

    // Helper to extract balanced {...} argument starting at index
    function readGroup(str, pos) {
      while (pos < str.length && str[pos] === ' ') pos++;
      if (pos >= str.length) return ['', pos];
      if (str[pos] !== '{') {
        // Single token or \command
        if (str[pos] === '\\') {
          const m = str.slice(pos).match(/^\\[A-Za-z]+/);
          if (m) return [m[0], pos + m[0].length];
        }
        return [str[pos], pos + 1];
      }
      let depth = 0, i = pos;
      for (; i < str.length; i++) {
        if (str[i] === '{') depth++;
        else if (str[i] === '}') {
          depth--;
          if (depth === 0) return [str.slice(pos + 1, i), i + 1];
        }
      }
      return [str.slice(pos + 1), str.length];
    }

    // Replace \frac{a}{b}, \dfrac{a}{b}, \tfrac{a}{b}
    function replaceFracs(str) {
      let out = '', i = 0;
      while (i < str.length) {
        const m = str.slice(i).match(/^\\(?:d|t)?frac\b/);
        if (m) {
          const [num, p1] = readGroup(str, i + m[0].length);
          const [den, p2] = readGroup(str, p1);
          out += `<span class="pz-ai-frac"><span class="pz-ai-frac-num">${replaceFracs(num)}</span><span class="pz-ai-frac-den">${replaceFracs(den)}</span></span>`;
          i = p2;
        } else {
          out += str[i++];
        }
      }
      return out;
    }
    s = replaceFracs(s);

    // Replace \sqrt[n]{x} and \sqrt{x}
    s = s.replace(/\\sqrt\[([^\]]+)\]/g, (_, n) => `<sup class="pz-ai-root-idx">${n}</sup>\\sqrt`);
    function replaceSqrt(str) {
      let out = '', i = 0;
      while (i < str.length) {
        if (str.startsWith('\\sqrt', i) && !/[A-Za-z]/.test(str[i + 5] || '')) {
          const [inner, p1] = readGroup(str, i + 5);
          out += `<span class="pz-ai-sqrt">√<span class="pz-ai-sqrt-rad">${replaceSqrt(inner)}</span></span>`;
          i = p1;
        } else {
          out += str[i++];
        }
      }
      return out;
    }
    s = replaceSqrt(s);

    // Replace \text{...}, \mathrm{...}, \mathbf{...}, \textbf{...}, \textit{...}, \ce{...}, \vec{...}, \hat{...}, \bar{...}, \overline{...}
    function replaceWrappers(str) {
      const cmds = [
        ['\\text', (x) => `<span class="pz-ai-rm">${x}</span>`],
        ['\\mathrm', (x) => `<span class="pz-ai-rm">${x}</span>`],
        ['\\operatorname', (x) => `<span class="pz-ai-rm">${x}</span>`],
        ['\\mathbf', (x) => `<strong>${x}</strong>`],
        ['\\textbf', (x) => `<strong>${x}</strong>`],
        ['\\boldsymbol', (x) => `<strong>${x}</strong>`],
        ['\\textit', (x) => `<em>${x}</em>`],
        ['\\ce', (x) => `<span class="pz-ai-rm">${x.replace(/([A-Za-z\)])(\d+)/g, '$1<sub>$2</sub>')}</span>`],
        ['\\vec', (x) => `<span class="pz-ai-vec">${x}</span>`],
        ['\\hat', (x) => `${x}̂`],
        ['\\bar', (x) => `<span class="pz-ai-bar">${x}</span>`],
        ['\\overline', (x) => `<span class="pz-ai-bar">${x}</span>`],
        ['\\dot', (x) => `${x}̇`]
      ];
      let cur = str;
      for (let pass = 0; pass < 3; pass++) {
        let changed = false;
        for (const [cmd, fn] of cmds) {
          let out = '', i = 0;
          while (i < cur.length) {
            if (cur.startsWith(cmd, i) && !/[A-Za-z]/.test(cur[i + cmd.length] || '')) {
              const [inner, p1] = readGroup(cur, i + cmd.length);
              out += fn(inner);
              i = p1;
              changed = true;
            } else {
              out += cur[i++];
            }
          }
          cur = out;
        }
        if (!changed) break;
      }
      return cur;
    }
    s = replaceWrappers(s);

    // Symbol replacements (longest commands first)
    const symMap = [
      ['\\rightleftharpoons', '⇌'], ['\\Longleftrightarrow', '⟺'], ['\\Leftrightarrow', '⇔'],
      ['\\longrightarrow', '⟶'], ['\\longleftarrow', '⟵'], ['\\leftrightarrow', '↔'],
      ['\\Rightarrow', '⇒'], ['\\Leftarrow', '⇐'], ['\\implies', '⇒'], ['\\iff', '⇔'],
      ['\\rightarrow', '→'], ['\\leftarrow', '←'], ['\\uparrow', '↑'], ['\\downarrow', '↓'], ['\\to', '→'],
      ['\\varepsilon', 'ε'], ['\\vartheta', 'ϑ'], ['\\varphi', 'φ'], ['\\varrho', 'ρ'],
      ['\\epsilon', 'ε'], ['\\Upsilon', 'Υ'], ['\\upsilon', 'υ'], ['\\omicron', 'ο'],
      ['\\Lambda', 'Λ'], ['\\lambda', 'λ'], ['\\Sigma', 'Σ'], ['\\sigma', 'σ'],
      ['\\Omega', 'Ω'], ['\\omega', 'ω'], ['\\Delta', 'Δ'], ['\\delta', 'δ'],
      ['\\Gamma', 'Γ'], ['\\gamma', 'γ'], ['\\Theta', 'Θ'], ['\\theta', 'θ'],
      ['\\Alpha', 'Α'], ['\\alpha', 'α'], ['\\Beta', 'Β'], ['\\beta', 'β'],
      ['\\Kappa', 'Κ'], ['\\kappa', 'κ'], ['\\Zeta', 'Ζ'], ['\\zeta', 'ζ'],
      ['\\Phi', 'Φ'], ['\\phi', 'φ'], ['\\Psi', 'Ψ'], ['\\psi', 'ψ'],
      ['\\Rho', 'Ρ'], ['\\rho', 'ρ'], ['\\Tau', 'Τ'], ['\\tau', 'τ'],
      ['\\Eta', 'Η'], ['\\eta', 'η'], ['\\Chi', 'Χ'], ['\\chi', 'χ'],
      ['\\Pi', 'Π'], ['\\pi', 'π'], ['\\Mu', 'Μ'], ['\\mu', 'μ'], ['\\Nu', 'Ν'], ['\\nu', 'ν'], ['\\Xi', 'Ξ'], ['\\xi', 'ξ'],
      ['\\degree', '°'], ['\\circ', '°'], ['\\infty', '∞'], ['\\propto', '∝'],
      ['\\approx', '≈'], ['\\equiv', '≡'], ['\\simeq', '≃'], ['\\cong', '≅'], ['\\sim', '~'],
      ['\\neq', '≠'], ['\\ne', '≠'], ['\\leq', '≤'], ['\\le', '≤'], ['\\geq', '≥'], ['\\ge', '≥'],
      ['\\ll', '≪'], ['\\gg', '≫'], ['\\times', '×'], ['\\cdot', '·'], ['\\div', '÷'],
      ['\\pm', '±'], ['\\mp', '∓'], ['\\partial', '∂'], ['\\nabla', '∇'],
      ['\\int', '∫'], ['\\oint', '∮'], ['\\sum', '∑'], ['\\prod', '∏'],
      ['\\forall', '∀'], ['\\exists', '∃'], ['\\in', '∈'], ['\\notin', '∉'],
      ['\\subset', '⊂'], ['\\subseteq', '⊆'], ['\\cup', '∪'], ['\\cap', '∩'],
      ['\\perp', '⊥'], ['\\parallel', '∥'], ['\\angle', '∠'], ['\\triangle', '△'],
      ['\\therefore', '∴'], ['\\because', '∵'], ['\\cdots', '⋯'], ['\\ldots', '…'], ['\\dots', '…'],
      ['\\langle', '⟨'], ['\\rangle', '⟩'], ['\\prime', '′'], ['\\hbar', 'ℏ'], ['\\AA', 'Å'],
      ['\\sin', 'sin'], ['\\cos', 'cos'], ['\\tan', 'tan'], ['\\cot', 'cot'], ['\\sec', 'sec'], ['\\csc', 'csc'],
      ['\\log', 'log'], ['\\ln', 'ln'], ['\\exp', 'exp'], ['\\lim', 'lim'], ['\\max', 'max'], ['\\min', 'min'],
      ['\\%', '%'], ['\\$', '$'], ['\\{', '{'], ['\\}', '}'], ['\\_', '_']
    ];
    for (const [k, v] of symMap) {
      const isWord = /^\\[A-Za-z]+$/.test(k);
      if (isWord) {
        s = s.replace(new RegExp(k.replace('\\', '\\\\') + '(?![A-Za-z])', 'g'), v);
      } else {
        s = s.split(k).join(v);
      }
    }

    // Superscripts & Subscripts (handle _{...}, ^{...}, _x, ^x — multi-pass for nested)
    function replaceSupSub(str) {
      let out = '', i = 0;
      while (i < str.length) {
        const ch = str[i];
        if (ch === '^' || ch === '_') {
          const tag = ch === '^' ? 'sup' : 'sub';
          const [arg, nextPos] = readGroup(str, i + 1);
          if (arg) {
            out += `<${tag}>${replaceSupSub(arg)}</${tag}>`;
            i = nextPos;
            continue;
          }
        }
        out += str[i++];
      }
      return out;
    }
    s = replaceSupSub(s);

    // Clean any leftover stray braces or backslashes
    s = s.replace(/[{}]/g, '');
    s = s.replace(/\s-\s/g, ' − ');
    return s;
  }

  function formatInlineMdAndMath(line) {
    // 1. Protect inline code `...`
    const tokens = [];
    const stash = (html) => {
      const id = `\u0000TOK${tokens.length}\u0000`;
      tokens.push(html);
      return id;
    };

    let s = String(line || '');
    s = s.replace(/`([^`\n]+)`/g, (_, code) => stash(`<code class="pz-ai-code">${escHtml(code)}</code>`));

    // 2. Display math $$...$$ or \[...\] inside a line
    s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => stash(`<div class="pz-ai-eq math-scroll">${renderLatexExpr(expr)}</div>`));
    s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_, expr) => stash(`<div class="pz-ai-eq math-scroll">${renderLatexExpr(expr)}</div>`));

    // 3. Inline math $...$ or \(...\)
    s = s.replace(/\$([^$\n]+?)\$/g, (_, expr) => stash(`<span class="pz-ai-math">${renderLatexExpr(expr)}</span>`));
    s = s.replace(/\\\((.+?)\\\)/g, (_, expr) => stash(`<span class="pz-ai-math">${renderLatexExpr(expr)}</span>`));

    // 4. Escape remaining plain text
    s = escHtml(s);

    // 5. Bold, italic, strikethrough
    s = s.replace(/\*\*\*([^*]+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    s = s.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\n]+?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');

    // 6. Restore stashed HTML tokens
    s = s.replace(/\u0000TOK(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] || '');
    return s;
  }

  function safeRenderMath(rawText) {
    if (typeof formatMathText === 'function' && typeof renderMathInElement === 'function') {
      return formatMathText(String(rawText || ''));
    }

    let text = String(rawText || '').replace(/\r\n/g, '\n');

    // Stash multi-line display math blocks $$...$$ and \[...\] before line splitting
    const blocks = [];
    const stashBlock = (html) => {
      const id = `\u0000BLK${blocks.length}\u0000`;
      blocks.push(html);
      return `\n${id}\n`;
    };
    text = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, _lang, code) =>
      stashBlock(`<pre class="pz-ai-pre"><code>${escHtml(code.trimEnd())}</code></pre>`)
    );
    text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) =>
      stashBlock(`<div class="pz-ai-eq math-scroll">${renderLatexExpr(expr)}</div>`)
    );
    text = text.replace(/\\\[([\s\S]+?)\\\]/g, (_, expr) =>
      stashBlock(`<div class="pz-ai-eq math-scroll">${renderLatexExpr(expr)}</div>`)
    );

    const lines = text.split('\n');
    const out = [];
    let listType = null; // 'ul' | 'ol'

    const closeList = () => {
      if (listType) {
        out.push(`</${listType}>`);
        listType = null;
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const trimmed = raw.trim();

      if (!trimmed) {
        closeList();
        continue;
      }

      // Stashed block placeholder
      const blkMatch = trimmed.match(/^\u0000BLK(\d+)\u0000$/);
      if (blkMatch) {
        closeList();
        out.push(blocks[Number(blkMatch[1])] || '');
        continue;
      }

      // Horizontal rule
      if (/^([-*_]){3,}$/.test(trimmed)) {
        closeList();
        out.push('<hr class="pz-ai-hr">');
        continue;
      }

      // Markdown table detection
      if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
        closeList();
        const parseCells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => formatInlineMdAndMath(c.trim()));
        const headers = parseCells(trimmed);
        i++; // skip separator line
        const rows = [];
        while (i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
          i++;
          rows.push(parseCells(lines[i]));
        }
        out.push(
          `<div class="pz-ai-table-wrap"><table class="pz-ai-table"><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
        );
        continue;
      }

      // Headings
      const hMatch = trimmed.match(/^#{1,6}\s+(.+)$/);
      if (hMatch) {
        closeList();
        out.push(`<div class="pz-ai-h">${formatInlineMdAndMath(hMatch[1])}</div>`);
        continue;
      }

      // Unordered list (* , - , • )
      const ulMatch = trimmed.match(/^(?:[-*•])\s+(.+)$/);
      if (ulMatch) {
        if (listType !== 'ul') {
          closeList();
          out.push('<ul class="pz-ai-list pz-ai-ul">');
          listType = 'ul';
        }
        out.push(`<li>${formatInlineMdAndMath(ulMatch[1])}</li>`);
        continue;
      }

      // Ordered list (1. , 2) )
      const olMatch = trimmed.match(/^(\d+)[.)]\s+(.+)$/);
      if (olMatch) {
        if (listType !== 'ol') {
          closeList();
          out.push('<ol class="pz-ai-list pz-ai-ol">');
          listType = 'ol';
        }
        out.push(`<li>${formatInlineMdAndMath(olMatch[2])}</li>`);
        continue;
      }

      // Normal paragraph line
      closeList();
      out.push(`<p class="pz-ai-p">${formatInlineMdAndMath(trimmed)}</p>`);
    }

    closeList();
    return out.join('');
  }

  function applyKatex(el) {
    if (!el || typeof renderMathInElement !== 'function') return;
    try {
      renderMathInElement(el, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '\\[', right: '\\]', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false
      });
    } catch (_) {}
  }

  function detectDark() {
    const cl = document.documentElement.classList;
    if (cl.contains('dark')) return true;
    const bg = getComputedStyle(document.body).backgroundColor || '';
    const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (m) {
      const lum = 0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3];
      return lum < 120;
    }
    return false;
  }

  function applyThemeVars() {
    const dr = document.getElementById('pzAiDrawer');
    if (!dr) return;
    const dark = detectDark();
    dr.dataset.theme = dark ? 'dark' : 'light';
  }

  function ensureUI() {
    if (initialized) return;
    initialized = true;

    const style = document.createElement('style');
    style.textContent = `
      #pzAiOverlay {
        position: fixed; inset: 0; z-index: 9998;
        background: rgba(0,0,0,0.32); backdrop-filter: blur(2px);
      }
      #pzAiOverlay.hidden { display: none; }
      #pzAiDrawer {
        --ai-bg: #ffffff; --ai-sub: #f4f4f5; --ai-text: #18181b;
        --ai-muted: #71717a; --ai-border: #e4e4e7; --ai-inv-bg: #18181b; --ai-inv-text: #ffffff;
        position: fixed; top: 0; right: 0; bottom: 0; z-index: 9999;
        width: 100%; max-width: 430px; height: 100%; height: 100dvh; max-height: 100dvh;
        overflow: hidden; display: flex; flex-direction: column;
        background: var(--ai-bg); color: var(--ai-text);
        border-left: 1px solid var(--ai-border);
        box-shadow: -10px 0 36px rgba(0,0,0,0.16);
        font-family: Inter, system-ui, -apple-system, sans-serif;
        transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
      }
      #pzAiDrawer[data-theme="dark"] {
        --ai-bg: #0f172a; --ai-sub: #1e293b; --ai-text: #f1f5f9;
        --ai-muted: #94a3b8; --ai-border: #334155; --ai-inv-bg: #f1f5f9; --ai-inv-text: #0f172a;
      }
      #pzAiDrawer.pz-closed { transform: translateX(100%); pointer-events: none; }
      .pz-ai-hdr {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 12px 16px; border-bottom: 1px solid var(--ai-border); flex-shrink: 0;
      }
      .pz-ai-iconbtn {
        background: transparent; border: none; color: var(--ai-muted);
        padding: 7px; border-radius: 8px; cursor: pointer; display: inline-flex;
      }
      .pz-ai-iconbtn:hover { background: var(--ai-sub); color: var(--ai-text); }
      .pz-ai-panel {
        padding: 14px 16px; border-bottom: 1px solid var(--ai-border);
        background: var(--ai-sub); font-size: 12px; display: flex; flex-direction: column; gap: 10px;
        flex-shrink: 0; max-height: 55dvh; overflow-y: auto; -webkit-overflow-scrolling: touch;
      }
      .pz-ai-panel.hidden { display: none; }
      .pz-ai-input, .pz-ai-select {
        width: 100%; box-sizing: border-box; padding: 8px 10px; border-radius: 8px;
        border: 1px solid var(--ai-border); background: var(--ai-bg); color: var(--ai-text);
        font-size: 12px; font-family: ui-monospace, SFMono-Regular, monospace; outline: none;
      }
      .pz-ai-prov-row {
        display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 3px;
        border-radius: 8px; background: var(--ai-bg); border: 1px solid var(--ai-border);
      }
      .pz-ai-prov-btn {
        padding: 6px; border-radius: 6px; border: none; font-size: 11.5px; font-weight: 600;
        background: transparent; color: var(--ai-muted); cursor: pointer;
      }
      .pz-ai-prov-btn.active { background: var(--ai-inv-bg); color: var(--ai-inv-text); }
      .pz-ai-btn-primary {
        flex: 1; padding: 8px 12px; border-radius: 8px; border: none;
        background: var(--ai-inv-bg); color: var(--ai-inv-text);
        font-size: 12px; font-weight: 600; cursor: pointer;
      }
      .pz-ai-btn-ghost {
        padding: 8px 12px; border-radius: 8px; border: 1px solid var(--ai-border);
        background: transparent; color: var(--ai-muted); font-size: 12px; font-weight: 500; cursor: pointer;
      }
      .pz-ai-ctx {
        padding: 8px 16px; border-bottom: 1px solid var(--ai-border);
        font-size: 11px; color: var(--ai-muted); display: flex; justify-content: space-between; gap: 8px;
        flex-shrink: 0;
      }
      .pz-ai-feed {
        flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: hidden;
        -webkit-overflow-scrolling: touch; overscroll-behavior: contain; touch-action: pan-y;
        padding: 14px 16px; display: flex; flex-direction: column; gap: 10px;
        scrollbar-width: thin; scrollbar-color: rgba(113,113,122,0.45) transparent;
      }
      .pz-ai-feed::-webkit-scrollbar { width: 5px; }
      .pz-ai-feed::-webkit-scrollbar-thumb { background: rgba(113,113,122,0.45); border-radius: 999px; }
      .pz-ai-msg-user {
        flex-shrink: 0; align-self: flex-end; max-width: 88%; padding: 9px 13px; border-radius: 12px;
        background: var(--ai-inv-bg); color: var(--ai-inv-text); font-size: 12.5px; line-height: 1.5;
        word-wrap: break-word; overflow-wrap: anywhere;
      }
      .pz-ai-msg-ai {
        flex-shrink: 0; width: 100%; box-sizing: border-box;
        padding: 12px 14px; border-radius: 12px; background: var(--ai-sub);
        font-size: 13px; line-height: 1.6;
      }
      .pz-ai-msg-ai .math-scroll {
        overflow-x: auto; max-width: 100%; -webkit-overflow-scrolling: touch;
      }
      .pz-ai-msg-err {
        flex-shrink: 0; padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(225,29,72,0.45);
        background: rgba(225,29,72,0.08); color: #be123c; font-size: 12px; line-height: 1.5;
        word-wrap: break-word; overflow-wrap: anywhere;
      }
      #pzAiDrawer[data-theme="dark"] .pz-ai-msg-err { color: #fda4af; }
      .pz-ai-chips {
        padding: 8px 16px 4px; border-top: 1px solid var(--ai-border);
        display: flex; gap: 6px; overflow-x: auto; flex-shrink: 0;
      }
      .pz-ai-chip {
        padding: 5px 10px; border-radius: 7px; border: 1px solid var(--ai-border);
        background: var(--ai-sub); color: var(--ai-text); font-size: 11px; font-weight: 500;
        cursor: pointer; white-space: nowrap; flex-shrink: 0;
      }
      .pz-ai-form {
        padding: 6px 16px 14px; display: flex; align-items: flex-end; gap: 8px; flex-shrink: 0;
      }
      .pz-ai-textarea {
        flex: 1; resize: none; max-height: 96px; padding: 9px 12px; border-radius: 10px;
        border: 1px solid var(--ai-border); background: var(--ai-sub); color: var(--ai-text);
        font-size: 12.5px; line-height: 1.45; outline: none; font-family: inherit;
      }
      .pz-ai-send {
        width: 36px; height: 36px; border-radius: 10px; border: none; flex-shrink: 0;
        background: var(--ai-inv-bg); color: var(--ai-inv-text);
        display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
      }
      .pz-ai-send:disabled { opacity: 0.4; cursor: default; }
      #pzAiFab {
        position: fixed; right: 16px; bottom: 76px; z-index: 9990;
        display: inline-flex; align-items: center; gap: 6px;
        padding: 9px 13px; border-radius: 999px;
        background: #18181b; color: #ffffff; border: 1px solid rgba(255,255,255,0.16);
        box-shadow: 0 6px 20px rgba(0,0,0,0.22);
        font-size: 12px; font-weight: 600; cursor: pointer;
        font-family: Inter, system-ui, -apple-system, sans-serif;
      }
      #pzAiFab:hover { opacity: 0.92; }
      .pz-ai-h { font-weight: 700; margin: 10px 0 4px; font-size: 13.5px; color: var(--ai-text); letter-spacing: -0.01em; }
      .pz-ai-h:first-child { margin-top: 0; }
      .pz-ai-p { margin: 0 0 7px; line-height: 1.62; }
      .pz-ai-p:last-child { margin-bottom: 0; }
      .pz-ai-list { margin: 4px 0 8px; padding-left: 18px; }
      .pz-ai-list:last-child { margin-bottom: 0; }
      .pz-ai-ul { list-style-type: disc; }
      .pz-ai-ol { list-style-type: decimal; }
      .pz-ai-list li { margin: 4px 0; line-height: 1.58; padding-left: 2px; }
      .pz-ai-list li::marker { color: var(--ai-muted); font-weight: 600; }
      .pz-ai-math {
        font-family: "Cambria Math", "STIX Two Math", "Times New Roman", Georgia, serif;
        font-style: italic; font-size: 1.04em; letter-spacing: 0.01em;
      }
      .pz-ai-math sub, .pz-ai-math sup, .pz-ai-eq sub, .pz-ai-eq sup {
        font-style: normal; font-size: 0.74em; line-height: 0; position: relative; vertical-align: baseline;
      }
      .pz-ai-math sup, .pz-ai-eq sup { top: -0.45em; }
      .pz-ai-math sub, .pz-ai-eq sub { bottom: -0.22em; }
      .pz-ai-rm { font-style: normal; font-family: Inter, system-ui, -apple-system, sans-serif; font-size: 0.94em; }
      .pz-ai-eq {
        margin: 8px 0; padding: 9px 12px; border-radius: 9px;
        background: var(--ai-bg); border: 1px solid var(--ai-border);
        text-align: center; font-family: "Cambria Math", "STIX Two Math", "Times New Roman", Georgia, serif;
        font-size: 14.5px; line-height: 1.5; letter-spacing: 0.02em;
      }
      .pz-ai-frac {
        display: inline-flex; flex-direction: column; align-items: center;
        vertical-align: middle; margin: 0 2px; font-size: 0.88em; line-height: 1.15;
      }
      .pz-ai-frac-num { border-bottom: 1px solid currentColor; padding: 0 3px 1px; }
      .pz-ai-frac-den { padding: 1px 3px 0; }
      .pz-ai-sqrt { display: inline-flex; align-items: baseline; }
      .pz-ai-sqrt-rad { border-top: 1px solid currentColor; padding: 0 2px; margin-left: 1px; }
      .pz-ai-bar { text-decoration: overline; }
      .pz-ai-vec { position: relative; display: inline-block; }
      .pz-ai-vec::after { content: "→"; position: absolute; top: -0.62em; left: 50%; transform: translateX(-50%); font-size: 0.65em; font-style: normal; }
      .pz-ai-code {
        font-family: ui-monospace, SFMono-Regular, monospace; font-size: 11.5px;
        padding: 1px 5px; border-radius: 5px; background: var(--ai-bg); border: 1px solid var(--ai-border);
      }
      .pz-ai-pre {
        margin: 8px 0; padding: 10px 12px; border-radius: 8px; overflow-x: auto;
        background: var(--ai-bg); border: 1px solid var(--ai-border); font-size: 11.5px; line-height: 1.5;
      }
      .pz-ai-hr { border: none; border-top: 1px solid var(--ai-border); margin: 8px 0; }
      .pz-ai-table-wrap { overflow-x: auto; margin: 8px 0; }
      .pz-ai-table { width: 100%; border-collapse: collapse; font-size: 12px; }
      .pz-ai-table th, .pz-ai-table td { border: 1px solid var(--ai-border); padding: 5px 8px; text-align: left; }
      .pz-ai-table th { background: var(--ai-bg); font-weight: 600; }
    `;
    document.head.appendChild(style);

    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div id="pzAiOverlay" class="hidden"></div>
      <aside id="pzAiDrawer" class="pz-closed" aria-label="AI Explainer">
        <header class="pz-ai-hdr">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <span style="width:28px;height:28px;border-radius:8px;background:var(--ai-sub);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${ICON.ai}</span>
            <div style="min-width:0;">
              <div style="font-size:13.5px;font-weight:700;line-height:1.1;">AI Explainer</div>
              <div id="pzAiModelBadge" style="font-size:10px;font-family:monospace;color:var(--ai-muted);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:2px;flex-shrink:0;">
            <button id="pzAiClearBtn" type="button" title="Clear chat" class="pz-ai-iconbtn">${ICON.trash}</button>
            <button id="pzAiSettingsBtn" type="button" title="API Key & Model" class="pz-ai-iconbtn">${ICON.settings}</button>
            <button id="pzAiCloseBtn" type="button" title="Close" class="pz-ai-iconbtn">${ICON.close}</button>
          </div>
        </header>

        <div id="pzAiSettingsPanel" class="pz-ai-panel hidden">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:12px;">Model &amp; API Configuration</strong>
            <span style="font-size:10px;color:var(--ai-muted);">Shared locally</span>
          </div>
          <div class="pz-ai-prov-row">
            <button type="button" data-ai-provider="gemini" class="pz-ai-prov-btn">Google Gemini</button>
            <button type="button" data-ai-provider="openai" class="pz-ai-prov-btn">OpenAI / Custom</button>
          </div>
          <div>
            <div style="font-size:10.5px;color:var(--ai-muted);margin-bottom:4px;">Model</div>
            <select id="pzAiModelSelect" class="pz-ai-select"></select>
          </div>
          <div>
            <div style="font-size:10.5px;color:var(--ai-muted);margin-bottom:4px;">Custom Model ID (optional override)</div>
            <input id="pzAiCustomModel" type="text" placeholder="Leave blank to use dropdown above" class="pz-ai-input" />
          </div>
          <div id="pzAiBaseUrlWrap" style="display:none;">
            <div style="font-size:10.5px;color:var(--ai-muted);margin-bottom:4px;">Endpoint URL</div>
            <input id="pzAiBaseUrl" type="text" placeholder="https://api.openai.com/v1/chat/completions" class="pz-ai-input" />
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
              <span style="font-size:10.5px;color:var(--ai-muted);">API Key</span>
              <button id="pzAiToggleKeyVis" type="button" style="border:none;background:none;font-size:10px;font-weight:600;color:var(--ai-muted);cursor:pointer;">Show</button>
            </div>
            <input id="pzAiApiKey" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your API key" class="pz-ai-input" />
          </div>
          <div style="display:flex;gap:8px;padding-top:2px;">
            <button id="pzAiSaveCfgBtn" type="button" class="pz-ai-btn-primary">Save Settings</button>
            <button id="pzAiResetKeyBtn" type="button" class="pz-ai-btn-ghost">Clear Key</button>
          </div>
          <div id="pzAiCfgStatus" style="display:none;font-size:11px;font-weight:600;color:#10b981;"></div>
        </div>

        <div class="pz-ai-ctx">
          <span id="pzAiContextLabel" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Ready</span>
          <span style="font-family:monospace;font-size:10px;opacity:0.75;flex-shrink:0;">Private</span>
        </div>

        <div id="pzAiMessages" class="pz-ai-feed"></div>

        <div class="pz-ai-chips">
          <button type="button" data-ai-prompt="Explain this clearly step by step." class="pz-ai-chip">Step-by-step</button>
          <button type="button" data-ai-prompt="Give the fastest exam-hall shortcut or memory trick for this." class="pz-ai-chip">Shortcut</button>
          <button type="button" data-ai-prompt="Summarize the core NCERT concept and formula in 3 concise bullet points." class="pz-ai-chip">Core concept</button>
          <button type="button" data-ai-prompt="Briefly explain why the other options or common misconceptions are wrong." class="pz-ai-chip">Eliminate options</button>
        </div>

        <form id="pzAiForm" class="pz-ai-form">
          <textarea id="pzAiInput" rows="1" placeholder="Ask a follow-up doubt..." class="pz-ai-textarea"></textarea>
          <button id="pzAiSendBtn" type="submit" title="Send" class="pz-ai-send">${ICON.send}</button>
        </form>
      </aside>
    `;
    document.body.appendChild(wrap);

    document.getElementById('pzAiOverlay').addEventListener('click', closeDrawer);
    document.getElementById('pzAiCloseBtn').addEventListener('click', closeDrawer);
    document.getElementById('pzAiSettingsBtn').addEventListener('click', () => {
      settingsOpen = !settingsOpen;
      document.getElementById('pzAiSettingsPanel').classList.toggle('hidden', !settingsOpen);
    });
    document.getElementById('pzAiClearBtn').addEventListener('click', () => {
      chatHistory = [];
      renderMessages();
    });

    wrap.querySelectorAll('.pz-ai-prov-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        cfg.provider = btn.dataset.aiProvider;
        cfg.model = MODELS[cfg.provider][0].id;
        syncSettingsUI();
      });
    });

    document.getElementById('pzAiModelSelect').addEventListener('change', (e) => {
      cfg.model = e.target.value;
    });

    document.getElementById('pzAiToggleKeyVis').addEventListener('click', (e) => {
      const inp = document.getElementById('pzAiApiKey');
      const isPwd = inp.type === 'password';
      inp.type = isPwd ? 'text' : 'password';
      e.target.textContent = isPwd ? 'Hide' : 'Show';
    });

    document.getElementById('pzAiSaveCfgBtn').addEventListener('click', () => {
      cfg.model = document.getElementById('pzAiModelSelect').value;
      cfg.customModel = document.getElementById('pzAiCustomModel').value.trim();
      cfg.apiKey = document.getElementById('pzAiApiKey').value.trim();
      cfg.baseUrl = document.getElementById('pzAiBaseUrl').value.trim() || 'https://api.openai.com/v1/chat/completions';
      saveCfg(cfg);
      syncSettingsUI();
      const st = document.getElementById('pzAiCfgStatus');
      st.textContent = `Saved • Active: ${activeModelId(cfg)}`;
      st.style.display = 'block';
      setTimeout(() => { st.style.display = 'none'; }, 2400);
    });

    document.getElementById('pzAiResetKeyBtn').addEventListener('click', () => {
      cfg.apiKey = '';
      document.getElementById('pzAiApiKey').value = '';
      saveCfg(cfg);
      const st = document.getElementById('pzAiCfgStatus');
      st.textContent = 'API key cleared.';
      st.style.display = 'block';
      setTimeout(() => { st.style.display = 'none'; }, 2000);
    });

    wrap.querySelectorAll('.pz-ai-chip').forEach(btn => {
      btn.addEventListener('click', () => sendPrompt(btn.dataset.aiPrompt));
    });

    const inputEl = document.getElementById('pzAiInput');
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendPrompt(inputEl.value);
      }
    });
    document.getElementById('pzAiForm').addEventListener('submit', (e) => {
      e.preventDefault();
      sendPrompt(inputEl.value);
    });

    document.addEventListener('keydown', (e) => {
      if (e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        openDrawer();
      } else if (e.key === 'Escape') {
        const d = document.getElementById('pzAiDrawer');
        if (d && !d.classList.contains('pz-closed')) closeDrawer();
      }
    });

    applyThemeVars();
    syncSettingsUI();
    renderMessages();
  }

  function syncSettingsUI() {
    const badge = document.getElementById('pzAiModelBadge');
    if (badge) badge.textContent = `${cfg.provider === 'gemini' ? 'Gemini' : 'OpenAI'} · ${activeModelId(cfg)}`;
    document.querySelectorAll('.pz-ai-prov-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.aiProvider === cfg.provider);
    });
    const sel = document.getElementById('pzAiModelSelect');
    if (sel) sel.innerHTML = MODELS[cfg.provider].map(m => `<option value="${m.id}" ${m.id === cfg.model ? 'selected' : ''}>${m.label}</option>`).join('');
    const cm = document.getElementById('pzAiCustomModel');
    if (cm) cm.value = cfg.customModel || '';
    const ak = document.getElementById('pzAiApiKey');
    if (ak) ak.value = cfg.apiKey || '';
    const bu = document.getElementById('pzAiBaseUrl');
    if (bu) bu.value = cfg.baseUrl || 'https://api.openai.com/v1/chat/completions';
    const bw = document.getElementById('pzAiBaseUrlWrap');
    if (bw) bw.style.display = cfg.provider === 'openai' ? 'block' : 'none';
  }

  let activeTypeTimer = null;

  function stopTypewriter() {
    if (activeTypeTimer) {
      clearInterval(activeTypeTimer);
      activeTypeTimer = null;
    }
  }

  function renderMessages(opts = {}) {
    stopTypewriter();
    const box = document.getElementById('pzAiMessages');
    if (!box) return;
    if (!chatHistory.length) {
      box.innerHTML = `<div class="pz-ai-msg-ai" style="color:var(--ai-muted);font-size:12px;">${cfg.apiKey ? 'Pick a quick action below or type your doubt.' : 'Open the gear icon above, enter your API key, and tap Save Settings.'}</div>`;
      return;
    }

    const animateIdx = typeof opts.animateIdx === 'number' ? opts.animateIdx : -1;

    box.innerHTML = chatHistory.map((m, idx) => {
      if (m.role === 'user') return `<div class="pz-ai-msg-user" data-msg-idx="${idx}">${escHtml(m.text)}</div>`;
      if (m.role === 'error') return `<div class="pz-ai-msg-err" data-msg-idx="${idx}">${escHtml(m.text)}</div>`;
      const isAnim = idx === animateIdx && m.text && m.text !== 'Thinking...';
      return `
        <div class="pz-ai-msg-ai" data-msg-idx="${idx}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:10px;font-family:monospace;color:var(--ai-muted);gap:8px;">
            <span>${escHtml(m.model || activeModelId(cfg))}</span>
            <div style="display:inline-flex;align-items:center;gap:10px;">
              ${isAnim ? `<button type="button" data-ai-skip="${idx}" style="background:none;border:none;color:var(--ai-accent,#0d9488);font-weight:700;cursor:pointer;font-size:10.5px;">Skip ⏭</button>` : ''}
              <button type="button" data-ai-copy="${idx}" style="display:inline-flex;align-items:center;gap:4px;background:none;border:none;color:inherit;cursor:pointer;">${ICON.copy}<span>Copy</span></button>
            </div>
          </div>
          <div class="math-scroll" data-ai-body="${idx}">${isAnim ? '<span class="pz-ai-cursor" style="opacity:0.7;">▍</span>' : safeRenderMath(m.text)}</div>
        </div>`;
    }).join('');

    box.querySelectorAll('[data-ai-copy]').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = chatHistory[Number(btn.dataset.aiCopy)];
        if (item && navigator.clipboard) {
          navigator.clipboard.writeText(toCleanCopyText(item.text)).catch(() => {});
          btn.querySelector('span').textContent = 'Copied';
          setTimeout(() => { btn.querySelector('span').textContent = 'Copy'; }, 1300);
        }
      });
    });

    // Never yank user to bottom of a long answer: scroll gently only to the START of the latest user question when requested
    if (opts.scrollToLatestStart) {
      const targetIdx = Math.max(0, (animateIdx >= 0 ? animateIdx - 1 : chatHistory.length - 2));
      const anchorEl = box.querySelector(`[data-msg-idx="${targetIdx}"]`);
      requestAnimationFrame(() => {
        if (anchorEl && typeof anchorEl.offsetTop === 'number') {
          box.scrollTop = Math.max(0, anchorEl.offsetTop - 10);
        }
      });
    }

    if (animateIdx >= 0 && chatHistory[animateIdx] && chatHistory[animateIdx].text && chatHistory[animateIdx].text !== 'Thinking...') {
      const fullText = String(chatHistory[animateIdx].text);
      const bodyEl = box.querySelector(`[data-ai-body="${animateIdx}"]`);
      const skipBtn = box.querySelector(`[data-ai-skip="${animateIdx}"]`);
      if (bodyEl) {
        const tokens = fullText.match(/\S+\s*/g) || [fullText];
        const total = tokens.length;
        // Reading-speed cadence (PW AI style): 1-2 words per tick (~32-42ms), adaptive for long answers
        const wordsPerTick = total > 240 ? 3 : (total > 120 ? 2 : 1);
        const intervalMs = total > 240 ? 32 : 38;
        let cursor = 0;

        const finishTyping = () => {
          stopTypewriter();
          bodyEl.innerHTML = safeRenderMath(fullText);
          if (skipBtn) skipBtn.remove();
          applyKatex(bodyEl);
        };

        if (skipBtn) skipBtn.addEventListener('click', finishTyping);

        activeTypeTimer = setInterval(() => {
          cursor = Math.min(total, cursor + wordsPerTick);
          const partial = tokens.slice(0, cursor).join('');
          bodyEl.innerHTML = safeRenderMath(partial) + (cursor < total ? ' <span class="pz-ai-cursor" style="opacity:0.65;">▍</span>' : '');
          if (cursor >= total) {
            finishTyping();
          }
        }, intervalMs);
      }
    } else {
      applyKatex(box);
    }
  }

  async function callGeminiOnce(model, promptText, ctxText) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
    const contents = [];
    for (const m of chatHistory.slice(-6)) {
      if (m.role === 'user') contents.push({ role: 'user', parts: [{ text: m.text }] });
      else if (m.role === 'assistant' && m.text !== 'Thinking...') contents.push({ role: 'model', parts: [{ text: m.text }] });
    }
    contents.push({
      role: 'user',
      parts: [{ text: `CONTEXT:\n${ctxText}\n\nREQUEST:\n${promptText}` }]
    });
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data?.error?.message || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    const text = (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    if (!text) throw new Error('Model returned an empty response.');
    return { text, model };
  }

  async function callGemini(promptText, ctxText) {
    if (!isApiEnabled()) throw new Error('API is off');
    const preferred = activeModelId(cfg);
    const fallbacks = ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-3.1-flash-lite'];
    const candidates = [preferred, ...fallbacks.filter(m => m !== preferred)];
    let lastErr = null;
    for (const m of candidates) {
      try {
        return await callGeminiOnce(m, promptText, ctxText);
      } catch (err) {
        lastErr = err;
        // Retry next fallback only on model-not-found (404), overloaded (503), or rate-limit (429)
        if (err && (err.status === 404 || err.status === 503 || err.status === 429)) continue;
        throw err;
      }
    }
    throw lastErr || new Error('Gemini request failed.');
  }

  async function callOpenAI(promptText, ctxText) {
    if (!isApiEnabled()) throw new Error('API is off');
    const model = activeModelId(cfg);
    const url = (cfg.baseUrl || 'https://api.openai.com/v1/chat/completions').trim();
    const messages = [{ role: 'system', content: SYSTEM_PROMPT }];
    for (const m of chatHistory.slice(-6)) {
      if (m.role === 'user' || m.role === 'assistant') messages.push({ role: m.role, content: m.text });
    }
    messages.push({ role: 'user', content: `CONTEXT:\n${ctxText}\n\nREQUEST:\n${promptText}` });
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({ model, messages })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error?.message || `Request failed (${res.status})`);
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('Model returned an empty response.');
    return text;
  }

  const QA_CACHE_KEY = 'ncertzero_ai_qa_cache_v1';

  function loadQaCache() {
    try { return JSON.parse(localStorage.getItem(QA_CACHE_KEY) || '{}'); } catch (_) { return {}; }
  }
  function saveQaCache(key, text, model) {
    try {
      const c = loadQaCache();
      const keys = Object.keys(c);
      if (keys.length > 120) delete c[keys[0]];
      c[key] = { text, model, ts: Date.now() };
      localStorage.setItem(QA_CACHE_KEY, JSON.stringify(c));
    } catch (_) {}
  }

  // =========================================================================
  // OFFLINE NCERT BRAIN PRO v2.0 (32/32 Chapters · 7,669 Exact Lines · 7 Modes)
  // =========================================================================
  const BIO_SYNONYMS = {
    'dna': ['deoxyribonucleic', 'polynucleotide', 'watson', 'chargaff', 'nucleosome', 'replication'],
    'rna': ['ribonucleic', 'mrna', 'trna', 'rrna', 'transcription', 'splicing'],
    'atp': ['energy', 'power house', 'oxidative phosphorylation', 'photophosphorylation', 'mitochondria'],
    'lh': ['luteinising', 'ovulation', 'surge', 'leydig', 'corpus luteum'],
    'fsh': ['follicle stimulating', 'sertoli', 'spermiogenesis', 'follicular'],
    'gpp': ['gross primary productivity', 'npp', 'productivity'],
    'npp': ['net primary productivity', 'gpp', '170 billion'],
    'bt': ['bacillus thuringiensis', 'cryiac', 'cryiiab', 'cryiab', 'bollworms', 'protoxin'],
    'pcr': ['polymerase chain reaction', 'denaturation', 'annealing', 'extension', 'taq'],
    'ada': ['adenosine deaminase', 'gene therapy', '1990'],
    'c4': ['kranz', 'bundle sheath', 'pepcase', 'oxaloacetic', 'hatch', 'slack', 'maize', 'sorghum'],
    'c3': ['calvin', 'rubisco', 'pga', 'mesophyll', 'photorespiration'],
    'ecg': ['electrocardiograph', 'p-wave', 'qrs', 't-wave', 'depolarisation', 'repolarisation'],
    'gfr': ['glomerular filtration rate', '125 ml', 'jga', 'nephron', 'bowman'],
    'adh': ['vasopressin', 'antidiuretic', 'neurohypophysis', 'diabetes insipidus'],
    'pgr': ['auxin', 'gibberellin', 'cytokinin', 'ethylene', 'abscisic', 'aba'],
    'iud': ['lippes', 'cut', 'cu7', 'multiload', 'lng-20', 'progestasert'],
    'art': ['ivf', 'zift', 'iut', 'gift', 'icsi', 'blastomeres'],
    'sti': ['hepatitis', 'herpes', 'hiv', 'gonorrhoea', 'syphilis', 'chlamydiasis'],
    'hiv': ['aids', 'retrovirus', 'macrophages', 'helper t', 'elisa', 'reverse transcriptase'],
    'mhc': ['antibody', 'immunoglobulin', 'iga', 'ige', 'igg', 'h2l2'],
    'gmo': ['transgenic', 'rosie', 'golden rice', 'alpha-1-antitrypsin', 'biopiracy'],
    'z': ['species-area', 'humboldt', '0.1', '0.2', '1.15', 'log s'],
    'rbc': ['erythrocytes', 'haemoglobin', '120 days', 'spleen'],
    'wbc': ['leucocytes', 'neutrophils', 'eosinophils', 'basophils', 'lymphocytes', 'monocytes'],
    'menstrual': ['menarche', 'menopause', 'follicular', 'ovulation', 'luteal', 'corpus luteum', 'progesterone'],
    'sperm': ['spermatogenesis', 'spermiogenesis', 'spermiation', 'acrosome', 'middle piece', 'mitochondria'],
    'ovum': ['oogenesis', 'primary oocyte', 'antrum', 'graafian', 'zona pellucida', 'polar body'],
    'placenta': ['hcg', 'hpl', 'relaxin', 'chorionic villi', 'umbilical'],
    'parturition': ['foetal ejection reflex', 'oxytocin', 'colostrum', 'lactation'],
    'mitochondria': ['cristae', 'matrix', '70s', 'circular dna', 'fission', 'power house'],
    'chloroplast': ['thylakoids', 'grana', 'stroma', 'rubisco', '70s'],
    'operon': ['lac', 'jacob', 'monod', 'repressor', 'inducer', 'lactose', 'z, y, a'],
    'linkage': ['morgan', 'drosophila', 'sturtevant', 'recombination'],
    'pyramid': ['upright', 'inverted', 'biomass', 'energy', '10 per cent', 'phytoplankton'],
    'hotspot': ['biodiversity', '34', 'western ghats', 'indo-burma', 'himalaya', 'endemism'],
    'evil': ['quartet', 'habitat loss', 'over-exploitation', 'alien', 'co-extinction']
  };

  const NEET_MNEMONICS = [
    { keys: ['taxonom', 'hierarchy', 'kingdom', 'phylum', 'species'], title: 'Taxonomic Hierarchy (Descending)', trick: 'Keep Pots Clean Or Family Gets Sick → Kingdom, Phylum/Division, Class, Order, Family, Genus, Species.' },
    { keys: ['algae', 'chlorophyceae', 'phaeophyceae', 'rhodophyceae'], title: 'Algae Pigments & Stored Food', trick: 'Green (Chl a,b · Starch), Brown (Chl a,c + Fucoxanthin · Mannitol/Laminarin), Red (Chl a,d + Phycoerythrin · Floridean starch).' },
    { keys: ['placentation', 'marginal', 'axile', 'parietal', 'basal'], title: 'Placentation Examples (Ch 5)', trick: 'MAP-FB: Marginal (Pea), Axile (China rose, Tomato, Lemon), Parietal (Mustard, Argemone), Free central (Dianthus, Primrose), Basal (Sunflower, Marigold).' },
    { keys: ['aestivation', 'valvate', 'twisted', 'imbricate', 'vexillary'], title: 'Aestivation Examples (Ch 5)', trick: 'Valvate = Calotropis · Twisted = China rose, Lady finger, Cotton (CLC) · Imbricate = Cassia, Gulmohur (CG) · Vexillary = Pea, Bean (Papilionaceous).' },
    { keys: ['meiosis', 'prophase', 'leptotene', 'zygotene', 'pachytene', 'diplotene', 'diakinesis'], title: 'Prophase I Stages (Ch 10)', trick: 'Lazy Zebra Pushes Down Doors → Leptotene (compaction), Zygotene (synapsis/bivalent), Pachytene (crossing over/recombinase), Diplotene (chiasmata), Diakinesis (terminalisation).' },
    { keys: ['krebs', 'citric', 'tca', 'respiration'], title: 'Krebs Cycle Intermediates (Ch 12)', trick: 'Citrate Is Krebs Starting Substrate For Making Oxaloacetate → Citrate, Isocitrate, α-Ketoglutarate, Succinyl-CoA, Succinate, Fumarate, Malate, OAA. (Per glucose: 2 turns = 6 NADH + 2 FADH2 + 2 GTP).' },
    { keys: ['auxin', 'gibberellin', 'cytokinin', 'ethylene', 'aba', 'pgr'], title: 'Plant Growth Regulators (Ch 13)', trick: 'Promoters: Auxin (apical dominance, 2,4-D), GA (bolting, malting), Cytokinin (Richmond-Lang, delays senescence). Inhibitors/Dual: Ethylene (ripening, triple response), ABA (stress hormone, closes stomata).' },
    { keys: ['ecg', 'p-wave', 'qrs', 't-wave', 'cardiac'], title: 'ECG Waves (Ch 15)', trick: 'P = Atrial depolarisation · QRS = Ventricular depolarisation (heart rate count) · T = Ventricular repolarisation (end of T marks end of systole).' },
    { keys: ['nephron', 'pct', 'henle', 'dct', 'urine', 'gfr'], title: 'Nephron Reabsorption (Ch 16)', trick: 'PCT = 70–80% electrolytes + water (brush border) · Descending Henle = water permeable ONLY · Ascending Henle = NaCl permeable ONLY (impermeable to water) · DCT = conditional (Aldosterone/ADH).' },
    { keys: ['male', 'duct', 'rete', 'epididymis', 'vas', 'sperm path'], title: 'Male Sperm Transport Pathway (C12 Ch 2)', trick: 'SEVEN UP (NCERT order): Seminiferous tubules → Rete testis → Vasa efferentia → Epididymis → Vas deferens → Ejaculatory duct → Urethra → Urethral meatus.' },
    { keys: ['menstrual', 'ovulation', 'lh', 'progesterone', 'estrogen', 'corpus luteum'], title: 'Menstrual Cycle Hormones (C12 Ch 2)', trick: 'F-E-L-P: Follicular phase (FSH + Estrogen rise) → Day 14 LH Surge (Ovulation) → Luteal phase (Corpus luteum secretes Progesterone to maintain endometrium).' },
    { keys: ['embryo', 'pregnancy', 'month', 'trimester', 'foetus'], title: 'Human Embryonic Development Timeline (C12 Ch 2)', trick: '1st month = Heart formed · 2nd month = Limbs & digits · 12 wks (1st tri) = Major organs + external genitalia · 5th month = First movement + head hair · 24 wks (2nd tri) = Fine body hair, eyelids separate, eyelashes.' },
    { keys: ['placenta', 'hcg', 'hpl', 'relaxin'], title: 'Pregnancy-Only Hormones (C12 Ch 2)', trick: 'HHR = hCG (placenta), hPL (placenta), Relaxin (ovary in later pregnancy) — produced in women ONLY during pregnancy!' },
    { keys: ['iud', 'contraceptive', 'saheli', 'cu'], title: 'IUD Types (C12 Ch 3)', trick: 'Non-medicated = Lippes loop · Copper-releasing = CuT, Cu7, Multiload 375 (suppress motility) · Hormone-releasing = Progestasert, LNG-20 (uterus unsuitable for implantation).' },
    { keys: ['dna', 'rna', 'polymerase', 'pol i', 'pol ii', 'pol iii'], title: 'Eukaryotic RNA Polymerases (C12 Ch 5)', trick: '1-2-3 = R-M-T: Pol I → rRNA (28S, 18S, 5.8S) · Pol II → hnRNA (precursor of mRNA) · Pol III → tRNA, 5srRNA, snRNAs.' },
    { keys: ['lac', 'operon', 'z', 'y', 'a'], title: 'Lac Operon Genes (C12 Ch 5)', trick: 'Z-Y-A = B-P-T: lac z → β-galactosidase (breaks lactose), lac y → Permease (cell permeability), lac a → Transacetylase. Lactose/allolactose = Inducer!' },
    { keys: ['pbr322', 'ecori', 'bamhi', 'psti', 'vector'], title: 'pBR322 Cloning Vector Sites (C12 Ch 9)', trick: 'ampR has PstI & PvuI · tetR has BamHI & SalI · rop has PvuII · Top: EcoRI, ClaI, HindIII.' },
    { keys: ['bt', 'cry', 'bollworm', 'corn'], title: 'Bt Cry Genes (C12 Ch 10)', trick: 'Cotton Bollworms = cryIAc & cryIIAb (2 genes with "c" and "II") · Corn Borer = cryIAb (single gene!).' },
    { keys: ['interaction', 'mutualism', 'commensalism', 'amensalism', 'parasitism'], title: 'Population Interactions Signs (C12 Ch 11)', trick: 'Mutualism (+,+), Competition (-,-), Predation (+,-), Parasitism (+,-), Commensalism (+,0: Orchid/Barnacle/Egret/Clownfish), Amensalism (-,0).' },
    { keys: ['decomposition', 'humus', 'fragmentation', 'leaching'], title: '5 Steps of Decomposition (C12 Ch 12)', trick: 'FLC-HM: Fragmentation (earthworm) → Leaching (water-soluble nutrients go down) → Catabolism (bacterial/fungal enzymes) → Humification (humus) → Mineralisation (inorganic nutrients).' },
    { keys: ['evil', 'quartet', 'extinction', 'biodiversity', 'hotspot'], title: 'Evil Quartet & Biodiversity Hotspots (C12 Ch 13)', trick: 'Evil Quartet (HOAC): Habitat loss (most important), Over-exploitation, Alien species invasions (Nile perch, Clarias, Lantana), Co-extinctions. 34 Hotspots globally; 3 in India (W. Ghats & Sri Lanka, Indo-Burma, Himalaya).' }
  ];

  function tokenizeQuery(str) {
    const stop = new Set([
      'what','where','when','which','whose','whom','why','how','explain','about','from','with','that','this',
      'have','does','into','your','line','lines','ncert','neet','bhai','bro','kya','hai','hain','kaise','bata',
      'batao','samjha','samjhao','hindi','hinglish','please','tell','give','me','the','and','for','are','was',
      'were','can','could','would','should','difference','between','compare','versus','vs','fark','antar',
      'important','trap','traps','pyq','pyqs','quiz','mcq','test','summary','revise','revision','points',
      'mnemonic','trick','tricks','yaad','kare','short','notes','meaning','define','definition'
    ]);
    const raw = String(str || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean);
    const base = raw.filter(w => w.length >= 2 && !stop.has(w));
    const expanded = new Set(base);
    base.forEach((w) => {
      if (BIO_SYNONYMS[w]) BIO_SYNONYMS[w].forEach(s => expanded.add(s));
      if (w.endsWith('s') && w.length > 4) expanded.add(w.slice(0, -1));
      if (w.endsWith('es') && w.length > 5) expanded.add(w.slice(0, -2));
    });
    return { base, expanded: Array.from(expanded), rawText: String(str || '').toLowerCase() };
  }

  function searchNcertPacks(queryStr, opts) {
    const packs = (typeof window !== 'undefined' && window.__NCERT_LBL_PACKS__) || {};
    const { base, expanded, rawText } = tokenizeQuery(queryStr);
    const pyqOnly = Boolean(opts && opts.pyqOnly);
    const filterChId = opts && opts.chId;
    const filterTopicCode = opts && opts.topicCode;
    const limit = (opts && opts.limit) || 5;

    // Build bigrams for exact multi-word phrase boosts
    const bigrams = [];
    for (let i = 0; i < base.length - 1; i++) bigrams.push(`${base[i]} ${base[i + 1]}`);

    const hits = [];
    Object.values(packs).forEach((ch) => {
      if (filterChId && ch.id !== filterChId) return;
      const chLow = (ch.title || '').toLowerCase();
      (ch.topics || []).forEach((t) => {
        if (filterTopicCode && t.code !== filterTopicCode) return;
        const tLow = (t.title || '').toLowerCase();
        const lines = t.lines || [];
        const metas = t.meta || [];
        for (let i = 0; i < lines.length; i++) {
          const ln = lines[i];
          const m = metas[i] || {};
          if (pyqOnly && !m.p) continue;
          const low = ln.toLowerCase();
          let score = 0;
          if (rawText.length >= 4 && low.includes(rawText.trim())) score += 12;
          for (const bg of bigrams) {
            if (low.includes(bg)) score += 7;
            if (tLow.includes(bg)) score += 4;
          }
          for (const w of base) {
            if (low.includes(w)) score += (w.length >= 6 ? 4 : 3);
            if (tLow.includes(w)) score += 2.5;
            if (chLow.includes(w)) score += 1;
          }
          for (const w of expanded) {
            if (base.includes(w)) continue;
            if (low.includes(w)) score += 1.5;
          }
          if (score > 0 || (pyqOnly && (filterTopicCode || filterChId))) {
            if (m.p) score += 2.5;
            if (m.n) score += 1;
            hits.push({
              score,
              chId: ch.id,
              chLabel: `C${ch.cls} Ch ${ch.ch}: ${ch.title}`,
              topicCode: t.code,
              topicTitle: t.title,
              lineIdx: i,
              line: ln,
              pyq: m.p || '',
              note: m.n || '',
              key: m.b || m.u || m.c || '',
              five: t.five || []
            });
          }
        }
      });
    });

    hits.sort((a, b) => b.score - a.score);
    // Deduplicate near-identical lines
    const out = [];
    const seen = new Set();
    for (const h of hits) {
      const sig = `${h.chId}:${h.topicCode}:${h.lineIdx}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      out.push(h);
      if (out.length >= limit) break;
    }
    return out;
  }

  function buildOfflineNcertReply(queryText, ctx) {
    const q = String(queryText || '').trim();
    const low = q.toLowerCase();
    const lbl = ctx && ctx.lbl && ctx.lbl.open ? ctx.lbl : null;

    // MODE 1: Mnemonic / Trick Vault
    if (/(mnemonic|trick|yaad|shortcut|formula|remember)/i.test(low)) {
      const searchStr = lbl ? `${q} ${lbl.topicTitle} ${lbl.chTitle}` : q;
      const sLow = searchStr.toLowerCase();
      const matched = NEET_MNEMONICS.filter(m => m.keys.some(k => sLow.includes(k)));
      const picks = matched.length ? matched.slice(0, 3) : NEET_MNEMONICS.slice(0, 4);
      const body = picks.map((m, i) => `${i + 1}. **${m.title}**\n${m.trick}`).join('\n\n');
      return `**NEET Mnemonic Vault (Offline)**\n\n${body}`;
    }

    // MODE 2: Side-by-Side Comparison ("X vs Y" / "difference between X and Y")
    const vsMatch = q.match(/(?:difference between|compare|distinguish between)?\s*([a-z0-9\s\-]{2,34}?)\s+(?:vs\.?|versus|and|or|aur)\s+([a-z0-9\s\-]{2,34})/i);
    if (/(vs\.?|versus|difference|compare|distinguish|fark|antar)/i.test(low) && vsMatch) {
      const leftTerm = vsMatch[1].replace(/^(what is the|give|tell me|the)\s+/i, '').trim();
      const rightTerm = vsMatch[2].replace(/[?!.,]+$/, '').trim();
      if (leftTerm.length >= 2 && rightTerm.length >= 2) {
        const leftHits = searchNcertPacks(leftTerm, { limit: 3 });
        const rightHits = searchNcertPacks(rightTerm, { limit: 3 });
        const fmt = (arr) => arr.length
          ? arr.map(h => `- "${h.line}"${h.pyq ? ` **[${h.pyq}]**` : ''}${h.note ? ` (${h.note})` : ''}`).join('\n')
          : '- Exact NCERT match nahi mila — keyword thoda specific try karo.';
        return `**NCERT Comparison: ${leftTerm} vs ${rightTerm}**\n\n**1. ${leftTerm}**\n${fmt(leftHits)}\n\n**2. ${rightTerm}**\n${fmt(rightHits)}`;
      }
    }

    // MODE 3: Instant Offline Self-Quiz / MCQ Generator
    if (/(quiz|mcq|test me|question|practice|ask me)/i.test(low)) {
      const scopeOpts = lbl && low.split(/\s+/).length <= 4
        ? { chId: lbl.chId, topicCode: lbl.topicCode, limit: 8 }
        : { limit: 8 };
      const pool = searchNcertPacks(lbl && low.split(/\s+/).length <= 4 ? lbl.topicTitle : q, scopeOpts);
      const chosen = pool.filter(h => h.key && h.line.toLowerCase().includes(h.key.toLowerCase())).slice(0, 3);
      const finalQs = chosen.length >= 2 ? chosen : pool.slice(0, 3);
      if (finalQs.length) {
        const qs = finalQs.map((h, i) => {
          const target = h.key || (h.line.match(/\b[A-Z][a-z]{4,}\b/) || [''])[0];
          const masked = target ? h.line.replace(new RegExp(target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '__________') : h.line;
          return `**Q${i + 1}.** (${h.topicCode} ${h.topicTitle}${h.pyq ? ` · ${h.pyq}` : ''})\nFill the exact NCERT term: "${masked}"`;
        }).join('\n\n');
        const ans = finalQs.map((h, i) => `**A${i + 1}:** ${h.key || 'Check NCERT keyword'}${h.note ? ` — ${h.note}` : ''}`).join('\n');
        return `**Instant Offline NEET Drill (3 Questions)**\n\n${qs}\n\n**Answer Key:**\n${ans}`;
      }
    }

    // MODE 4: High-Yield PYQ Traps
    if (/(pyq|trap|important|exam|most asked|weightage)/i.test(low)) {
      const useLocal = lbl && tokenizeQuery(q).base.length === 0;
      const pyqHits = useLocal
        ? searchNcertPacks(lbl.topicTitle, { chId: lbl.chId, pyqOnly: true, limit: 5 })
        : searchNcertPacks(q, { pyqOnly: true, limit: 5 });
      if (pyqHits.length) {
        const body = pyqHits.map((h, i) =>
          `${i + 1}. **[${h.pyq}]** (${h.chLabel} · ${h.topicCode})\n"${h.line}"${h.note ? `\nTrap Tip: **${h.note}**` : ''}`
        ).join('\n\n');
        return `**High-Yield NEET PYQs & Exam Traps (Offline)**\n\n${body}`;
      }
    }

    // MODE 5: Topic Summary / 5 Key Points / Quick Revision
    if (/(summary|5 points|revise|revision|short notes|recap|overview)/i.test(low) && lbl) {
      const pts = (lbl.five || []).map((p, i) => `${i + 1}. **${p[0]}** — ${p[1]}`).join('\n');
      return `**Quick Revision: ${lbl.topicCode} ${lbl.topicTitle}** (${lbl.chTitle})\n\n${pts || `Active Line: "${lbl.line}"`}\n\nTotal lines in this topic: **${lbl.totalLines}** (100% verbatim NCERT).`;
    }

    // MODE 6: Active Line Deep Breakdown (when user asks "explain this" / "samjha do" while reading LBL)
    if (lbl && (/(explain this|this line|samjha|meaning|simplify|simple|is line)/i.test(low) || tokenizeQuery(q).base.length === 0)) {
      const m = lbl.meta || {};
      const key = m.b || m.u || m.c || '';
      const parts = [
        `**Active NCERT Line (${lbl.topicCode} · Line ${lbl.lineIdx + 1}/${lbl.totalLines})**`,
        `"${lbl.line}"`,
        key ? `**Core Keyword / Value:** ${key}${m.n ? ` — ${m.n}` : ''}` : (m.n ? `**Exam Tip:** ${m.n}` : ''),
        m.p ? `**NEET PYQ Alert:** Directly tested in **${m.p}** — exact NCERT wording yaad rakho!` : '**NEET Tip:** Statement I / II aur Assertion-Reason me is line ke exact words use hote hain.',
        lbl.prevLine ? `**Context Before:** "${lbl.prevLine}"` : '',
        lbl.nextLine ? `**Next Line:** "${lbl.nextLine}"` : ''
      ].filter(Boolean);
      return parts.join('\n\n');
    }

    // MODE 7: General Offline NCERT Biology Search across ALL 32 Chapters (7,669 exact lines!)
    const hits = searchNcertPacks(q, { limit: 4 });
    if (!hits.length) {
      return [
        '**Offline NCERT Brain Pro (32/32 Chapters Ready)**',
        'Is query ka direct keyword match nahi mila. Try karo:',
        '- Koi Bio term: `"LH surge"`, `"pBR322"`, `"Kranz anatomy"`, `"Evil Quartet"`',
        '- Comparison: `"C3 vs C4"` ya `"spermatogenesis vs oogenesis"`',
        '- Shortcuts: `"PYQ traps"`, `"mnemonic"`, ya `"quiz me"`'
      ].join('\n');
    }

    const best = hits[0];
    const extraMnemonics = NEET_MNEMONICS.find(m => m.keys.some(k => low.includes(k)));
    const linesBlock = hits.map((h, idx) => {
      const pyqTag = h.pyq ? ` **[${h.pyq}]**` : '';
      const tip = h.note ? `\nExam Tip: ${h.note}` : '';
      return `${idx + 1}. **${h.chLabel} · ${h.topicCode} ${h.topicTitle}**${pyqTag}\n"${h.line}"${tip}`;
    }).join('\n\n');

    return [
      `**Exact NCERT Answer (${best.chLabel})**`,
      linesBlock,
      extraMnemonics ? `**Memory Trick (${extraMnemonics.title}):** ${extraMnemonics.trick}` : ''
    ].filter(Boolean).join('\n\n');
  }

  async function sendPrompt(rawText) {
    const text = String(rawText || '').trim();
    if (!text || isBusy) return;
    ensureUI();
    cfg = loadCfg();

    const ctx = getCurrentContext();
    const cacheKey = `${(ctx.id || 'global')}::${text.toLowerCase().slice(0, 140)}`;
    const isOffline = !isApiEnabled() || (typeof navigator !== 'undefined' && navigator.onLine === false);

    // 1. Instant offline cache or Offline NCERT Brain if offline
    if (isOffline) {
      document.getElementById('pzAiInput').value = '';
      chatHistory.push({ role: 'user', text });
      const cached = loadQaCache()[cacheKey];
      if (cached && cached.text) {
        chatHistory.push({ role: 'assistant', text: cached.text, model: `${cached.model} (Cached Offline)` });
      } else {
        chatHistory.push({ role: 'assistant', text: buildOfflineNcertReply(text, ctx), model: 'Offline NCERT Brain Pro · 32 Ch' });
      }
      renderMessages();
      return;
    }

    if (!cfg.apiKey) {
      document.getElementById('pzAiInput').value = '';
      chatHistory.push({ role: 'user', text });
      chatHistory.push({ role: 'assistant', text: buildOfflineNcertReply(text, ctx), model: 'Offline NCERT Brain Pro' });
      if (isApiEnabled()) settingsOpen = true;
      document.getElementById('pzAiSettingsPanel').classList.remove('hidden');
      renderMessages({ animateIdx: chatHistory.length - 1, scrollToLatestStart: true });
      return;
    }

    document.getElementById('pzAiInput').value = '';
    chatHistory.push({ role: 'user', text });
    const pendingIdx = chatHistory.push({ role: 'assistant', text: 'Thinking...', model: activeModelId(cfg) }) - 1;
    renderMessages({ scrollToLatestStart: true });

    isBusy = true;
    document.getElementById('pzAiSendBtn').disabled = true;
    try {
      const res = cfg.provider === 'gemini'
        ? await callGemini(text, ctx.text)
        : { text: await callOpenAI(text, ctx.text), model: activeModelId(cfg) };
      chatHistory[pendingIdx] = { role: 'assistant', text: res.text, model: res.model };
      saveQaCache(cacheKey, res.text, res.model);
    } catch (err) {
      const cached = loadQaCache()[cacheKey];
      if (cached && cached.text) {
        chatHistory[pendingIdx] = { role: 'assistant', text: cached.text, model: `${cached.model} (Cached Fallback)` };
      } else {
        const offlineAns = buildOfflineNcertReply(text, ctx);
        chatHistory[pendingIdx] = { role: 'assistant', text: `${offlineAns}\n\n(Live AI Note: ${err?.message || 'Network unavailable'})`, model: 'Offline NCERT Brain Pro · Fallback' };
      }
    } finally {
      isBusy = false;
      document.getElementById('pzAiSendBtn').disabled = false;
      renderMessages({ animateIdx: pendingIdx, scrollToLatestStart: true });
    }
  }

  function openDrawer(autoPrompt) {
    ensureUI();
    cfg = loadCfg();
    applyThemeVars();
    const ctx = getCurrentContext();
    if (ctx.id && ctx.id !== lastCtxId) {
      lastCtxId = ctx.id;
      chatHistory = [];
    }
    const lbl = document.getElementById('pzAiContextLabel');
    if (lbl) lbl.textContent = ctx.label;
    syncSettingsUI();
    if (isApiEnabled() && !cfg.apiKey) {
      settingsOpen = true;
      document.getElementById('pzAiSettingsPanel').classList.remove('hidden');
    }
    renderMessages();
    document.getElementById('pzAiOverlay').classList.remove('hidden');
    document.getElementById('pzAiDrawer').classList.remove('pz-closed');
    if (autoPrompt && cfg.apiKey && isApiEnabled()) sendPrompt(autoPrompt);
  }

  function closeDrawer() {
    document.getElementById('pzAiOverlay')?.classList.add('hidden');
    document.getElementById('pzAiDrawer')?.classList.add('pz-closed');
  }

  // On NCERTZero pages, mount a minimal monochrome floating pill button
  if (isNcertPage()) {
    const mountFab = () => {
      if (document.getElementById('pzAiFab')) return;
      ensureUI();
      const fab = document.createElement('button');
      fab.id = 'pzAiFab';
      fab.type = 'button';
      fab.title = 'AI Explainer (Alt+A)';
      fab.innerHTML = `${ICON.ai}<span>Explain</span>`;
      fab.addEventListener('click', () => openDrawer());
      document.body.appendChild(fab);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountFab);
    else mountFab();
  }

  window.PYQPrivateAI = {
    open: openDrawer,
    close: closeDrawer,
    buttonHtml: () => `<button type="button" onclick="window.PYQPrivateAI && window.PYQPrivateAI.open()" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold surface-card border border-[var(--border-col)] hover:opacity-80 transition cursor-pointer" title="AI Explainer (Alt+A)">${ICON.ai}<span>Explain</span></button>`
  };
})();
