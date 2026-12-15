(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const LINUX_INSTALL = 'curl -fsSL https://raw.githubusercontent.com/Hui40/ssh-tool/main/install.sh | bash';
  const WIN_INSTALL = 'powershell -ExecutionPolicy Bypass -Command "iwr -UseBasicParsing https://raw.githubusercontent.com/Hui40/ssh-tool/main/install.ps1 -OutFile $env:TEMP\\ssht_install.ps1; & $env:TEMP\\ssht_install.ps1"';
  const DEMO_PUB = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITRAINING-ONLY-NOT-A-REAL-KEY';

  const platforms = {
    linux: {
      label: 'Linux',
      short: 'Linux 终端',
      command: `ssh -V\n${LINUX_INSTALL}`,
      install: LINUX_INSTALL,
      tip: 'Linux 上的 ssht 由 Bash 运行。先确认 ssh 可用，再执行安装脚本。',
    },
    termux: {
      label: 'Termux',
      short: 'Android 手机上的 Termux',
      command: `pkg update -y && pkg upgrade -y\npkg install -y curl\n${LINUX_INSTALL}`,
      install: LINUX_INSTALL,
      tip: 'Termux 是 Android 手机上的终端。安装完成后重开 Termux，或执行 source ~/.bashrc。',
    },
    windows: {
      label: 'Windows',
      short: 'Windows PowerShell',
      command: `ssh -V\n${WIN_INSTALL}`,
      install: WIN_INSTALL,
      tip: 'Windows 版使用 PowerShell 和系统 OpenSSH，不需要 WSL，也不需要 Git Bash。',
    },
  };

  let selectedPlatform = 'linux';
  let server = null;
  let phase = 'create';
  let installed = false;
  let sourced = false;
  let termuxUpdated = false;
  let termuxCurl = false;
  let hosts = [];
  let keys = [];
  let knownHosts = [];
  let logs = [];
  let flags = { password: false, key: false };
  let finished = false;
  let transcript = [];
  let history = [];
  let historyIndex = 0;
  let cur = null;
  let terminalEls = null;
  let terminalTouched = false;
  let remoteCtx = null;
  let draft = null;
  let busy = false;
  let runToken = 0;
  let typing = null;
  let typingToken = 0;
  let createFormRefs = null;
  let readyRefs = null;
  let lastSuccessReact = 0;
  let currentFill = null;
  let guideArea = 'hero';
  let areaRaf = 0;

  const work = $('#work');
  const hint = $('#hint');
  const facts = $('#facts');
  const tip = $('#tip');
  const steps = $('#steps');
  const reader = $('#reader');
  const readerHeading = $('#heading');
  const article = $('#article');

  const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  const FIELD_GUIDES = {
    alias: '先给服务器起个名字，比如「我的练习机」。',
    host: '填主机地址，文档专用地址是 203.0.113.10。',
    port: 'SSH 端口默认 22，一般不用改。',
    user: '登录用户名默认 root，也可以改成你的练习用户。',
    password: '设一个虚构的练习密码，别用真实密码。',
  };

  const guide = () => window.SSHGuide || null;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const alive = (token) => token === runToken && !!terminalEls;
  const esc = (value) => String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function setPhase(next) {
    phase = next;
    root.dataset.phase = next;
  }

  function plainText(html) {
    const box = document.createElement('div');
    box.innerHTML = html;
    return box.textContent.replace(/\s+/g, ' ').trim();
  }

  function deriveSpeech(html) {
    const plain = plainText(html);
    if (!plain) return '';
    const parts = plain.match(/[^。！？!?]+[。！？!?]?/g) || [plain];
    let speech = '';
    for (const part of parts) {
      if (!speech) { speech = part; continue; }
      if (speech.length >= 10 || speech.length + part.length > 44) break;
      speech += part;
    }
    speech = speech.trim();
    if (speech.length > 46) speech = `${speech.slice(0, 45)}…`;
    else if (speech.length < plain.length && !/[。！？!?…]$/.test(speech)) speech = `${speech.replace(/[：:；;]\s*$/, '')}…`;
    return speech;
  }

  function icon(path) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = path;
    return svg;
  }

  function button(label, className = 'action', onClick = null) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = className;
    el.textContent = label;
    if (onClick) el.addEventListener('click', onClick);
    return el;
  }

  function nowStamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function stopTyping() {
    if (typing) {
      clearInterval(typing.timer);
      typing = null;
    }
    typingToken += 1;
    if (terminalEls) terminalEls.form.classList.remove('is-typing');
  }

  function fillTerminal(value) {
    if (!terminalEls || !cur || busy) return;
    stopTyping();
    const input = terminalEls.input;
    const form = terminalEls.form;
    terminalTouched = true;
    input.focus({ preventScroll: true });
    if (reduced || !value) {
      input.value = value;
      return;
    }
    const token = ++typingToken;
    input.value = '';
    form.classList.add('is-typing');
    let index = 0;
    const delay = value.length > 36 ? 15 : 26;
    const timer = setInterval(() => {
      if (token !== typingToken || !terminalEls || !cur || busy) {
        clearInterval(timer);
        return;
      }
      index += 1;
      input.value = value.slice(0, index);
      if (index >= value.length) {
        clearInterval(timer);
        if (typing && typing.timer === timer) {
          typing = null;
          form.classList.remove('is-typing');
        }
      }
    }, delay);
    typing = { value, timer };
  }

  function setHint(html, fill, say) {
    hint.innerHTML = html;
    hint.classList.remove('hint-in');
    void hint.offsetWidth;
    hint.classList.add('hint-in');
    currentFill = fill || null;
    if (fill) {
      const fillButton = button('帮我输入到终端', 'fill-btn', () => fillTerminal(fill));
      hint.append(fillButton);
    }
    const g = guide();
    if (g) {
      const speech = say || deriveSpeech(html);
      const plain = plainText(html);
      const secret = (server && fill === server.password) || /口令/.test(plain);
      const code = fill && !secret && fill.length <= 26 ? fill : '';
      g.say(speech, {
        code,
        onFill: fill ? () => fillTerminal(fill) : null,
        fillLabel: secret ? '填入练习密码' : fill && fill.length <= 3 ? `输入 ${fill}` : '帮我输入',
      });
    }
  }

  function setTip(text) {
    tip.textContent = text;
  }

  function setFacts(items) {
    facts.replaceChildren();
    items.forEach(([label, value]) => {
      const row = document.createElement('div');
      row.className = 'fact';
      const left = document.createElement('span');
      left.textContent = label;
      const right = document.createElement('strong');
      right.textContent = value;
      row.append(left, right);
      facts.append(row);
    });
  }

  function updateProgress(current) {
    const labels = ['创建服务器', '终端连接', '密钥登录'];
    const titles = ['创建虚拟服务器', '安装 ssht 并连接', '生成密钥并配置免密登录', '训练场通关'];
    steps.replaceChildren();
    labels.forEach((label, index) => {
      const number = index + 1;
      const li = document.createElement('li');
      li.className = number < current ? 'done' : number === current ? 'active' : '';
      const b = document.createElement('b');
      b.textContent = number < current ? '✓' : String(number);
      li.append(b, document.createTextNode(label));
      if (number < labels.length) {
        const line = document.createElement('span');
        line.setAttribute('aria-hidden', 'true');
        li.append(line);
      }
      steps.append(li);
    });
    const title = $('#guide-title');
    if (title) {
      const index = Math.min(Math.max(current, 1), 4) - 1;
      title.textContent = current >= 4 ? '全部完成 · 训练场通关' : `第 ${current} 步 · ${titles[index]}`;
    }
  }

  function clearWork() {
    work.replaceChildren();
  }

  function appShell(title, subtitle, terminal = false) {
    clearWork();
    const top = document.createElement('div');
    top.className = 'app-top';
    const dots = document.createElement('span');
    dots.className = 'app-dots';
    dots.innerHTML = '<i></i><i></i><i></i>';
    const titleEl = document.createElement('span');
    titleEl.className = 'app-title';
    titleEl.textContent = `${platforms[selectedPlatform].label} · ${terminal ? '模拟终端' : '虚拟服务器控制台'}`;
    top.append(dots, titleEl);
    const body = document.createElement('div');
    body.className = `app-body${terminal ? ' terminal-app' : ''}`;
    const heading = document.createElement('div');
    heading.className = 'app-heading';
    heading.setAttribute('role', 'heading');
    heading.setAttribute('aria-level', '3');
    heading.textContent = title;
    const p = document.createElement('p');
    p.textContent = subtitle;
    body.append(heading, p);
    work.append(top, body);
    return body;
  }

  function setBottomNote(body, text) {
    const note = document.createElement('div');
    note.className = 'bottom-note';
    note.append(icon('<path d="M12 2 3 6v6q0 6 9 10 9-4 9-10V6Z"/><path d="m8 12 3 3 5-6"/>'));
    note.append(document.createTextNode(text));
    body.append(note);
  }

  /* ---------- 虚拟服务器创建 ---------- */

  function renderCreate() {
    setPhase('create');
    root.classList.remove('is-finished');
    updateProgress(1);
    readyRefs = null;
    const body = appShell('创建虚拟服务器', '先像在云厂商控制台里一样，创建一台只存在于浏览器里的虚拟主机。信息不会发往网络。');
    const pill = document.createElement('span');
    pill.className = 'step-pill';
    pill.textContent = 'STEP 01 / SERVER';
    body.insertBefore(pill, body.querySelector('.app-heading'));

    const form = document.createElement('form');
    form.className = 'form';
    form.autocomplete = 'off';
    form.noValidate = true;
    const fields = [
      ['服务器别名', 'alias', '例如：我的练习机', 'text'],
      ['主机地址', 'host', '例如：203.0.113.10', 'text'],
      ['SSH 端口', 'port', '22', 'number'],
      ['登录用户名', 'user', 'root', 'text'],
      ['登录密码', 'password', '只使用虚构密码', 'password'],
    ];
    const inputs = [];
    fields.forEach(([labelText, name, placeholder, type], index) => {
      const field = document.createElement('div');
      field.className = `field${index === 4 ? ' full' : ''}`;
      const label = document.createElement('label');
      label.htmlFor = `field-${name}`;
      label.textContent = labelText;
      const input = document.createElement('input');
      input.className = 'input';
      input.id = `field-${name}`;
      input.name = name;
      input.type = type;
      input.placeholder = placeholder;
      input.required = true;
      if (name === 'port') {
        input.value = '22';
        input.min = '1';
        input.max = '65535';
        input.inputMode = 'numeric';
      }
      if (name === 'user') input.value = 'root';
      input.autocomplete = type === 'password' ? 'new-password' : 'off';
      field.append(label, input);
      form.append(field);
      inputs.push(input);
    });
    const note = document.createElement('p');
    note.className = 'field-note';
    note.textContent = '建议填文档专用地址 203.0.113.10 和虚构密码。真实密码和私钥不要输入这里。';
    form.append(note);
    const actions = document.createElement('div');
    actions.className = 'actions';
    const createButton = button('创建虚拟服务器', 'action primary');
    createButton.type = 'submit';
    actions.append(createButton);
    form.append(actions);
    createFormRefs = { form, inputs, submit: createButton, valid: false };

    form.addEventListener('focusin', (event) => {
      if (phase !== 'create') return;
      if (event.target.classList.contains('input')) guideField(event.target);
      else if (event.target === createButton) guideSubmitButton();
    });
    form.addEventListener('input', () => {
      if (phase !== 'create' || !createFormRefs) return;
      const valid = isCreateFormValid();
      if (valid !== createFormRefs.valid) {
        createFormRefs.valid = valid;
        if (valid) guideSubmitButton();
        else if (document.activeElement && document.activeElement.classList.contains('input')) guideField(document.activeElement);
      }
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (phase !== 'create' || !createFormRefs) return;
      const data = new FormData(form);
      const port = Number(data.get('port'));
      const values = Object.fromEntries(data.entries());
      if (!values.alias.trim() || !values.host.trim() || !values.user.trim() || !values.password || !Number.isInteger(port) || port < 1 || port > 65535) {
        setHint('<p>还有一项资料需要补充。</p><p>别名、地址、用户、密码不能为空，端口要在 1 到 65535 之间。</p>', null, '还有一项要补充，看看高亮的位置。');
        guide()?.react('error');
        const invalid = inputs.find((input) => !input.value.trim()) || (port < 1 || port > 65535 ? inputs[2] : null);
        invalid?.focus({ preventScroll: true });
        if (invalid) guideField(invalid);
        return;
      }
      server = { alias: values.alias.trim(), host: values.host.trim(), port, user: values.user.trim(), password: values.password };
      guide()?.react('success');
      renderCreated();
    });
    body.append(form);
    setBottomNote(body, '当前设备：' + platforms[selectedPlatform].short);
    setHint('<p>先填写一台<strong>虚拟服务器</strong>。它就像云厂商发给你的连接资料，但只存在于这次页面练习。</p>', null, '先给虚拟服务器起个名字吧！');
    setFacts([['客户端', platforms[selectedPlatform].short], ['状态', '等待创建'], ['数据', '不保存']]);
    setTip(platforms[selectedPlatform].tip);
  }

  function isCreateFormValid() {
    if (!createFormRefs) return false;
    const data = new FormData(createFormRefs.form);
    const port = Number(data.get('port'));
    return !!(String(data.get('alias') || '').trim() && String(data.get('host') || '').trim() && String(data.get('user') || '').trim() && data.get('password') && Number.isInteger(port) && port >= 1 && port <= 65535);
  }

  function guideField(input, opts = {}) {
    const g = guide();
    if (!g || !input) return;
    const speech = FIELD_GUIDES[input.name] || '把这一项填好。';
    g.focus(input, { say: speech, mood: 'point', soft: opts.soft ?? true, scroll: opts.scroll, placement: 'lane' });
  }

  function guideSubmitButton() {
    const g = guide();
    if (!g || !createFormRefs) return;
    g.focus(createFormRefs.submit, {
      say: '资料齐了！点「创建虚拟服务器」。',
      mood: 'urge',
      soft: true,
      placement: 'lane',
    });
  }

  function renderCreated() {
    setPhase('ready');
    updateProgress(1);
    createFormRefs = null;
    const body = appShell('服务器已创建', '这台虚拟主机已经准备好了。接下来打开终端，从安装 ssh-tool 开始，像在真实电脑上一样亲手敲命令。');
    const pill = document.createElement('span');
    pill.className = 'step-pill';
    pill.textContent = 'SERVER READY';
    body.insertBefore(pill, body.querySelector('.app-heading'));
    const card = document.createElement('div');
    card.className = 'server-card';
    [['别名', server.alias], ['连接目标', `${server.user}@${server.host}:${server.port}`], ['登录密码', server.password], ['保存位置', '浏览器内存']].forEach(([label, value]) => {
      const cell = document.createElement('div');
      cell.className = 'server-cell';
      const small = document.createElement('small');
      small.textContent = label;
      const strong = document.createElement('strong');
      strong.textContent = value;
      cell.append(small, strong);
      card.append(cell);
    });
    const actions = document.createElement('div');
    actions.className = 'actions';
    const enterButton = button('进入终端，开始安装', 'action primary', beginTerminal);
    const refillButton = button('重新填写', 'action secondary', () => {
      renderCreate();
      guideArea = 'lab';
      focusCurrentLab();
    });
    actions.append(enterButton, refillButton);
    body.append(card, actions);
    readyRefs = { enter: enterButton, refill: refillButton };
    setBottomNote(body, '虚拟服务器是假的，终端里的操作流程是照着真实 ssh-tool 设计的');
    setHint('<p>服务器资料就绪。点击<strong>进入终端，开始安装</strong>，在终端里输入安装命令并回车。</p>', null, '服务器就绪！点按钮进终端，亲手敲命令。');
    setFacts([['目标', `${server.user}@${server.host}:${server.port}`], ['密码', server.password], ['客户端', platforms[selectedPlatform].label]]);
    setTip('SSH 连接通常由“用户名 + 主机地址 + 端口 + 认证方式”组成。');
    requestAnimationFrame(() => {
      const g = guide();
      if (g && phase === 'ready' && enterButton.isConnected) {
        g.focus(enterButton, { say: '服务器就绪！点这里进终端，亲手敲命令。', mood: 'urge', soft: true, placement: 'lane' });
      }
    });
  }

  /* ---------- 模拟终端基础 ---------- */

  function resetMachine() {
    runToken += 1;
    stopTyping();
    setBusy(false);
    root.classList.remove('is-finished');
    installed = false;
    sourced = false;
    termuxUpdated = false;
    termuxCurl = false;
    hosts = [];
    keys = [];
    knownHosts = [];
    logs = [];
    flags = { password: false, key: false };
    finished = false;
    transcript = [];
    history = [];
    historyIndex = 0;
    cur = null;
    terminalEls = null;
    terminalTouched = false;
    remoteCtx = null;
    draft = null;
    currentFill = null;
  }

  function appendLineEl(row, beforeEl = null) {
    if (!terminalEls) return;
    const line = document.createElement('div');
    line.className = `t-line${row.kind ? ' ' + row.kind : ''}`;
    line.textContent = row.text;
    if (beforeEl && beforeEl.parentNode === terminalEls.lines) terminalEls.lines.insertBefore(line, beforeEl);
    else terminalEls.lines.append(line);
  }

  function out(text, kind = '', beforeEl = null) {
    const rows = Array.isArray(text) ? text : String(text).split('\n');
    rows.forEach((lineText) => {
      const row = { text: lineText, kind };
      transcript.push(row);
      appendLineEl(row, beforeEl);
    });
    if (phase === 'terminal' && kind === 'err') guide()?.react('error');
    if (phase === 'terminal' && kind === 'ok') {
      const now = Date.now();
      if (now - lastSuccessReact > 700) {
        lastSuccessReact = now;
        guide()?.react('success');
      }
    }
    scrollBottom();
  }

  function setBusy(flag) {
    busy = !!flag;
    root.dataset.busy = String(busy);
    if (terminalEls) {
      const { form, input, submit, lock, live, shell } = terminalEls;
      input.disabled = busy;
      if (submit) submit.disabled = busy;
      form.classList.toggle('is-busy', busy);
      shell.setAttribute('aria-busy', String(busy));
      if (lock) lock.hidden = !busy;
      if (live) live.hidden = busy;
    }
    guide()?.setBusy(busy);
  }

  async function pause(ms, token) {
    await sleep(reduced ? Math.min(ms, 140) : ms);
    return alive(token);
  }

  async function simulatedTask(cfg) {
    const token = runToken;
    setBusy(true);
    if (cfg.pauseMs && !(await pause(cfg.pauseMs, token))) return false;
    const ok = await simulateProgress({
      token,
      duration: cfg.duration,
      label: cfg.label,
      doneLabel: cfg.doneLabel,
      logs: cfg.logs,
    });
    return ok && alive(token);
  }

  async function simulateSpinner(opts) {
    const token = opts.token;
    if (!terminalEls) return false;
    const duration = Math.max(180, reduced ? Math.round(opts.duration * 0.3) : opts.duration);
    const line = document.createElement('div');
    line.className = 't-line t-live-line';
    const spin = document.createElement('span');
    spin.className = 't-spin';
    spin.textContent = SPIN[0];
    const text = document.createElement('span');
    text.className = 't-live-label';
    text.textContent = opts.label || '处理中';
    line.append(spin, text);
    terminalEls.lines.append(line);
    scrollBottom();
    const start = performance.now();
    let frame = 0;
    return new Promise((resolve) => {
      const timer = setInterval(() => {
        if (!alive(token) || !terminalEls) {
          clearInterval(timer);
          resolve(false);
          return;
        }
        frame += 1;
        spin.textContent = SPIN[frame % SPIN.length];
        if (performance.now() - start >= duration) {
          clearInterval(timer);
          line.remove();
          resolve(true);
        }
      }, 70);
    });
  }

  async function simulateProgress(opts) {
    const token = opts.token;
    if (!terminalEls) return false;
    const duration = Math.max(260, reduced ? Math.round(opts.duration * 0.34) : opts.duration);
    const logs = (opts.logs || []).slice().sort((a, b) => a.at - b.at);
    const line = document.createElement('div');
    line.className = 't-line t-live-line';
    const spin = document.createElement('span');
    spin.className = 't-spin';
    spin.textContent = SPIN[0];
    const text = document.createElement('span');
    text.className = 't-live-label';
    text.textContent = opts.label || '处理中';
    const bar = document.createElement('span');
    bar.className = 't-bar';
    bar.textContent = '░'.repeat(16);
    const pct = document.createElement('span');
    pct.className = 't-pct';
    pct.textContent = '0%';
    const cursor = document.createElement('span');
    cursor.className = 't-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    line.append(spin, text, bar, pct, cursor);
    terminalEls.lines.append(line);
    scrollBottom();
    const start = performance.now();
    let frame = 0;
    let percent = 0;
    return new Promise((resolve) => {
      const timer = setInterval(() => {
        if (!alive(token) || !terminalEls) {
          clearInterval(timer);
          resolve(false);
          return;
        }
        const raw = Math.min(1, (performance.now() - start) / duration);
        const eased = raw < 0.5 ? 2 * raw * raw : 1 - ((-2 * raw + 2) ** 2) / 2;
        percent = Math.max(percent, Math.min(100, Math.round(eased * 100)));
        frame += 1;
        spin.textContent = SPIN[frame % SPIN.length];
        const filled = Math.round((percent / 100) * 16);
        bar.textContent = '█'.repeat(filled) + '░'.repeat(16 - filled);
        pct.textContent = `${percent}%`;
        while (logs.length && raw >= logs[0].at) {
          const item = logs.shift();
          if (item.label) text.textContent = item.label;
          if (item.text) out(item.text, 'dim', line);
        }
        if (raw >= 1) {
          clearInterval(timer);
          line.classList.add('done');
          spin.textContent = '✓';
          text.textContent = opts.doneLabel || '完成';
          bar.textContent = '█'.repeat(16);
          pct.textContent = '100%';
          scrollBottom();
          resolve(true);
        }
      }, reduced ? 45 : 70);
    });
  }

  function clearScreen() {
    transcript = [];
    if (terminalEls) terminalEls.lines.replaceChildren();
  }

  function scrollBottom() {
    if (terminalEls) terminalEls.content.scrollTop = terminalEls.content.scrollHeight;
  }

  function ask(config) {
    stopTyping();
    setBusy(false);
    cur = config;
    historyIndex = history.length;
    if (!terminalEls) return;
    const { form, input, prompt, dock } = terminalEls;
    form.dataset.tone = config.tone || 'shell';
    prompt.textContent = config.prompt || '';
    input.type = config.kind === 'password' ? 'password' : 'text';
    input.inputMode = config.inputMode || 'text';
    input.value = '';
    input.placeholder = config.placeholder || '';
    input.autocomplete = 'off';
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('autocorrect', 'off');
    input.spellcheck = false;
    input.enterKeyHint = 'send';
    input.setAttribute('aria-label', config.ariaLabel || '终端输入');
    scrollBottom();
    const active = document.activeElement === input;
    const finePointer = window.matchMedia('(pointer:fine)').matches;
    if (active || terminalTouched || (finePointer && phase === 'terminal')) {
      requestAnimationFrame(() => input.focus({ preventScroll: true }));
    }
    const g = guide();
    if (g && dock) {
      g.focus(dock, { mood: 'point', soft: true, scroll: false });
      g.refresh();
    }
  }

  function handleSubmit(value) {
    if (!cur || busy) return;
    const config = cur;
    terminalTouched = true;
    if (config.remember && config.kind !== 'password') {
      const trimmed = value.trim();
      if (trimmed && history[history.length - 1] !== trimmed) history.push(trimmed);
      historyIndex = history.length;
    }
    if (config.echo !== false) {
      out(config.prompt + (config.kind === 'password' ? '' : value), 'typed');
    }
    config.handler(value, config);
    scrollBottom();
  }

  function mountTerminal() {
    clearWork();
    const top = document.createElement('div');
    top.className = 'app-top';
    const dots = document.createElement('span');
    dots.className = 'app-dots';
    dots.innerHTML = '<i></i><i></i><i></i>';
    const titleEl = document.createElement('span');
    titleEl.className = 'app-title';
    titleEl.textContent = `${platforms[selectedPlatform].label} · 模拟终端`;
    top.append(dots, titleEl);

    const body = document.createElement('div');
    body.className = 'app-body terminal-app';
    const pill = document.createElement('span');
    pill.className = 'step-pill';
    pill.textContent = 'TERMINAL / 亲手敲命令';
    const heading = document.createElement('div');
    heading.className = 'app-heading';
    heading.setAttribute('role', 'heading');
    heading.setAttribute('aria-level', '3');
    heading.textContent = '在终端里亲手敲一遍';
    const p = document.createElement('p');
    p.textContent = '跟着向导的提示输入命令，按回车执行。这里只是浏览器里的模拟终端，不会动你的电脑。';
    const shell = document.createElement('div');
    shell.className = 'terminal-shell';
    const bar = document.createElement('div');
    bar.className = 'terminal-bar';
    const termDots = document.createElement('span');
    termDots.className = 'terminal-dots';
    termDots.innerHTML = '<i></i><i></i><i></i>';
    const barName = document.createElement('span');
    barName.textContent = `${platforms[selectedPlatform].label.toLowerCase()} · sim-terminal`;
    const live = document.createElement('span');
    live.className = 'terminal-live';
    live.textContent = '浏览器内模拟';
    const lock = document.createElement('span');
    lock.id = 't-lock';
    lock.className = 'terminal-lock';
    lock.textContent = '执行中 · 已锁定输入';
    lock.hidden = true;
    bar.append(termDots, barName, live, lock);
    const content = document.createElement('div');
    content.className = 'terminal-content';
    content.setAttribute('role', 'log');
    content.setAttribute('aria-label', '终端输出');
    const lines = document.createElement('div');
    lines.id = 't-lines';
    lines.className = 't-lines';
    const dock = document.createElement('div');
    dock.id = 't-dock';
    dock.className = 'terminal-dock';
    const form = document.createElement('form');
    form.className = 't-form';
    form.dataset.tone = 'shell';
    form.autocomplete = 'off';
    const promptLabel = document.createElement('label');
    promptLabel.id = 't-prompt';
    promptLabel.className = 't-prompt';
    promptLabel.htmlFor = 't-input';
    const input = document.createElement('input');
    input.id = 't-input';
    input.className = 't-input';
    input.type = 'text';
    input.autocomplete = 'off';
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('autocorrect', 'off');
    input.spellcheck = false;
    input.setAttribute('aria-label', '终端输入');
    const enter = document.createElement('button');
    enter.type = 'submit';
    enter.className = 't-enter';
    enter.textContent = '回车';
    form.append(promptLabel, input, enter);
    dock.append(form);
    content.append(lines);
    shell.append(bar, content, dock);
    body.append(pill, heading, p, shell);
    setBottomNote(body, '在真实设备上，命令是在你的终端里执行的');
    work.append(top, body);

    terminalEls = { shell, content, lines, dock, form, input, submit: enter, prompt: promptLabel, live, lock };
    transcript.forEach((row) => appendLineEl(row));

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (busy) return;
      let value = input.value;
      if (typing) {
        value = typing.value;
        clearInterval(typing.timer);
        typing = null;
        form.classList.remove('is-typing');
      }
      input.value = '';
      handleSubmit(value);
    });
    content.addEventListener('click', (event) => {
      if (event.target.closest('button') || event.target.closest('input')) return;
      if (window.getSelection().toString()) return;
      input.focus({ preventScroll: true });
    });
    input.addEventListener('keydown', (event) => {
      if (typing && event.key !== 'Enter' && event.key !== 'ArrowUp' && event.key !== 'ArrowDown' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        stopTyping();
      }
      if (!cur || !cur.remember) return;
      if (event.key === 'ArrowUp') {
        if (!history.length) return;
        event.preventDefault();
        historyIndex = Math.max(0, historyIndex - 1);
        input.value = history[historyIndex] || '';
      } else if (event.key === 'ArrowDown') {
        if (!history.length) return;
        event.preventDefault();
        historyIndex = Math.min(history.length, historyIndex + 1);
        input.value = historyIndex === history.length ? '' : history[historyIndex];
      }
    });
    input.addEventListener('focus', () => {
      if (!window.SSHGuide || root.dataset.phase !== 'terminal') return;
      const settle = () => {
        if (document.activeElement !== input) return;
        window.SSHGuide.refresh();
        scrollBottom();
      };
      window.setTimeout(settle, 220);
      if (window.SSHGuide.isMobile && window.SSHGuide.isMobile()) window.setTimeout(settle, 520);
    });
    scrollBottom();
    guide()?.refresh();
  }

  function seedBanner() {
    if (selectedPlatform === 'windows') {
      out(['Windows PowerShell', '版权所有 (C) Microsoft Corporation。保留所有权利。'], 'banner');
    } else if (selectedPlatform === 'termux') {
      out(['Welcome to Termux!', 'Docs: https://termux.dev/docs'], 'banner');
    } else {
      out(['Linux linux-lab 6.8.0-51-generic #1 SMP PREEMPT_DYNAMIC', 'Last login: Mon Dec 15 10:24:11 2026 from 203.0.113.1'], 'banner');
    }
    out('（模拟终端：所有操作都只发生在这个页面里，不会执行真实命令。）', 'dim');
    out('');
  }

  function beginTerminal() {
    guide()?.clearBadge?.();
    resetMachine();
    setPhase('terminal');
    updateProgress(2);
    mountTerminal();
    seedBanner();
    localPrompt();
    requestAnimationFrame(() => {
      const lab = $('#lab');
      const mobile = window.matchMedia('(max-width:767px)').matches;
      if (lab && !mobile) {
        lab.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
        setTimeout(() => {
          if (terminalEls && phase === 'terminal') guide()?.ensureVisible(terminalEls.dock, false);
          guide()?.refresh();
        }, reduced ? 60 : 520);
      } else {
        if (terminalEls) guide()?.ensureVisible(terminalEls.dock, false);
        guide()?.refresh();
      }
    });
  }

  /* ---------- 本地终端 ---------- */

  function localPrompt() {
    remoteCtx = null;
    let promptText = 'you@linux-lab:~$ ';
    if (selectedPlatform === 'windows') promptText = 'PS C:\\Users\\you> ';
    else if (selectedPlatform === 'termux') promptText = '~ $ ';
    updateLocalHint();
    ask({
      prompt: promptText,
      tone: 'shell',
      remember: true,
      kind: 'text',
      ariaLabel: '本地终端命令输入',
      handler: (value) => handleLocalCommand(value.trim()),
    });
  }

  function updateLocalHint() {
    const p = platforms[selectedPlatform];
    setTip(p.tip);
    if (selectedPlatform === 'windows') {
      if (!installed) {
        setHint('<p>先在 PowerShell 里安装 ssh-tool。输入下面命令并按<strong>回车</strong>（命令很长，可以点按钮填入）：</p><code class="hint-code">' + esc(WIN_INSTALL) + '</code>', WIN_INSTALL, '命令有点长，点「帮我输入」再自己按回车。');
        setFacts([['客户端', 'Windows PowerShell'], ['状态', '尚未安装 ssht'], ['网络', '不联网']]);
      } else {
        setHint('<p>安装完成，新的终端已经认识 <code>ssht</code> 了。输入 <code>ssht</code> 回车，打开主菜单：</p>', 'ssht', '装好了！输入 ssht 回车打开菜单。');
        setFacts([['客户端', 'Windows PowerShell'], ['状态', 'ssht 已安装'], ['网络', '不联网']]);
      }
      return;
    }
    if (selectedPlatform === 'termux') {
      if (!termuxUpdated) {
        setHint('<p>Termux 第一次使用，先更新软件源并升级已有软件包。输入命令并回车：</p><code class="hint-code">pkg update -y &amp;&amp; pkg upgrade -y</code>', 'pkg update -y && pkg upgrade -y', '先更新软件源，照着提示输入命令。');
        setFacts([['客户端', 'Android Termux'], ['步骤', '1/5 更新软件源'], ['网络', '不联网']]);
      } else if (!termuxCurl) {
        setHint('<p>软件源更新好了。接着安装 <code>curl</code>，后面下载安装脚本要用：</p><code class="hint-code">pkg install -y curl</code>', 'pkg install -y curl', '接着安装 curl，进度条是模拟的。');
        setFacts([['客户端', 'Android Termux'], ['步骤', '2/5 安装 curl'], ['网络', '不联网']]);
      } else if (!installed) {
        setHint('<p>现在执行官方安装脚本，它会下载并安装 ssh-tool：</p><code class="hint-code">' + esc(LINUX_INSTALL) + '</code>', LINUX_INSTALL, '现在下载并安装 ssh-tool，等进度跑完。');
        setFacts([['客户端', 'Android Termux'], ['步骤', '3/5 安装 ssh-tool'], ['网络', '不联网']]);
      } else if (!sourced) {
        setHint('<p>ssht 装好了，但 Termux 还没重新加载配置。输入下面命令（或关掉 Termux 重开）：</p><code class="hint-code">source ~/.bashrc</code>', 'source ~/.bashrc', '输入 source ~/.bashrc 让 ssht 生效。');
        setFacts([['客户端', 'Android Termux'], ['步骤', '4/5 让 PATH 生效'], ['状态', '已安装 ssht']]);
      } else {
        setHint('<p>准备完成！输入 <code>ssht</code> 回车，打开主菜单：</p>', 'ssht', '准备就绪！输入 ssht 打开菜单。');
        setFacts([['客户端', 'Android Termux'], ['状态', '可以开始'], ['ssht', 'v1.2.2']]);
      }
      return;
    }
    if (!installed) {
      setHint('<p>在终端里输入安装命令，然后按<strong>回车</strong>：</p><code class="hint-code">' + esc(LINUX_INSTALL) + '</code><p class="hint-sub">想先检查 ssh 客户端，也可以输入 ssh -V。</p>', LINUX_INSTALL, '输入安装命令，命令长就点「帮我输入」，最后自己按回车。');
      setFacts([['客户端', 'Linux 终端'], ['状态', '尚未安装 ssht'], ['网络', '不联网']]);
    } else if (!sourced) {
      setHint('<p>脚本装好了，但当前终端还没重新加载 PATH，所以暂时找不到 <code>ssht</code>。输入下面命令让它生效：</p><code class="hint-code">source ~/.bashrc</code>', 'source ~/.bashrc', 'ssht 装好了，先 source ~/.bashrc 刷新一下。');
      setFacts([['客户端', 'Linux 终端'], ['状态', '已安装 ssht'], ['下一步', 'source ~/.bashrc']]);
    } else {
      setHint('<p>可以启动了。输入 <code>ssht</code> 回车，打开主菜单：</p>', 'ssht', '可以启动了！输入 ssht 回车。');
      setFacts([['客户端', 'Linux 终端'], ['状态', '可以开始'], ['ssht', 'v1.2.2']]);
    }
  }

  function handleLocalCommand(value) {
    if (!value) {
      localPrompt();
      return;
    }
    if (value === 'clear' || value === 'cls') {
      clearScreen();
      localPrompt();
      return;
    }
    if (value === 'exit') {
      out('这是练习终端，练习还没结束，不能退出哦。', 'dim');
      localPrompt();
      return;
    }
    if (selectedPlatform === 'windows') {
      handlePowershellCommand(value);
      return;
    }
    const norm = value.replace(/\s+/g, ' ');
    if (norm === 'ssh -V') {
      out('OpenSSH_9.6p1 Ubuntu-3ubuntu13.11, OpenSSL 3.0.13 30 Jan 2024', 'dim');
      localPrompt();
      return;
    }
    if (norm === 'source ~/.bashrc' || norm === '. ~/.bashrc') {
      if (installed) sourced = true;
      localPrompt();
      return;
    }
    if (selectedPlatform === 'termux') {
      if (norm === 'pkg update -y && pkg upgrade -y' || norm === 'pkg update && pkg upgrade') {
        runTermuxUpdate();
        return;
      }
      if (norm === 'pkg install -y curl' || norm === 'pkg install curl') {
        if (!termuxUpdated) {
          out('先执行 pkg update -y && pkg upgrade -y 更新软件源，再安装 curl。', 'err');
          localPrompt();
          return;
        }
        runTermuxCurlInstall();
        return;
      }
    }
    if (norm === LINUX_INSTALL) {
      if (selectedPlatform === 'termux' && !termuxCurl) {
        out('bash: curl: command not found', 'err');
        localPrompt();
        return;
      }
      runInstaller();
      return;
    }
    if (norm === 'curl' || norm.startsWith('curl ')) {
      out(['bash: 这不是完整的安装命令。请把下面这行完整输入或粘贴：', LINUX_INSTALL], 'err');
      localPrompt();
      return;
    }
    const first = norm.split(' ')[0];
    if (first === 'ssht') {
      if (!installed) {
        out('bash: ssht: command not found', 'err');
        localPrompt();
        return;
      }
      if (!sourced) {
        out('bash: ssht: command not found', 'err');
        out('安装目录还没有进入当前终端的 PATH，先执行 source ~/.bashrc。', 'dim');
        localPrompt();
        return;
      }
      const rest = norm.slice(4).trim();
      if (!rest) {
        openSshtMenu();
        return;
      }
      handleSshtCli(rest);
      return;
    }
    if (first === 'ssh') {
      out('本练习只需要安装 ssht；想检查系统 SSH 客户端，可以输入 ssh -V。', 'dim');
      localPrompt();
      return;
    }
    out(`bash: ${first}: command not found`, 'err');
    localPrompt();
  }

  function handlePowershellCommand(value) {
    const norm = value.replace(/\s+/g, ' ').toLowerCase();
    if (norm === 'ssh -v') {
      out('OpenSSH_for_Windows_9.5p1, LibreSSL 3.8.2', 'dim');
      localPrompt();
      return;
    }
    if (norm === WIN_INSTALL.replace(/\s+/g, ' ').toLowerCase()) {
      runWindowsInstaller();
      return;
    }
    const tokens = value.trim().split(/\s+/);
    const first = tokens[0].toLowerCase();
    if (first === 'ssht') {
      if (!installed) {
        out('ssht : 无法将“ssht”项识别为 cmdlet、函数、脚本文件或可运行程序的名称。', 'err');
        localPrompt();
        return;
      }
      const rest = tokens.slice(1).join(' ');
      if (!rest) {
        openSshtMenu();
        return;
      }
      handleSshtCli(rest);
      return;
    }
    if (first === 'ssh') {
      out('本练习只需要安装 ssht；想检查系统 SSH 客户端，可以输入 ssh -V。', 'dim');
      localPrompt();
      return;
    }
    out(`${first} : 无法将“${first}”项识别为 cmdlet、函数、脚本文件或可运行程序的名称。`, 'err');
    localPrompt();
  }

  async function runTermuxUpdate() {
    const done = await simulatedTask({
      pauseMs: 220,
      duration: 2500,
      label: '更新软件源索引',
      doneLabel: '软件源已更新',
      logs: [
        { at: 0.08, text: 'Checking availability of current mirror: ok' },
        { at: 0.28, text: 'Hit:1 https://packages.termux.dev/apt/termux-main stable InRelease' },
        { at: 0.55, label: '读取软件包列表', text: 'Reading package lists... Done' },
        { at: 0.78, label: '升级已安装的软件包', text: 'Building dependency tree... Done' },
      ],
    });
    if (!done) return;
    out('0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.', 'dim');
    termuxUpdated = true;
    localPrompt();
  }

  async function runTermuxCurlInstall() {
    const done = await simulatedTask({
      pauseMs: 200,
      duration: 2100,
      label: '下载 curl 8.11.1',
      doneLabel: 'curl 安装完成',
      logs: [
        { at: 0.12, text: 'Reading package lists... Done' },
        { at: 0.32, label: '解析依赖', text: 'The following NEW packages will be installed: curl' },
        { at: 0.58, label: '下载 curl (412 kB)', text: 'Get:1 https://packages.termux.dev/apt/termux-main stable/main arm64 curl arm64 8.11.1 [412 kB]' },
        { at: 0.82, label: '解包并配置', text: 'Setting up curl (8.11.1) ...' },
      ],
    });
    if (!done) return;
    termuxCurl = true;
    localPrompt();
  }

  async function runInstaller() {
    const installPath = selectedPlatform === 'termux' ? '$PREFIX/bin/ssht' : '~/.local/bin/ssht';
    const done = await simulatedTask({
      pauseMs: 240,
      duration: 3000,
      label: '下载 install.sh',
      doneLabel: '安装包下载完成',
      logs: [
        { at: 0.1, text: '[1/4] 解析安装脚本：https://raw.githubusercontent.com/Hui40/ssh-tool/main/install.sh' },
        { at: 0.32, label: '下载 ssh-tool v1.2.2 (2.4 MB)', text: '[2/4] 下载 ssh-tool v1.2.2 (2.4 MB) ...' },
        { at: 0.56, label: '校验脚本完整性', text: '[3/4] 校验脚本语法 ... 通过' },
        { at: 0.8, label: '写入可执行文件', text: `[4/4] 写入 ${installPath} 并设置可执行权限 ...` },
      ],
    });
    if (!done) return;
    out('[成功] ssh-tool 安装完成', 'ok');
    out('[提示] 请执行 source ~/.bashrc 或重新打开终端，然后运行 ssht', 'dim');
    installed = true;
    sourced = false;
    localPrompt();
  }

  async function runWindowsInstaller() {
    const done = await simulatedTask({
      pauseMs: 240,
      duration: 2900,
      label: '下载 install.ps1',
      doneLabel: '安装包下载完成',
      logs: [
        { at: 0.1, text: '[1/4] 下载 install.ps1 ...' },
        { at: 0.3, label: '下载 ssh-tool v1.2.2 (2.4 MB)', text: '[2/4] 下载 ssh-tool v1.2.2 ...' },
        { at: 0.56, label: '校验脚本语法', text: '[3/4] 校验脚本语法 ... 通过' },
        { at: 0.82, label: '写入 ssht.cmd', text: 'C:\\Users\\you\\bin\\ssht.cmd' },
      ],
    });
    if (!done) return;
    out('[成功] ssh-tool 安装完成', 'ok');
    out('[提示] 请关闭并重新打开 PowerShell 后再运行 ssht', 'dim');
    out('（模拟：已为你重新打开终端，新的 PATH 已生效）', 'dim');
    installed = true;
    sourced = true;
    localPrompt();
  }

  /* ---------- ssht 交互菜单 ---------- */

  function markers(host) {
    const list = [];
    if (host.password) list.push('[密码]');
    if (host.key) list.push('[密钥]');
    return list.join(' ');
  }

  function openSshtMenu() {
    showMainMenu(true);
  }

  function mainMenuGuide() {
    if (finished) {
      const alias = hosts[0] ? hosts[0].alias : '别名';
      return {
        html: `<p><strong>练习完成！</strong>可以输入 <code>0</code> 退出 ssht，回到本地终端再敲 <code>ssht ${esc(alias)}</code> 直接连接。</p>`,
        fill: '0',
      };
    }
    if (!hosts.length) {
      return { html: '<p>主菜单打开了。第一次使用，先输入 <code>1</code> 回车，进入「连接服务器」新增主机。</p>', fill: '1' };
    }
    if (!flags.key && flags.password) {
      return { html: '<p>密码登录已经练过了。输入 <code>2</code> 回车进入 SSH 管理，生成一把密钥。</p>', fill: '2' };
    }
    if (flags.key) {
      return { html: '<p>密钥已经绑定好了。输入 <code>1</code> 回车，再到列表里选主机，这次会直接用密钥登录。</p>', fill: '1' };
    }
    if (hosts.some((h) => h.key)) {
      return { html: '<p>主机后面应该出现 <code>[密钥]</code> 了。输入 <code>1</code> 回车，再到列表里选主机。</p>', fill: '1' };
    }
    return { html: '<p>现在输入 <code>1</code> 回车，进入连接列表，用刚保存的主机开始第一次连接。</p>', fill: '1' };
  }

  function promptMainMenu() {
    const guide = mainMenuGuide();
    setHint(guide.html, guide.fill);
    setFacts([
      ['客户端', platforms[selectedPlatform].short],
      ['主机数', `${hosts.length} 台`],
      ['认证', flags.key ? '密钥已练' : flags.password ? '密码已练' : '未开始'],
    ]);
    ask({
      prompt: ' 请选择 [1-3/h/0]: ',
      tone: 'menu',
      ariaLabel: 'ssht 主菜单选项',
      handler: (raw) => {
        const v = raw.trim();
        const key = v.toLowerCase();
        if (key === '') { promptMainMenu(); return; }
        if (key === '1') { showHostList(true); return; }
        if (key === '2') { showManage(true); return; }
        if (key === '3') { enterSettings(true); return; }
        if (key === 'h') { showRecent(); return; }
        if (key === '0' || key === 'q') {
          out('[成功] 再见！', 'ok');
          out('');
          localPrompt();
          return;
        }
        if (key === '?') {
          out(['主菜单按键：', '  1  连接服务器    2  SSH 管理    3  设置与关于', '  h  常用主机      0  退出        ?  帮助'], 'dim');
          promptMainMenu();
          return;
        }
        out(`无效输入: ${v}`, 'err');
        promptMainMenu();
      },
    });
  }

  function showMainMenu(print = true) {
    if (print) {
      out([
        ` ssht ─────────────────────────────── v1.2.2 · ${hosts.length} 台主机 · 密钥策略: accept-new`,
        '  1  连接服务器',
        '  2  SSH 管理',
        '  3  设置与关于',
        '  h  常用主机',
        '  0  退出',
        ' ────────────────────────────────────────────────────────────',
        ' [1-3] 进入  [h] 常用主机  [0] 退出  [?] 帮助',
      ], 'menu');
    }
    promptMainMenu();
  }

  function hostListGuide() {
    if (!hosts.length) {
      return { html: '<p>列表是空的。输入 <code>n</code> 回车，新增第一台主机。</p>', fill: 'n' };
    }
    if (hosts.some((h) => h.key)) {
      return { html: '<p>主机后面出现了 <code>[密钥]</code> 标记。输入 <code>1</code> 回车，这次不用密码。</p>', fill: '1' };
    }
    return { html: '<p>选择刚保存的主机：输入 <code>1</code> 回车开始连接。</p>', fill: '1' };
  }

  function promptHostList() {
    const guide = hostListGuide();
    setHint(guide.html, guide.fill);
    setFacts([
      ['位置', '连接服务器'],
      ['主机数', `${hosts.length} 台`],
      ['认证', flags.key ? '密钥已练' : flags.password ? '密码已练' : '未开始'],
    ]);
    ask({
      prompt: hosts.length ? ` 请选择 [1-${hosts.length}/n/m/0]: ` : ' 请选择 [n/m/0]: ',
      tone: 'menu',
      ariaLabel: 'ssht 连接列表选项',
      handler: (raw) => {
        const v = raw.trim();
        const key = v.toLowerCase();
        if (key === '') { promptHostList(); return; }
        if (/^\d+$/.test(key)) {
          const index = Number(key);
          if (hosts[index - 1]) { connectHost(hosts[index - 1], { returnMode: 'menu' }); return; }
          out(`无效输入: ${v}`, 'err');
          promptHostList();
          return;
        }
        if (key === 'n') { addHostFlow(); return; }
        if (key === '0' || key === 'q') { showMainMenu(true); return; }
        if (key === '?') {
          out(['连接列表按键：数字 连接  n 新增  ? 帮助  0 返回'], 'dim');
          promptHostList();
          return;
        }
        if (key === 'm') {
          out('临时连接需要手动输入地址。本练习先用 n 新增并保存，之后随时可以按编号连接。', 'dim');
          promptHostList();
          return;
        }
        if (['e', 'd', 'f', 's'].includes(key)) {
          out(`本模拟器聚焦主线体验，${key} 功能不展开；试试数字连接、n 新增或 0 返回。`, 'dim');
          promptHostList();
          return;
        }
        out(`无效输入: ${v}`, 'err');
        promptHostList();
      },
    });
  }

  function showHostList(print = true) {
    if (print) {
      if (!hosts.length) {
        out(['', '  还没有保存的主机', '', '   n  新增第一台', '   m  临时连接（不保存）'], 'menu');
      } else {
        out(['', ` 连接服务器 ──────────────────────────── 共 ${hosts.length} 台 · 排序: 最近`], 'menu');
        hosts.forEach((h, i) => {
          const mark = markers(h);
          out(`  ${i + 1}  ${h.alias}    ${h.user}@${h.host}:${h.port}${mark ? '  ' + mark : ''}`, 'menu');
        });
        out(' ────────────────────────────────────────────────────────────', 'menu');
        out(' [数字] 连接  [n] 新增  [m] 临时  [e] 编辑  [d] 删除  [f] 筛选  [s] 排序  [?] 帮助  [0] 返回', 'menu');
      }
    }
    promptHostList();
  }

  /* ---------- 新增主机 ---------- */

  function parseHostInput(raw) {
    const s = raw.trim();
    if (!s) return null;
    let host = null;
    let port = null;
    let user = null;
    let m = s.match(/^ssh:\/\/(?:([^@/\s]+)@)?([^:/\s]+)(?::(\d+))?\/?$/i);
    if (m) {
      user = m[1] || null;
      host = m[2];
      port = m[3] ? Number(m[3]) : null;
    } else if (/^ssh\s+/i.test(s)) {
      const tokens = s.replace(/^ssh\s+/i, '').trim().split(/\s+/);
      let target = null;
      for (let i = 0; i < tokens.length; i++) {
        if (tokens[i] === '-p' && tokens[i + 1]) {
          port = Number(tokens[i + 1]);
          i++;
          continue;
        }
        if (tokens[i].startsWith('-')) continue;
        if (!target) target = tokens[i];
      }
      if (!target) return null;
      m = target.match(/^(?:([^@\s]+)@)?([^:\s]+)(?::(\d+))?$/);
      if (!m) return null;
      user = m[1] || null;
      host = m[2];
      if (port === null && m[3]) port = Number(m[3]);
    } else {
      m = s.match(/^(?:([^@\s:]+)@)?([^:\s]+):(\d+)$/);
      if (m) {
        user = m[1] || null;
        host = m[2];
        port = Number(m[3]);
      } else {
        m = s.match(/^(?:([^@\s]+)@)?([^:/\s]+)$/);
        if (!m) return null;
        user = m[1] || null;
        host = m[2];
      }
    }
    if (!host || /\s/.test(host)) return null;
    if (port !== null && (!Number.isInteger(port) || port < 1 || port > 65535)) return null;
    return { host, port, user };
  }

  function addHostFlow() {
    draft = {};
    askAlias();
  }

  function askAlias() {
    setHint(`<p>给这台服务器起个本地别名，方便以后按名字找。可以直接填刚才设置的别名：<strong>${esc(server.alias)}</strong>。</p>`, server.alias);
    setFacts([['步骤', '新增主机 1/5'], ['虚拟服务器', server.alias], ['地址', server.host]]);
    ask({
      prompt: '别名(如 我的小鸡): ',
      tone: 'menu',
      ariaLabel: '主机别名',
      handler: (raw) => {
        const alias = raw.trim();
        if (!alias) { out('别名不能为空。', 'err'); askAlias(); return; }
        if (/[|\n]/.test(alias)) { out('别名不能包含 | 或换行。', 'err'); askAlias(); return; }
        if (hosts.some((h) => h.alias === alias)) { out(`[错误] 已存在同名主机：${alias}`, 'err'); askAlias(); return; }
        draft.alias = alias;
        askHostInput();
      },
    });
  }

  function askHostInput() {
    setHint(`<p>输入虚拟服务器的地址：<strong>${esc(server.host)}</strong>。也可以粘贴整条 <code>ssh</code> 命令，ssht 会自动拆出地址、端口和用户。</p>`, server.host);
    setFacts([['步骤', '新增主机 2/5'], ['期望地址', server.host], ['端口', String(server.port)]]);
    ask({
      prompt: '主机/IP（可粘贴 ssh 命令）: ',
      tone: 'menu',
      ariaLabel: '主机地址或 ssh 命令',
      handler: (raw) => {
        if (!raw.trim()) { out('主机/IP 不能为空。', 'err'); askHostInput(); return; }
        const parsed = parseHostInput(raw);
        if (!parsed) { out('无法识别这个地址。请输入主机/IP，或粘贴 ssh 命令。', 'err'); askHostInput(); return; }
        if (parsed.host.toLowerCase() !== server.host.toLowerCase()) {
          out(['[提示] 找不到这个地址对应的练习服务器。', `虚拟服务器的地址是 ${server.host}，请重新输入。`], 'err');
          askHostInput();
          return;
        }
        if (parsed.port !== null && parsed.port !== server.port) {
          out(`[提示] 虚拟服务器的 SSH 端口是 ${server.port}，请检查命令或地址里的端口。`, 'err');
          askHostInput();
          return;
        }
        if (parsed.user && parsed.user !== server.user) {
          out(`[提示] 虚拟服务器的登录用户名是 ${server.user}，请检查命令里的用户名。`, 'err');
          askHostInput();
          return;
        }
        draft.host = server.host;
        draft.parsedPort = parsed.port;
        draft.parsedUser = parsed.user;
        askPort();
      },
    });
  }

  function askPort() {
    const def = draft.parsedPort ?? 22;
    setHint(def === server.port
      ? `<p>端口直接按<strong>回车</strong>使用默认值 <code>${def}</code>。</p>`
      : `<p>输入虚拟服务器的 SSH 端口：<code>${server.port}</code>。</p>`, String(def === server.port ? def : server.port));
    setFacts([['步骤', '新增主机 3/5'], ['默认端口', String(def)], ['虚拟服务器端口', String(server.port)]]);
    ask({
      prompt: `端口[${def}]: `,
      tone: 'menu',
      ariaLabel: '端口',
      inputMode: 'numeric',
      handler: (raw) => {
        const t = raw.trim();
        const port = t === '' ? def : Number(t);
        if (!Number.isInteger(port) || port < 1 || port > 65535) { out('端口必须是 1-65535 的整数。', 'err'); askPort(); return; }
        if (port !== server.port) {
          out(`[提示] 虚拟服务器的 SSH 端口是 ${server.port}，请重新输入。`, 'err');
          askPort();
          return;
        }
        draft.port = port;
        askUser();
      },
    });
  }

  function askUser() {
    const def = draft.parsedUser ?? 'root';
    setHint(def === server.user
      ? `<p>用户名直接按<strong>回车</strong>使用默认值 <code>${def}</code>。</p>`
      : `<p>输入虚拟服务器的登录用户名：<code>${server.user}</code>。</p>`, server.user);
    setFacts([['步骤', '新增主机 4/5'], ['默认用户', def], ['虚拟服务器用户', server.user]]);
    ask({
      prompt: `用户名[${def}]: `,
      tone: 'menu',
      ariaLabel: '登录用户名',
      handler: (raw) => {
        const t = raw.trim();
        const user = t === '' ? def : t;
        if (!user || /\s/.test(user)) { out('用户名不能为空或包含空格。', 'err'); askUser(); return; }
        if (user !== server.user) {
          out(`[提示] 虚拟服务器的登录用户名是 ${server.user}，请重新输入。`, 'err');
          askUser();
          return;
        }
        draft.user = user;
        askAuth();
      },
    });
  }

  function askAuth() {
    out(['', '  认证方式', '    1  密码连接（默认）', '    2  密钥连接（推荐）'], 'menu');
    setHint('<p>先练习密码登录，输入 <code>1</code> 回车（也可以直接按回车用默认值）。</p>', '1');
    setFacts([['步骤', '新增主机 · 认证方式'], ['密码连接', '1（默认）'], ['密钥连接', '2（推荐）']]);
    ask({
      prompt: '选择[1-2]: ',
      tone: 'menu',
      ariaLabel: '认证方式',
      handler: (raw) => {
        const v = raw.trim();
        if (v === '' || v === '1') { askSavePassword(); return; }
        if (v === '2') {
          if (!keys.length) {
            out(['[提示] 还没有可用的私钥。', '先选 1 用密码登录；之后到「SSH 管理 → 1 生成 SSH 密钥」生成，再用「配置免密登录」绑定。'], 'dim');
            askAuth();
            return;
          }
          out('[提示] 密钥绑定请走「SSH 管理 → 2 配置免密登录」；这里先用 1 把主机保存下来。', 'dim');
          askAuth();
          return;
        }
        out(`无效输入: ${v}`, 'err');
        askAuth();
      },
    });
  }

  function askSavePassword() {
    setHint('<p>输入你在创建虚拟服务器时设置的<strong>练习密码</strong>。输入时终端不会显示字符，这是正常的。</p>', server.password);
    setFacts([['步骤', '新增主机 5/5'], ['密码来源', '第 1 步设置'], ['显示', '不回显']]);
    ask({
      prompt: '登录密码（回车跳过，不显示）: ',
      tone: 'menu',
      kind: 'password',
      ariaLabel: '登录密码',
      handler: (raw) => {
        if (raw === '') {
          out('[提示] 已跳过保存密码。连接时会再问你一次密码。', 'dim');
          draft.password = null;
          finishAddHost();
          return;
        }
        if (raw !== server.password) {
          out('[提示] 密码和虚拟服务器不一致，请重新输入刚才设置的练习密码。', 'err');
          askSavePassword();
          return;
        }
        draft.password = server.password;
        finishAddHost();
      },
    });
  }

  function finishAddHost() {
    const host = {
      alias: draft.alias,
      host: draft.host,
      port: draft.port,
      user: draft.user,
      password: draft.password,
      key: null,
      keyAuthorized: false,
      keyPub: '',
      lastUsed: 0,
      connected: false,
    };
    draft = null;
    hosts.push(host);
    logs.push({ time: nowStamp(), action: `add ${host.alias} -> ${host.user}@${host.host}:${host.port}` });
    out(`[成功] 已保存主机 ${host.alias}`, 'ok');
    askConnectNow(host);
  }

  function askConnectNow(host) {
    setHint('<p>主机保存好了。直接按<strong>回车</strong>（默认 Y）现在就连接它。</p>', 'y');
    setFacts([['主机', host.alias], ['目标', `${host.user}@${host.host}:${host.port}`], ['标记', markers(host)]]);
    ask({
      prompt: '现在连接这台主机？ [Y/n]: ',
      tone: 'menu',
      ariaLabel: '是否现在连接',
      handler: (raw) => {
        const v = raw.trim().toLowerCase();
        if (v === '' || v === 'y' || v === 'yes') { connectHost(host, { returnMode: 'menu' }); return; }
        if (v === 'n' || v === 'no') { showHostList(true); return; }
        out(`无效输入: ${raw.trim()}`, 'err');
        askConnectNow(host);
      },
    });
  }

  /* ---------- 连接与远程 Shell ---------- */

  async function connectHost(host, ctx) {
    const token = runToken;
    setBusy(true);
    out('');
    out(`连接 ${host.alias} → ${host.user}@${host.host}:${host.port}`, 'banner');
    const ok = await simulateSpinner({ token, duration: 680, label: `正在连接 ${host.host}:${host.port} ...` });
    if (!ok || !alive(token)) return;
    if (!knownHosts.includes(host.host)) {
      knownHosts.push(host.host);
      out(`Warning: Permanently added '${host.host}' (ED25519) to the list of known hosts.`, 'dim');
    }
    if (!host.key && !host.password) { askConnectPassword(host, ctx); return; }
    if (host.key) {
      out(`[信息] 已绑定私钥，使用 ssh -i ${host.key} 登录`, 'dim');
    } else {
      const helper = selectedPlatform === 'windows' ? 'plink' : 'sshpass -e';
      out(`[信息] 使用 ${helper} 自动填入已保存的密码`, 'dim');
    }
    connectHostSucceeded(host, host.key ? 'key' : 'password', ctx);
  }

  function connectHostSucceeded(host, auth, ctx) {
    host.lastUsed = Date.now();
    host.connected = true;
    logs.push({ time: nowStamp(), action: `connect ${host.alias} -> ${host.user}@${host.host}:${host.port}${auth === 'key' ? ' (key)' : ''}` });
    enterRemoteShell(host, auth, ctx);
  }

  function askConnectPassword(host, ctx, first = true) {
    if (first) setHint(`<p>这台主机没有保存密码，SSH 会再问你一次。输入创建服务器时设置的练习密码（输入时不显示）。</p>`, server.password);
    ask({
      prompt: `${host.user}@${host.host}'s password: `,
      tone: 'menu',
      kind: 'password',
      ariaLabel: 'SSH 登录密码',
      handler: (raw) => {
        if (raw !== server.password) {
          out('Permission denied, please try again.', 'err');
          askConnectPassword(host, ctx, false);
          return;
        }
        connectHostSucceeded(host, 'password', ctx);
      },
    });
  }

  function enterRemoteShell(host, auth, ctx) {
    if (auth === 'key') flags.key = true;
    else flags.password = true;
    remoteCtx = { host, auth, ctx };
    out('[信息] 已登录，当前在服务器 Shell 中（输入 exit 返回）。', 'dim');
    out('Welcome to Ubuntu 24.04.2 LTS (GNU/Linux 6.8.0-51-generic x86_64)', 'banner');
    out(' * Documentation:  https://help.ubuntu.com', 'dim');
    out('Last login: Mon Dec 15 10:24:11 2026 from 203.0.113.1', 'dim');
    promptRemote();
  }

  function promptRemote() {
    if (!remoteCtx) return;
    const { host, auth } = remoteCtx;
    const isRoot = host.user === 'root';
    const promptText = `${host.user}@practice-server:~${isRoot ? '#' : '$'} `;
    if (auth === 'key') {
      setHint('<p>这次没有输入密码，密钥直接通过了验证。输入 <code>exit</code> 回车，结束这次 SSH 会话。</p>', 'exit');
    } else {
      setHint('<p>已经连进服务器了。可以试试 <code>whoami</code>、<code>ls</code>，然后输入 <code>exit</code> 回车退回 ssht。</p>', 'exit');
    }
    setFacts([
      ['状态', '已连接'],
      ['认证', auth === 'key' ? '密钥' : '密码'],
      ['目标', `${host.user}@${host.host}`],
    ]);
    ask({
      prompt: promptText,
      tone: 'shell',
      remember: true,
      ariaLabel: '远程服务器 Shell 输入',
      handler: (raw) => handleRemoteCommand(raw.trim(), remoteCtx),
    });
  }

  function handleRemoteCommand(value, ctx) {
    if (!ctx) return;
    const { host, ctx: returnCtx } = ctx;
    if (!value) { promptRemote(); return; }
    if (value === 'clear') { clearScreen(); promptRemote(); return; }
    if (value === 'exit' || value === 'logout') {
      out('logout', 'dim');
      out(`Connection to ${host.host} closed.`, 'dim');
      remoteCtx = null;
      if (returnCtx.returnMode === 'shell') {
        out('');
        localPrompt();
        if (flags.key) finish(true);
        return;
      }
      showMainMenu(true);
      if (flags.key) {
        finish();
      } else if (flags.password) {
        setHint('<p><strong>密码登录完成！</strong>接下来练更推荐的密钥登录。输入 <code>2</code> 回车，进入 SSH 管理。</p>', '2');
      }
      return;
    }
    if (value === 'whoami') { out(host.user); promptRemote(); return; }
    if (value === 'hostname') { out('practice-server'); promptRemote(); return; }
    if (value === 'pwd') { out(host.user === 'root' ? '/root' : `/home/${host.user}`); promptRemote(); return; }
    if (value === 'ls' || value === 'ls -a' || value === 'ls -la') {
      const items = ['.bashrc', '.profile'];
      if (host.keyAuthorized) items.push('.ssh');
      if (value === 'ls') out(items.join('  '));
      else out(items.map((item) => `${item === '.ssh' ? 'drwx------' : '-rw-r--r--'} 1 ${host.user} ${host.user} ${item === '.ssh' ? '4096' : '220'} Dec 15 10:20 ${item}`).join('\n'), 'dim');
      promptRemote();
      return;
    }
    if (/^cat\s+.*authorized_keys$/.test(value)) {
      if (host.keyAuthorized && host.keyPub) out(host.keyPub);
      else out(`cat: ${host.user === 'root' ? '/root' : `/home/${host.user}`}/.ssh/authorized_keys: No such file or directory`, 'err');
      promptRemote();
      return;
    }
    if (value === 'help') {
      out('可以试试：whoami、hostname、ls、cat ~/.ssh/authorized_keys、exit', 'dim');
      promptRemote();
      return;
    }
    const first = value.split(/\s+/)[0];
    out(`bash: ${first}: command not found`, 'err');
    promptRemote();
  }

  /* ---------- SSH 管理 ---------- */

  function manageGuide() {
    const bound = hosts.some((h) => h.key);
    if (!keys.length) {
      return { html: '<p>这里管理密钥。输入 <code>1</code> 回车，生成一把 SSH 密钥。</p>', fill: '1' };
    }
    if (!bound) {
      return { html: '<p>密钥已经生成，但还没装到服务器。输入 <code>2</code> 回车，配置免密登录。</p>', fill: '2' };
    }
    return { html: '<p>密钥已经绑定好了。输入 <code>0</code> 返回主菜单，再按 <code>1</code> 去连接服务器。</p>', fill: '0' };
  }

  function promptManage() {
    const guide = manageGuide();
    setHint(guide.html, guide.fill);
    setFacts([
      ['位置', 'SSH 管理'],
      ['本地密钥', keys.length ? `${keys.length} 把` : '还没有'],
      ['主机绑定', hosts.some((h) => h.key) ? '已绑定' : '未绑定'],
    ]);
    ask({
      prompt: ' 请选择 [1-8/0]: ',
      tone: 'menu',
      ariaLabel: 'SSH 管理菜单选项',
      handler: (raw) => {
        const v = raw.trim();
        const key = v.toLowerCase();
        if (key === '') { promptManage(); return; }
        if (key === '1') { generateKeyFlow(); return; }
        if (key === '2') { configPasswordlessFlow(); return; }
        if (key === '3') { keyToolsMenu(true); return; }
        if (key === '4' || key === '5') {
          if (!knownHosts.length) {
            out('known_hosts 目前是空的。成功连接一台主机后，这里会记录它的主机密钥。', 'dim');
          } else {
            out(` known_hosts ──────────────────────────── 共 ${knownHosts.length} 条`, 'menu');
            knownHosts.forEach((h, i) => out(`  ${i + 1}  ${h}  (ED25519 SHA256:training-only-fingerprint)`, 'menu'));
            out(`提示：命令行也可以清理缓存，例如 ssht clean ${knownHosts[0]}`, 'dim');
          }
          promptManage();
          return;
        }
        if (key === '6') {
          out([' ~/.ssh/config 目前为空。', ' 完整版可在这里查看、编辑、新增 Host 块和校验语法。'], 'dim');
          promptManage();
          return;
        }
        if (key === '7') {
          if (selectedPlatform === 'windows') out('Windows 没有 POSIX 权限位，ssht 依赖当前用户目录的访问控制（ACL）。', 'dim');
          else out('[成功] ~/.ssh 权限正常：~/.ssh 700，数据文件 600，私钥 600。', 'ok');
          promptManage();
          return;
        }
        if (key === '8') { printLogs(); promptManage(); return; }
        if (key === '0' || key === 'q') { showMainMenu(true); return; }
        if (key === '?') {
          out('输入 1-8 选择功能，0 返回主菜单。', 'dim');
          promptManage();
          return;
        }
        out(`无效输入: ${v}`, 'err');
        promptManage();
      },
    });
  }

  function showManage(print = true) {
    updateProgress(3);
    if (print) {
      out([
        ' SSH 管理 ──────────────────────────── 密钥 · 缓存 · 配置',
        '  密钥与凭据',
        '   1  生成 SSH 密钥',
        '   2  配置免密登录',
        '   3  密钥连接工具（绑定 / 安装 / 管理）',
        '  主机与缓存',
        '   4  清理 known_hosts 缓存',
        '   5  查看 known_hosts',
        '   6  管理 SSH 配置',
        '  维护',
        '   7  ~/.ssh 权限检查',
        '   8  操作日志',
        '   0  返回',
      ], 'menu');
    }
    promptManage();
  }

  function printLogs() {
    if (!logs.length) { out('还没有操作日志。', 'dim'); return; }
    out(` ~/.ssh/ssht.log（最近 ${Math.min(logs.length, 50)} 条）`, 'menu');
    logs.slice(-50).forEach((item) => out(`${item.time}\t${item.action}`, 'dim'));
  }

  /* ---------- 生成密钥 ---------- */

  function generateKeyFlow() {
    const dk = { type: 'ed25519', comment: '', path: '', passphrase: false };
    out('');
    out(' 生成 SSH 密钥 ────────────────────────────', 'menu');

    const defaultPath = () => `~/.ssh/id_${dk.type === 'rsa' ? 'rsa' : 'ed25519'}`;

    function askConfirm() {
      setHint('<p>密钥生成好了。直接按<strong>回车</strong>（默认 Y），现在就把公钥配置到服务器。</p>');
      setFacts([['步骤', '生成密钥 · 完成'], ['私钥', dk.path], ['下一步', '配置免密登录']]);
      ask({
        prompt: '现在配置免密登录？ [Y/n]: ',
        tone: 'menu',
        ariaLabel: '是否现在配置免密登录',
        handler: (raw) => {
          const v = raw.trim().toLowerCase();
          if (v === '' || v === 'y' || v === 'yes') { configPasswordlessFlow(); return; }
          if (v === 'n' || v === 'no') { promptManage(); return; }
          out(`无效输入: ${raw.trim()}`, 'err');
          askConfirm();
        },
      });
    }

    async function generate() {
      const token = runToken;
      setBusy(true);
      const ok = await simulateSpinner({ token, duration: 900, label: `正在生成 ${dk.type} 密钥对 ...` });
      if (!ok || !alive(token)) return;
      const pub = `${DEMO_PUB} ${dk.comment || 'you@practice'}`;
      const keyObj = {
        type: dk.type,
        path: dk.path,
        pubPath: `${dk.path}.pub`,
        pub,
        fingerprint: 'SHA256:training-only-not-a-real-key',
        comment: dk.comment || 'you@practice',
        passphrase: dk.passphrase,
        bound: [],
      };
      keys.push(keyObj);
      out(`Generating public/private ${dk.type} key pair.`, 'dim');
      out(`Your identification has been saved in ${dk.path}`, 'dim');
      out(`Your public key has been saved in ${dk.path}.pub`, 'dim');
      out('The key fingerprint is:', 'dim');
      out(`${keyObj.fingerprint} ${keyObj.comment}`, 'dim');
      out('公钥内容：', 'dim');
      out(keyObj.pub, 'banner');
      out(`[成功] 密钥已生成：${dk.path}`, 'ok');
      logs.push({ time: nowStamp(), action: `keygen ${dk.path}` });
      askConfirm();
    }

    function askPass() {
      out('ssh-keygen 会询问口令（passphrase）：可以留空，也可以设置口令提高安全性。', 'dim');
      setHint('<p>口令直接按<strong>回车</strong>留空，方便一键登录。</p>');
      setFacts([['步骤', '生成密钥 4/4'], ['口令', '可留空'], ['私钥', dk.path]]);
      ask({
        prompt: '口令（留空表示不设口令）: ',
        tone: 'menu',
        kind: 'password',
        ariaLabel: '密钥口令，可留空',
        handler: (raw) => {
          dk.passphrase = raw !== '';
          generate();
        },
      });
    }

    function askPath() {
      const def = defaultPath();
      setHint(`<p>输出文件直接按<strong>回车</strong>使用默认路径 <code>${def}</code>。</p>`, def);
      setFacts([['步骤', '生成密钥 3/4'], ['类型', dk.type], ['默认路径', def]]);
      ask({
        prompt: `输出文件 [${def}]: `,
        tone: 'menu',
        ariaLabel: '密钥输出文件',
        handler: (raw) => {
          dk.path = raw.trim() || def;
          askPass();
        },
      });
    }

    function askComment() {
      setHint('<p>注释 / 邮箱可以留空。直接按<strong>回车</strong>跳过。</p>');
      setFacts([['步骤', '生成密钥 2/4'], ['类型', dk.type], ['注释', '可留空']]);
      ask({
        prompt: '注释 / 邮箱（可留空）: ',
        tone: 'menu',
        ariaLabel: '密钥注释，可留空',
        handler: (raw) => {
          dk.comment = raw.trim();
          askPath();
        },
      });
    }

    function askType() {
      setHint('<p>密钥类型直接按<strong>回车</strong>，使用推荐的 <code>ed25519</code>。</p>');
      setFacts([['步骤', '生成密钥 1/4'], ['推荐类型', 'ed25519'], ['兼容类型', 'rsa']]);
      ask({
        prompt: '密钥类型 [ed25519/rsa]（默认 ed25519）: ',
        tone: 'menu',
        ariaLabel: '密钥类型',
        handler: (raw) => {
          const v = raw.trim().toLowerCase();
          if (v !== '' && v !== 'ed25519' && v !== 'rsa' && v !== '1' && v !== '2') {
            out(`无效输入: ${raw.trim()}`, 'err');
            askType();
            return;
          }
          dk.type = v === 'rsa' || v === '2' ? 'rsa' : 'ed25519';
          askComment();
        },
      });
    }

    askType();
  }

  /* ---------- 配置免密登录 ---------- */

  function configPasswordlessFlow() {
    if (!keys.length) {
      out('还没有可用的公钥。请先回到「SSH 管理 → 1 生成 SSH 密钥」。', 'err');
      promptManage();
      return;
    }
    if (!hosts.length) {
      out('还没有保存的主机。请先回主菜单输入 1 → n 新增主机。', 'err');
      showMainMenu(true);
      return;
    }
    out('');
    out(' 配置免密登录 ──────────────────────── 选择要配置的主机', 'menu');
    hosts.forEach((h, i) => {
      out(`  ${i + 1}  ${h.alias}`, 'menu');
      const mark = markers(h);
      out(`      ${h.user}@${h.host}:${h.port}${mark ? '  ' + mark : ''}`, 'menu');
    });

    function askHost() {
      setHint(`<p>选择刚才保存的主机：输入 <code>1</code> 回车。</p>`, '1');
      setFacts([['步骤', '配置免密登录 1/2'], ['主机', hosts[0].alias], ['公钥', `${keys.length} 把`]]);
      ask({
        prompt: ` 请选择主机 [1-${hosts.length}/0]: `,
        tone: 'menu',
        ariaLabel: '选择要配置的主机',
        handler: (raw) => {
          const v = raw.trim();
          if (v === '0') { promptManage(); return; }
          const n = Number(v);
          if (Number.isInteger(n) && n >= 1 && n <= hosts.length) { askKey(hosts[n - 1]); return; }
          if (v === '') { askHost(); return; }
          out(`无效输入: ${v}`, 'err');
          askHost();
        },
      });
    }

    async function finishCopy(host, keyObj) {
      const token = runToken;
      const name = keyObj.path.split('/').pop();
      setBusy(true);
      out(`正在把公钥复制到 ${host.alias}（${host.user}@${host.host}:${host.port}）...`, 'dim');
      if (!(await pause(200, token))) return;
      const ok = await simulateProgress({
        token,
        duration: 2300,
        label: '上传公钥到服务器',
        doneLabel: '公钥上传完成',
        logs: [
          { at: 0.12, label: '验证 ssh-copy-id', text: '/usr/bin/ssh-copy-id: INFO: attempting to log in with the new key(s), to filter out any that are already installed' },
          { at: 0.46, label: '安装公钥', text: '/usr/bin/ssh-copy-id: INFO: 1 key(s) remain to be installed -- if you are prompted now it is to install the new keys' },
          { at: 0.8, label: '写入 authorized_keys', text: 'Number of key(s) added: 1' },
        ],
      });
      if (!ok || !alive(token)) return;
      host.key = keyObj.path;
      host.keyAuthorized = true;
      host.keyPub = keyObj.pub;
      if (!keyObj.bound.includes(host.alias)) keyObj.bound.push(host.alias);
      out(`[成功] 已记录密钥绑定：以后这台主机使用「${name}」登录。`, 'ok');
      out('[成功] 免密登录验证成功。', 'ok');
      logs.push({ time: nowStamp(), action: `bind ${host.alias} -> ${keyObj.path}` });
      askDeletePassword(host);
    }

    function askKey(host) {
      out(' 选择公钥 ──────────────────────────── 用于配置免密登录', 'menu');
      keys.forEach((k, i) => {
        out(`  ${i + 1}  ${k.path}.pub  (${k.fingerprint})`, 'menu');
      });
      setHint('<p>选择刚生成的公钥：输入 <code>1</code> 回车。</p>', '1');
      setFacts([['步骤', '配置免密登录 2/2'], ['主机', host.alias], ['公钥', `${keys[0].path}.pub`]]);
      ask({
        prompt: ` 请选择公钥 [1-${keys.length}/0]: `,
        tone: 'menu',
        ariaLabel: '选择公钥',
        handler: (raw) => {
          const v = raw.trim();
          if (v === '0') { promptManage(); return; }
          const n = Number(v);
          if (Number.isInteger(n) && n >= 1 && n <= keys.length) { finishCopy(host, keys[n - 1]); return; }
          if (v === '') { askKey(host); return; }
          out(`无效输入: ${v}`, 'err');
          askKey(host);
        },
      });
    }

    function askDeletePassword(host) {
      setHint('<p>密钥已经装好并验证成功。输入 <code>y</code> 回车删除保存的密码，之后这台主机只用密钥登录。</p>', 'y');
      setFacts([['绑定', host.alias], ['方式', '[密钥]'], ['保存的密码', '待选择']]);
      ask({
        prompt: '要删除这台主机保存的密码吗？（之后只用密钥登录） [y/N]: ',
        tone: 'menu',
        ariaLabel: '是否删除保存的密码',
        handler: (raw) => {
          const v = raw.trim().toLowerCase();
          if (v === 'y' || v === 'yes') {
            host.password = null;
            out('[成功] 已删除保存的密码，以后这台主机只用密钥登录。', 'ok');
          } else if (v === '' || v === 'n' || v === 'no') {
            out('已保留保存的密码。连接时仍然优先使用密钥。', 'dim');
          } else {
            out(`无效输入: ${raw.trim()}`, 'err');
            askDeletePassword(host);
            return;
          }
          logs.push({ time: nowStamp(), action: `keymap ${host.alias} -> ${host.key}` });
          out('');
          showMainMenu(true);
          setHint('<p>密钥绑定好了！输入 <code>1</code> 回车，到连接列表看看 <code>[密钥]</code> 标记，再按 <code>1</code> 连接。</p>', '1');
        },
      });
    }

    askHost();
  }

  /* ---------- 密钥连接工具 ---------- */

  function keyToolsMenu(print = true) {
    if (print) {
      out([
        ' 密钥连接工具 ──────────────────────────── 绑定 · 安装 · 管理',
        '  1  查看已绑定的主机密钥',
        '  2  生成公钥安装命令',
        '  3  管理本地私钥（查看 / 改名 / 解绑 / 删除）',
        '  0  返回',
      ], 'menu');
    }
    setHint('<p>这里是密钥连接工具。可以输入 <code>1</code> 查看绑定，或输入 <code>0</code> 返回。</p>', '1');
    setFacts([['位置', '密钥连接工具'], ['绑定', hosts.filter((h) => h.key).length ? '已有' : '暂无'], ['本地私钥', `${keys.length} 把`]]);
    ask({
      prompt: ' 请选择 [1-3/0]: ',
      tone: 'menu',
      ariaLabel: '密钥连接工具选项',
      handler: (raw) => {
        const v = raw.trim();
        const key = v.toLowerCase();
        if (key === '1') {
          const bound = hosts.filter((h) => h.key);
          if (!bound.length) out('还没有绑定任何主机密钥。', 'dim');
          else bound.forEach((h) => out(`${h.alias}  ${h.user}@${h.host}:${h.port} -> ${h.key}  [本机]`));
          keyToolsMenu(false);
          return;
        }
        if (key === '2') {
          const k = keys[0];
          if (!k) {
            out('还没有可用的私钥。请先回到「SSH 管理 → 1 生成 SSH 密钥」。', 'err');
            keyToolsMenu(false);
            return;
          }
          out(' 安装公钥命令 ──────────────────────── 复制到服务器控制台执行', 'menu');
          out(`  私钥: ${k.path}`, 'dim');
          out(`  指纹: ${k.fingerprint}`, 'dim');
          out('  mkdir -p ~/.ssh && chmod 700 ~/.ssh');
          out(`  grep -qxF '${k.pub}' ~/.ssh/authorized_keys 2>/dev/null || echo '${k.pub}' >> ~/.ssh/authorized_keys`);
          out('  chmod 600 ~/.ssh/authorized_keys');
          out('在云控制台的远程连接里，用目标用户执行上面三行。', 'dim');
          keyToolsMenu(false);
          return;
        }
        if (key === '3') {
          if (!keys.length) out('还没有本地私钥。可以按 0 返回，再选 1 生成一把。', 'dim');
          else keys.forEach((k, i) => out(`${i + 1}  [本机] ${k.path}\n   指纹: ${k.fingerprint}\n   绑定: ${k.bound.length ? k.bound.join('、') : '无'}`));
          keyToolsMenu(false);
          return;
        }
        if (key === '0') { promptManage(); return; }
        if (key === '') { keyToolsMenu(false); return; }
        out(`无效输入: ${v}`, 'err');
        keyToolsMenu(false);
      },
    });
  }

  /* ---------- 设置与关于 ---------- */

  function enterSettings(print = true) {
    if (print) {
      out([
        ' 设置与关于 ──────────────────────────── v1.2.2',
        '  1  默认端口 / 用户名',
        '  2  连接超时与保活',
        '  3  主机密钥策略          accept-new',
        '  4  外观（颜色 / ASCII）',
        '  5  依赖检查 / 安装',
        '  6  检查更新',
        '  7  操作日志',
        '  8  关于 ssht',
        '  9  卸载 ssht',
        '  0  返回',
      ], 'menu');
    }
    promptSettings();
  }

  function promptSettings() {
    setHint('<p>这里是设置与关于菜单。输入 <code>0</code> 返回主菜单，再输入 <code>2</code> 去学密钥登录。</p>', '0');
    setFacts([['位置', '设置与关于'], ['版本', 'v1.2.2'], ['策略', 'accept-new']]);
    ask({
      prompt: ' 请选择 [1-9/0]: ',
      tone: 'menu',
      ariaLabel: '设置与关于菜单选项',
      handler: (raw) => {
        const v = raw.trim();
        const key = v.toLowerCase();
        if (key === '0' || key === 'q') { showMainMenu(true); return; }
        if (key === '') { promptSettings(); return; }
        if (key === '1') out('默认端口：22  ·  默认用户名：root', 'dim');
        else if (key === '2') out(['ConnectTimeout: 10 秒', 'ServerAliveInterval: 30 秒', 'ServerAliveCountMax: 3'], 'dim');
        else if (key === '3') out('当前主机密钥策略：accept-new（首次自动接受，密钥变化时询问）', 'dim');
        else if (key === '4') out('颜色：auto  ·  ASCII 分隔符：auto', 'dim');
        else if (key === '5') {
          if (selectedPlatform === 'windows') out(['依赖检查：', '  ssh          ✓', '  ssh-keygen   ✓', '  plink        ✓'], 'dim');
          else out(['依赖检查：', '  ssh          ✓', '  ssh-keygen   ✓', '  base64       ✓', '  sshpass      ✓', '  curl         ✓'], 'dim');
        } else if (key === '6') out('正在检查更新... 当前已是最新版本 v1.2.2。', 'ok');
        else if (key === '7') printLogs();
        else if (key === '8') {
          out([
            `ssht v1.2.2 · ${platforms[selectedPlatform].label}`,
            selectedPlatform === 'windows' ? '数据目录：C:\\Users\\you\\.ssh' : '数据目录：~/.ssh',
            '主机库：ssht_hosts  ·  密码库：ssht_pass  ·  密钥绑定：ssht_keymap',
          ], 'dim');
        } else if (key === '9') out('练习环境不会真的卸载 ssht，放心继续玩。', 'dim');
        else { out(`无效输入: ${v}`, 'err'); promptSettings(); return; }
        promptSettings();
      },
    });
  }

  /* ---------- 常用主机 ---------- */

  function showRecent(print = true) {
    const used = hosts.filter((h) => h.connected).sort((a, b) => b.lastUsed - a.lastUsed);
    if (!used.length) {
      if (print) out('还没有常用主机记录。连接过一台主机后，它会出现在这里。', 'dim');
      setHint('<p>还没有常用主机记录。输入 <code>0</code> 回车返回主菜单。</p>', '0');
      ask({
        prompt: ' 请选择 [0]: ',
        tone: 'menu',
        ariaLabel: '常用主机选项',
        handler: (raw) => {
          const v = raw.trim();
          if (v === '0' || v === '') { showMainMenu(true); return; }
          out(`无效输入: ${v}`, 'err');
          showRecent(false);
        },
      });
      return;
    }
    if (print) {
      out(' 常用主机 ──────────────────────────── 最近使用', 'menu');
      used.forEach((h, i) => {
        out(`  ${i + 1}  ${h.alias}`, 'menu');
        const mark = markers(h);
        out(`      ${h.user}@${h.host}:${h.port}${mark ? '  ' + mark : ''}`, 'menu');
      });
    }
    setHint('<p>最近连接过的主机会排在这里。输入 <code>0</code> 返回主菜单。</p>', '0');
    setFacts([['位置', '常用主机'], ['记录', `${used.length} 台`], ['排序', '最近使用']]);
    ask({
      prompt: ` 请选择 [1-${used.length}/0]: `,
      tone: 'menu',
      ariaLabel: '常用主机选项',
      handler: (raw) => {
        const v = raw.trim();
        if (v === '0' || v === 'q') { showMainMenu(true); return; }
        const n = Number(v);
        if (Number.isInteger(n) && n >= 1 && n <= used.length) { connectHost(used[n - 1], { returnMode: 'menu' }); return; }
        if (v === '') { showRecent(false); return; }
        out(`无效输入: ${v}`, 'err');
        showRecent(false);
      },
    });
  }

  /* ---------- 命令行子命令 ---------- */

  function handleSshtCli(rest) {
    const raw = rest.trim();
    if (!raw) { openSshtMenu(); return; }
    const parts = raw.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const after = raw.slice(parts[0].length).trim();
    const help = [
      ' ssht v1.2.2 · 命令行用法',
      '  ssht                         进入交互菜单',
      '  ssht <别名>                  直接连接已保存主机',
      '  ssht connect <名称>          连接已保存主机',
      '  ssht list                    列出已保存的主机',
      '  ssht list --known            列出 known_hosts 中的主机',
      '  ssht list --all              同时列出已保存主机和 known_hosts',
      '  ssht clean <host>            删除某主机的 known_hosts 缓存',
      '  ssht clean all --yes         清空全部 known_hosts 缓存',
      '  ssht deps [--yes]            检查依赖',
      '  ssht update [--check]        检查更新',
      '  ssht version                 显示版本',
      '  ssht help                    显示帮助',
    ];
    const findHost = (name) => hosts.find((h) => h.alias === name) || hosts.find((h) => h.alias.toLowerCase() === name.toLowerCase());
    const printSaved = () => {
      if (!hosts.length) { out('还没有保存的主机。运行 ssht 进入菜单，按 1 → n 新增。', 'dim'); return; }
      out(`已保存主机（${hosts.length} 台）`);
      hosts.forEach((h, i) => {
        const mark = markers(h);
        out(`  ${i + 1}  ${h.alias}  ${h.user}@${h.host}:${h.port}${mark ? '  ' + mark : ''}`);
      });
    };
    const printKnown = () => {
      if (!knownHosts.length) { out('known_hosts 为空。', 'dim'); return; }
      out(`known_hosts 中的主机（${knownHosts.length} 台）`);
      knownHosts.forEach((h, i) => out(`  ${i + 1}  ${h}`));
    };

    if (cmd === 'version' || cmd === '--version' || cmd === '-v') {
      out('ssht v1.2.2');
      localPrompt();
      return;
    }
    if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
      out(help, 'dim');
      localPrompt();
      return;
    }
    if (cmd === 'list') {
      if (after === '--known') { printKnown(); localPrompt(); return; }
      if (after === '--all') {
        out(`已保存主机（${hosts.length} 台）`);
        if (!hosts.length) out('  （空）', 'dim');
        else hosts.forEach((h, i) => {
          const mark = markers(h);
          out(`  ${i + 1}  ${h.alias}  ${h.user}@${h.host}:${h.port}${mark ? '  ' + mark : ''}`);
        });
        out(`known_hosts（${knownHosts.length} 条）`);
        if (!knownHosts.length) out('  （空）', 'dim');
        else knownHosts.forEach((h, i) => out(`  ${i + 1}  ${h}`));
        localPrompt();
        return;
      }
      if (after) { out([`未知参数: ${after}`, ...help], 'err'); localPrompt(); return; }
      printSaved();
      localPrompt();
      return;
    }
    if (cmd === 'connect') {
      if (!after) { out('用法：ssht connect <名称>', 'err'); localPrompt(); return; }
      const host = findHost(after);
      if (!host) {
        out([`未找到名为 ${after} 的已保存主机。`, '可以运行 ssht list 查看已保存的主机。'], 'err');
        localPrompt();
        return;
      }
      connectHost(host, { returnMode: 'shell' });
      return;
    }
    if (cmd === 'clean') {
      if (!after) { out('用法：ssht clean <host> 或 ssht clean all --yes', 'err'); localPrompt(); return; }
      if (after.toLowerCase().startsWith('all')) {
        if (!/--yes| -y/.test(after.toLowerCase())) {
          out('清空全部缓存需要 --yes 参数：ssht clean all --yes', 'err');
          localPrompt();
          return;
        }
        knownHosts = [];
        out('[成功] 已清空 known_hosts 缓存。', 'ok');
        localPrompt();
        return;
      }
      const index = knownHosts.indexOf(after);
      if (index >= 0) {
        knownHosts.splice(index, 1);
        out(`[成功] 已清理 ${after} 的 known_hosts 缓存。`, 'ok');
      } else {
        out(`known_hosts 中没有找到 ${after}。`, 'dim');
      }
      localPrompt();
      return;
    }
    if (cmd === 'deps') {
      if (selectedPlatform === 'windows') out(['依赖检查：', '  ssh          ✓', '  ssh-keygen   ✓', '  plink        ✓'], 'dim');
      else out(['依赖检查：', '  ssh          ✓', '  ssh-keygen   ✓', '  base64       ✓', '  sshpass      ✓', '  curl         ✓'], 'dim');
      localPrompt();
      return;
    }
    if (cmd === 'update') {
      if (after === '--check') out('当前已是最新版本 v1.2.2。', 'ok');
      else if (after === '' || after === '--yes' || after === '-y') out('当前已是最新版本 v1.2.2，无需更新。', 'ok');
      else out(`未知参数: ${after}`, 'err');
      localPrompt();
      return;
    }
    if (cmd === 'uninstall') {
      out('练习环境不会真的卸载 ssht，放心继续练习。', 'dim');
      localPrompt();
      return;
    }
    const host = findHost(raw);
    if (host) { connectHost(host, { returnMode: 'shell' }); return; }
    out([`未找到名为 ${raw} 的已保存主机。`, '运行 ssht list 查看已保存的主机，或运行 ssht help 查看命令。'], 'err');
    localPrompt();
  }

  /* ---------- 完成练习 ---------- */

  function finish(fromShell = false) {
    if (finished) return;
    finished = true;
    updateProgress(4);
    out('');
    out([
      '[成功] 恭喜，练习完成！',
      '  密码登录 ✓   密钥登录 ✓',
      '  安装 ssht → 新增主机 → 密码登录 → 生成密钥 → 配置免密登录 → 密钥登录',
    ], 'ok');
    const body = $('.app-body', work);
    if (body) {
      const old = $('.finish-panel', body);
      if (old) old.remove();
      const panel = document.createElement('div');
      panel.className = 'finish-panel';
      const copy = document.createElement('div');
      copy.className = 'finish-copy';
      const title = document.createElement('strong');
      title.className = 'finish-title';
      title.textContent = '训练场通关';
      const text = document.createElement('p');
      text.textContent = '你已经亲手完成安装、密码登录和密钥登录。建议再从头敲一遍，熟悉每条命令。';
      copy.append(title, text);
      const actions = document.createElement('div');
      actions.className = 'finish-actions';
      actions.append(button('重新练习', 'action primary', reset));
      actions.append(button('查看安装指南', 'action secondary', openManual));
      panel.append(copy, actions);
      const note = $('.bottom-note', body);
      if (note) body.insertBefore(panel, note);
      else body.append(panel);
    }
    const alias = hosts[0] ? hosts[0].alias : '别名';
    if (fromShell) {
      setHint(`<p><strong>太棒了！</strong>你已经在终端里走完一遍完整流程。现在回到了本地终端，可以再敲一次 <code>ssht ${esc(alias)}</code> 直接连接，或输入 <code>ssht list</code> 查看已保存的主机。</p>`, `ssht ${alias}`);
    } else {
      setHint(`<p><strong>太棒了！</strong>你已经在终端里走完一遍完整流程。可以点「重新练习」再来一次，或输入 <code>0</code> 退出 ssht，回到本地终端试试 <code>ssht ${esc(alias)}</code> 直接连接。</p>`, '0');
    }
    setFacts([['密码登录', '完成'], ['密钥登录', '完成'], ['安全原则', '私钥不外传']]);
    setTip('以后换了电脑或手机，记得把 ~/.ssh 下的 ssht_* 数据和私钥一起安全迁移。');
    root.classList.add('is-finished');
    scrollBottom();
    const panel = $('.finish-panel', work);
    const g = guide();
    if (g && panel) {
      requestAnimationFrame(() => {
        g.focus(panel, {
          say: fromShell ? '太棒了！密钥登录成功，训练场通关！' : '太厉害了！你通关啦，要不要再练一遍？',
          mood: 'wave',
          soft: true,
          placement: 'above',
        });
        g.react('celebrate');
      });
    }
  }

  /* ---------- 平台切换 / 重置 / 安装指南 ---------- */

  function setPlatform(id) {
    if (!platforms[id] || id === selectedPlatform) {
      if (platforms[id]) $$('[data-os]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.os === id)));
      return;
    }
    selectedPlatform = id;
    $$('[data-os]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.os === id)));
    if (phase === 'create') {
      setFacts([['客户端', platforms[id].short], ['状态', '等待创建'], ['数据', '不保存']]);
      setTip(platforms[id].tip);
      const note = $('.bottom-note', work);
      if (note) note.lastChild.textContent = '当前设备：' + platforms[id].short;
      if (guideArea === 'lab') focusCurrentLab();
      return;
    }
    if (phase === 'ready') {
      renderCreated();
      return;
    }
    resetMachine();
    setPhase('terminal');
    updateProgress(2);
    mountTerminal();
    seedBanner();
    out(`[提示] 已切换为 ${platforms[id].label} 客户端，终端从安装步骤重新开始。`, 'dim');
    out('');
    localPrompt();
    requestAnimationFrame(() => guide()?.refresh());
  }

  function reset() {
    server = null;
    resetMachine();
    setPhase('create');
    renderCreate();
    guide()?.closeTask();
    guideArea = 'lab';
    const lab = $('#lab');
    if (lab) lab.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    requestAnimationFrame(() => {
      focusCurrentLab({ soft: true });
      $('#workspace')?.focus({ preventScroll: true });
    });
  }

  /* ---------- 引导焦点 / 键盘推进 ---------- */

  function focusHeroGuide() {
    const cta = $('.hero-cta');
    if (!cta) return;
    guide()?.focus(cta, {
      say: '点「开始练习」，我带你亲手连上第一台服务器！',
      mood: 'wave',
      soft: true,
      placement: 'right',
    });
  }

  function focusCurrentLab(opts = {}) {
    if (phase === 'create') {
      if (!createFormRefs) return;
      if (isCreateFormValid()) { guideSubmitButton(); return; }
      const empty = createFormRefs.inputs.find((input) => !input.value.trim() && input.type !== 'number') || createFormRefs.inputs[2] || createFormRefs.inputs[0];
      guideField(empty, { soft: opts.soft ?? true });
      return;
    }
    if (phase === 'ready' && readyRefs) {
      const g = guide();
      if (g) g.focus(readyRefs.enter, { say: '服务器就绪！点这里进终端，亲手敲命令。', mood: 'urge', soft: true, placement: 'lane' });
      return;
    }
    if (phase === 'terminal' && terminalEls) {
      const g = guide();
      if (g) {
        g.focus(terminalEls.dock, { mood: 'point', soft: true, scroll: false });
        g.refresh();
      }
    }
  }

  function enterLabFromHero() {
    const lab = $('#lab');
    if (!lab) return;
    guideArea = 'lab';
    lab.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    setTimeout(() => focusCurrentLab(), reduced ? 40 : 480);
  }

  function syncGuideArea() {
    areaRaf = 0;
    if (phase === 'terminal') return;
    const active = document.activeElement;
    if (active && active !== document.body && active !== document.documentElement
      && (active.closest('.guide') || active.closest('#work') || active.closest('.nav'))) return;
    const lab = $('#lab');
    if (!lab) return;
    const next = lab.getBoundingClientRect().top < window.innerHeight * 0.42 ? 'lab' : 'hero';
    if (next === guideArea) return;
    guideArea = next;
    if (next === 'hero') focusHeroGuide();
    else focusCurrentLab();
  }

  function guideStops() {
    if (phase === 'create' && createFormRefs) {
      return [...createFormRefs.inputs, createFormRefs.submit].map((el) => {
        if (el === createFormRefs.submit) return { el, focusEl: el, say: '资料齐了就点这里创建服务器。', mood: 'urge', submit: true };
        return { el, focusEl: el, say: FIELD_GUIDES[el.name] || '把这一项填好。', mood: 'point' };
      });
    }
    if (phase === 'ready' && readyRefs) {
      return [
        { el: readyRefs.enter, focusEl: readyRefs.enter, say: '下一步：进入终端，亲手敲命令。', mood: 'urge', enter: true },
        { el: readyRefs.refill, focusEl: readyRefs.refill, say: '想改资料的话，点这里重新填写。', mood: 'point' },
      ];
    }
    if (phase === 'terminal' && finished) {
      return $$('.finish-actions button', work).map((el) => ({ el, focusEl: el, say: el.textContent.includes('指南') ? '想复习命令，可以打开安装指南。' : '想再来一遍，就点重新练习。', mood: 'point' }));
    }
    return [];
  }

  function currentStopIndex(list) {
    const active = document.activeElement;
    const target = guide()?.target;
    let index = list.findIndex((stop) => stop.focusEl === active);
    if (index < 0) index = list.findIndex((stop) => stop.el === target);
    return index;
  }

  function focusStop(stop) {
    if (!stop) return;
    const g = guide();
    if (g) g.focus(stop.el, { say: stop.say, mood: stop.mood || 'point', soft: true });
    if (stop.focusEl && typeof stop.focusEl.focus === 'function') {
      try { stop.focusEl.focus({ preventScroll: true }); } catch {}
    }
  }

  function navigateTerminal(dir) {
    if (!terminalEls) return;
    const { input, dock } = terminalEls;
    const hintFill = $('#hint .fill-btn');
    const bubbleFill = $('#buddy-action');
    const fillButton = hintFill && hintFill.offsetParent ? hintFill : bubbleFill && !bubbleFill.hidden && bubbleFill.offsetParent ? bubbleFill : null;
    if (document.activeElement === input) {
      if (dir > 0) {
        if (!input.value && currentFill && !typing) {
          fillTerminal(currentFill);
          guide()?.react('jump');
        }
        return;
      }
      if (fillButton) {
        guide()?.focus(fillButton, { say: '需要我帮你敲命令吗？按回车就行。', mood: 'point', soft: true });
        try { fillButton.focus({ preventScroll: true }); } catch {}
      }
      return;
    }
    if (document.activeElement === fillButton) {
      if (dir > 0) { fillButton.click(); return; }
      input.focus({ preventScroll: true });
      guide()?.focus(dock, { mood: 'point', soft: true, scroll: false });
      return;
    }
    if (dir > 0) {
      input.focus({ preventScroll: true });
      guide()?.focus(dock, { mood: 'point', soft: true, scroll: false });
    }
  }

  function navigateGuide(dir) {
    if (busy) return;
    if (phase === 'terminal') {
      if (finished) {
        const stops = guideStops();
        if (!stops.length) return;
        const index = currentStopIndex(stops);
        const next = index < 0 ? (dir > 0 ? 0 : stops.length - 1) : (index + dir + stops.length) % stops.length;
        focusStop(stops[next]);
        return;
      }
      navigateTerminal(dir);
      return;
    }
    if (phase === 'ready' && readyRefs) {
      if (dir > 0) {
        if (document.activeElement === readyRefs.refill || guide()?.target === readyRefs.refill) focusStop(guideStops()[0]);
        else readyRefs.enter.click();
      } else {
        focusStop(guideStops()[1]);
      }
      return;
    }
    if (phase === 'create' && createFormRefs) {
      const stops = guideStops();
      if (!stops.length) return;
      const index = currentStopIndex(stops);
      if (dir > 0) {
        if (document.activeElement === createFormRefs.submit) {
          createFormRefs.form.requestSubmit();
          return;
        }
        if (index < 0) {
          const firstEmpty = createFormRefs.inputs.findIndex((input) => !input.value.trim());
          focusStop(stops[firstEmpty < 0 ? stops.length - 1 : firstEmpty]);
          return;
        }
        focusStop(stops[Math.min(stops.length - 1, index + 1)]);
      } else if (index >= 0) {
        focusStop(stops[Math.max(0, index - 1)]);
      }
    }
  }

  function manualContent() {
    const info = platforms[selectedPlatform];
    readerHeading.textContent = `${info.label} 安装指南`;
    article.replaceChildren();
    const body = document.createElement('div');
    body.className = 'reader-body';
    const intro = document.createElement('p');
    intro.textContent = info.tip;
    const h3 = document.createElement('h3');
    h3.textContent = '安装命令';
    const pre = document.createElement('pre');
    pre.textContent = info.command;
    const copy = button('复制命令', 'action primary', async () => {
      try {
        await navigator.clipboard.writeText(info.command);
        copy.textContent = '已复制';
      } catch {
        copy.textContent = '请手动复制';
      }
    });
    const note = document.createElement('p');
    note.textContent = '命令来自 ssh-tool 项目说明。练习场本身不会执行这些命令，也不会连接你的服务器。';
    const guide = document.createElement('div');
    guide.className = 'platform-guide';
    const guideTitle = document.createElement('h3');
    guideTitle.textContent = '接下来做什么';
    const guideText = document.createElement('p');
    guideText.textContent = '回到练习区创建虚拟服务器，进入模拟终端，像真实使用一样逐条输入命令：安装 ssht、新增主机、密码登录，再配置密钥登录。';
    guide.append(guideTitle, guideText);
    body.append(intro, h3, pre, copy, note, guide);
    article.append(body);
  }

  function openManual() {
    manualContent();
    reader.showModal();
  }

  $$('[data-os]').forEach((el) => el.addEventListener('click', () => setPlatform(el.dataset.os)));
  $('#reset').addEventListener('click', reset);
  $('#guide-reset').addEventListener('click', reset);
  $('#manual').addEventListener('click', openManual);
  $('#close').addEventListener('click', () => reader.close());
  $('.hero-cta')?.addEventListener('click', (event) => {
    event.preventDefault();
    enterLabFromHero();
  });
  reader.addEventListener('click', (event) => { if (event.target === reader) reader.close(); });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && reader.open) { reader.close(); return; }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (reader.open) return;
    const target = event.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      if (target.isContentEditable || target.tagName === 'TEXTAREA') return;
      if (target.value && target.value.length > 0) return;
    }
    if (busy) return;
    event.preventDefault();
    navigateGuide(event.key === 'ArrowRight' ? 1 : -1);
  });
  window.addEventListener('scroll', () => {
    if (!areaRaf) areaRaf = requestAnimationFrame(syncGuideArea);
  }, { passive: true });
  window.addEventListener('resize', () => {
    if (phase === 'terminal') guide()?.refresh();
  });

  root.classList.add('m-enter');
  window.setTimeout(() => root.classList.add('m-enter-done'), 700);
  setTimeout(() => $('.hero')?.classList.add('is-entered'), reduced ? 0 : 600);
  updateProgress(1);
  renderCreate();
  guideArea = 'hero';
  setTimeout(() => {
    if (guideArea === 'hero') focusHeroGuide();
  }, reduced ? 60 : 420);
})();
