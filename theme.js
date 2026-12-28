(() => {
  // Use the existing filter controls so counts, grouping and navigation stay in sync.
  window.reviewFilterNav = function (key, available) {
    document.querySelector('.filter-nav')?.remove();
    const sections = document.querySelectorAll('.qsection');
    const first = document.querySelector('.qsection:not([hidden])');
    if (!first) return;
    const chapter = key === 'chapter';
    const chips = [...document.querySelectorAll('#filterbar [data-filter="' + key + '"]')]
      .filter(chip => available.has(chip.dataset.value) && (!chapter || Number(chip.dataset.value) > 0));
    const index = chips.findIndex(chip => chip.classList.contains('active'));
    if (index < 0 || chips.length < 2) return;

    const nav = document.createElement('nav');
    nav.className = 'filter-nav';
    nav.setAttribute('aria-label', chapter ? '章节切换' : '知识点切换');
    for (const step of [-1, 1]) {
      const chip = chips[index + step];
      if (!chip) continue;
      const previous = step < 0;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = previous ? 'filter-prev' : 'filter-next';
      const label = document.createElement('strong');
      label.textContent = (previous ? '上一' : '下一') + (chapter ? '章' : '个知识点');
      const target = document.createElement('span');
      target.textContent = chip.firstChild.textContent.trim();
      button.append(label, target);
      button.addEventListener('click', () => {
        chip.click();
        const heading = document.querySelector('.qsection:not([hidden]) h2');
        if (!heading) return;
        document.querySelectorAll('.qnav, #qnavList').forEach(el => { el.scrollTop = 0; });
        heading.tabIndex = -1;
        heading.focus({preventScroll:true});
        heading.scrollIntoView({block:'start', behavior:'instant'});
      });
      nav.append(button);
    }
    sections[sections.length - 1].after(nav);
  };

  // Read the live, filtered list on each open. The original controls still own quiz state.
  window.reviewDirectory = function (container, entries, title = '题目目录') {
    const mobile = matchMedia('(max-width:1099px)');
    const launch = document.createElement('button');
    launch.type = 'button';
    launch.className = 'directory-launch';
    launch.setAttribute('aria-label',title);
    launch.title = title;
    launch.innerHTML = '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">' +
      '<circle cx="4" cy="6" r="1.4"/><circle cx="4" cy="12" r="1.4"/><circle cx="4" cy="18" r="1.4"/>' +
      '<path d="M9 6h11M9 12h11M9 18h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    launch.setAttribute('aria-haspopup','dialog');
    const sheet = document.createElement('dialog');
    sheet.className = 'question-sheet';
    sheet.setAttribute('aria-label',title);
    sheet.innerHTML = '<header><strong></strong><button type="button" aria-label="关闭目录">×</button></header>' +
      '<select aria-label="跳转到分组"></select><div class="directory-list"></div>';
    sheet.querySelector('strong').textContent = title;
    const picker = sheet.querySelector('select');
    const list = sheet.querySelector('.directory-list');
    sheet.querySelector('button').onclick = () => sheet.close();
    sheet.onclick = e => {
      if (e.target === sheet && e.clientY < sheet.getBoundingClientRect().top) sheet.close();
    };
    mobile.addEventListener('change', () => sheet.close());
    launch.onclick = () => {
      const rows = entries();
      list.replaceChildren();
      picker.replaceChildren();
      let grid, group, current;
      const starts = [];
      for (const row of rows) {
        if (!grid || row.group !== group) {
          group = row.group;
          const label = document.createElement('h3');
          label.textContent = group;
          picker.add(new Option(group,starts.length));
          starts.push(label);
          grid = document.createElement('div');
          grid.className = 'paper-numbers';
          list.append(label,grid);
        }
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = row.label;
        if (row.status) b.dataset.status = row.status;
        if (row.description) b.setAttribute('aria-label',row.description);
        if (row.current) {
          b.setAttribute('aria-current','true');
          current = b;
        }
        b.onclick = () => {
          sheet.close();
          row.jump();
        };
        grid.append(b);
      }
      if (!rows.length) list.textContent = '当前筛选条件下没有题目';
      picker.hidden = starts.length < 2;
      picker.onchange = () => {
        const heading = starts[picker.selectedIndex];
        list.scrollTop = heading.offsetTop;
        heading.tabIndex = -1;
        heading.focus({preventScroll:true});
      };
      sheet.showModal();
      list.scrollTop = 0;
      if (current) current.scrollIntoView({block:'center',behavior:'instant'});
      const sync = () => {
        if (list.scrollTop + list.clientHeight < list.scrollHeight - 1) {
          picker.selectedIndex = Math.max(0,starts.filter(el => el.offsetTop <= list.scrollTop + 3).length - 1);
        }
      };
      list.onscroll = sync;
      sync();
    };
    // The blurred site header would anchor a fixed descendant to itself.
    if (container.matches('.utilities')) document.body.append(launch);
    else container.prepend(launch);
    document.body.append(sheet);
  };

  function bankDirectory() {
    const rail = document.querySelector('.qnav-scroll');
    const control = document.body.matches('.answers.control-study');
    if (!rail && !control) return;
    const tools = document.querySelector('.utilities');
    tools.classList.add('has-directory');
    window.reviewDirectory(tools, () => {
      const rows = [];
      let group = '题目', active;
      function add(target,label) {
        if (!target || target.hidden) return;
        if (target.getBoundingClientRect().top <= 100) active = rows.length;
        rows.push({group,label,jump() {
          target.tabIndex = -1;
          target.focus({preventScroll:true});
          target.scrollIntoView({block:'start',behavior:'instant'});
        }});
      }
      if (rail) {
        for (const el of rail.children) {
          if (el.hidden) continue;
          if (el.matches('.qnav-sep')) group = el.textContent.trim();
          else if (el.matches('a')) add(document.getElementById(decodeURIComponent(el.hash.slice(1))),el.textContent.trim());
        }
      } else {
        for (const el of document.querySelectorAll('article.markdown h2, article.markdown h3, article.markdown p > strong:first-child')) {
          const text = el.textContent.trim();
          if (el.matches('h2')) {
            group = text.split('（')[0];
            if (el.id === 'check') add(el,'自查');
          } else if (el.matches('strong') && /^[FC]\d+\.$/.test(text)) add(el.parentElement,text.slice(0,-1));
          else if (el.matches('h3') && /^[MSR]\d+\s/.test(text)) add(el,text.split(' ')[0]);
        }
      }
      if (active != null) rows[active].current = true;
      return rows;
    });
  }
  document.addEventListener('DOMContentLoaded', () => queueMicrotask(bankDirectory));

  const root = document.documentElement;
  const key = 'dsh-theme';
  const media = matchMedia('(prefers-color-scheme: dark)');
  const choice = new URLSearchParams(location.search).get('theme');
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  root.dataset.theme = [choice, saved].find(v => ['light', 'dark'].includes(v)) || (media.matches ? 'dark' : 'light');

  const icons = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    moon: '<path d="M20.6 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11.1 11.1Z"/>',
    arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    menu: '<path d="M3 7h18M3 17h18"/>',
    close: '<path d="M6 6l12 12M6 18 18 6"/>',
    search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
    print: '<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1"/>',
    book: '<path d="M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14"/>',
    pen: '<path d="m4 16 12-12a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1zM14 6l4 4"/>',
    check: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="m8 12 3 3 5-6"/>',
    shuffle: '<path d="M3 6h3c5 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-4m4-5c1-2 2-3 4-3h3m-3-3 3 3-3 3"/>',
    layers: '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>'
  };
  const icon = name => '<svg aria-hidden="true" class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
  const moduleIcons = {题库练习:'pen', 答案解析:'check', 随机抽题:'shuffle', 实验与综述:'layers', 教材精读:'layers'};
  const courses = window.reviewCourses;
  const modules = (course, name) => course.modules.find(row => row[0] === name)?.[1];
  const topicLinks = course => course.chapters
    ? course.chapters.map((title, i) => ['第' + (i + 1) + '章 ' + title, '01_复习题目.html?chapter=' + (i + 1) + '&group=chapter'])
    : course.topics.map(([title, slug]) => [title, '01_复习题目.html?topic=' + slug]);

  function buildOverview(course) {
    const target = document.querySelector('#courseModules');
    if (!target) return;
    const list = [...course.modules];
    if (course.id === 'control') list.push(['随机抽题','01_复习题目.html?draw=1','按题型与知识点抽题，自行核对答案']);
    target.style.setProperty('--columns',list.length);
    target.innerHTML = list.map(([name,path,note],i) => {
      const links = course.shortcuts.filter(([, , group]) => group === name)
        .map(([title, url]) => `<a href="${url}">${title}</a>`).join('');
      return `<div class="module-row">
        <a class="module-link" href="${path}">
          <span class="topic-id">${String(i+1).padStart(2,'0')}</span>
          <b>${name}${icon('down')}</b><small>${note}</small>
        </a>
        ${links ? `<div class="module-shortcuts" role="group" aria-label="${name}快速访问">${links}</div>` : ''}
      </div>`;
    }).join('');
    document.querySelector('#topicLinks').innerHTML = topicLinks(course).map(([title, path], i) =>
      `<a href="${path}" aria-label="${title}"><span class="topic-id" aria-hidden="true">${String(i+1).padStart(2,'0')}</span>${course.chapters?.[i] || title}</a>`
    ).join('');
  }

  function buildHome() {
    const grid = document.querySelector('#courseGrid');
    if (!grid) return;
    grid.innerHTML = courses.map(c => `
      <article class="course-tile" data-subject="${c.id}">
        <a class="tile-main" href="${c.name}/index.html" title="${c.description}">
          <div class="visual"><canvas data-art="${c.id}" aria-hidden="true"></canvas></div>
          <div class="tile-copy">
            <h3>${c.name}</h3>
            <small>${c.count}</small>
          </div>
        </a>
        <div class="tile-end"><a aria-label="${c.name}题库" href="${c.name}/${modules(c,'题库练习')}">题库${icon('arrow')}</a></div>
      </article>`).join('');
  }

  function navigation(active) {
    const prefix = active ? '../' : '';
    const nav = document.querySelector('#siteNav');
    const header = nav.closest('header');
    const toggle = document.querySelector('#navToggle');
    const drop = (label, links) => `<details class="nav-drop"><summary>${label}${icon('down')}</summary><div class="nav-list">${links}</div></details>`;
    function destinations(name) {
      return courses.map(c => {
        const path = name ? modules(c, name) : 'index.html';
        return path ? `<a data-subject="${c.id}" href="${prefix}${c.name}/${path}">${c.name}${icon('arrow')}</a>` : '';
      }).join('');
    }
    nav.innerHTML = drop(active?.name || '全部课程', destinations());
    if (active) {
      const current = decodeURIComponent(location.pathname.split('/').pop()) || 'index.html';
      const tasks = new URLSearchParams(location.search).get('module') === 'task';
      nav.innerHTML += [['课程概览', 'index.html'], ...active.modules].map(([name, path]) => {
        const on = path.split('?')[0] === current && (path.includes('?') === tasks || current !== '01_复习题目.html');
        return `<a href="${path}" ${on ? 'aria-current="page"' : ''}>${name}</a>`;
      }).join('');
    } else {
      nav.innerHTML += drop('题库练习', destinations('题库练习')) + drop('随机抽题', destinations('随机抽题'));
    }
    if (document.body.classList.contains('workspace')) {
      const side = document.createElement('aside');
      side.className = 'desk-side';
      const brand = document.querySelector('.brand').cloneNode(true);
      const tools = [...nav.querySelectorAll(':scope > a')];
      side.innerHTML = `<nav aria-label="我的课程"><small>我的课程</small>${courses.map(c =>
        `<a href="../${c.name}/index.html" ${c===active?'aria-current="true"':''}>${c.name}</a>`).join('')}</nav>
        <nav aria-label="学习工具"><small>学习工具</small></nav><span>${active.count}</span>`;
      side.prepend(brand);
      const section = side.querySelector('nav:last-of-type');
      for (const link of tools) {
        const copy = link.cloneNode(true);
        copy.insertAdjacentHTML('afterbegin',icon(moduleIcons[link.textContent] || 'book'));
        section.append(copy);
      }
      if (active.id === 'control') section.insertAdjacentHTML('beforeend',`<a href="01_复习题目.html?draw=1">${icon('shuffle')}随机抽题</a>`);
      header.before(side);
      document.querySelector('.bar').insertAdjacentHTML('afterbegin',`<div class="desk-path"><a href="index.html">${active.name}</a><span>/</span>${document.querySelector('.page-heading h1').textContent}</div>`);
    }
    const drops = [...nav.querySelectorAll('details')];
    function setOpen(open) {
      nav.classList.toggle('opened', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
      toggle.innerHTML = icon(open ? 'close' : 'menu');
      if (!open) drops.forEach(item => item.open = false);
    }
    setOpen(false);
    toggle.onclick = () => setOpen(!nav.classList.contains('opened'));
    for (const item of drops) {
      item.addEventListener('toggle', () => {
        if (item.open) drops.forEach(other => { if (item !== other) other.open = false; });
      });
    }
    document.addEventListener('click', e => {
      if (!nav.contains(e.target) && !e.composedPath().includes(toggle)) setOpen(false);
    });
    header.addEventListener('focusout', e => {
      if (e.relatedTarget && !header.contains(e.relatedTarget)) setOpen(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const open = nav.querySelector('details[open]');
      if (open) {
        open.open = false;
        open.querySelector('summary').focus();
      } else if (nav.classList.contains('opened')) {
        setOpen(false);
        toggle.focus();
      }
    });
    const progress = () => header.classList.toggle('scrolled', scrollY > 8);
    progress();
    window.addEventListener('scroll', progress, {passive:true});

    const theme = document.querySelector('#themeToggle');
    function themeLabel() {
      const dark = root.dataset.theme === 'dark';
      theme.innerHTML = icon(dark ? 'sun' : 'moon');
      theme.title = dark ? '切换到浅色模式' : '切换到深色模式';
      theme.setAttribute('aria-label',theme.title);
    }
    themeLabel();
    theme.onclick = () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key,root.dataset.theme); } catch {}
      themeLabel();
      document.dispatchEvent(new Event('review-theme'));
    };
    const print = header.querySelector('.print-btn');
    if (print) {
      print.innerHTML = icon('print');
      print.onclick = () => window.print();
    }
    const search = document.querySelector('#searchToggle');
    search.innerHTML = icon('search') + '<span>搜索</span><kbd>Ctrl K</kbd>';
    const dialog = document.createElement('dialog');
    dialog.className = 'finder';
    dialog.innerHTML = `<div class="finder-head">${icon('search')}<input type="search" aria-label="搜索课程与知识点" placeholder="搜索课程、知识点或练习" autocomplete="off"><button aria-label="关闭">${icon('close')}</button></div><div class="matches"></div>`;
    document.body.append(dialog);
    const input = dialog.querySelector('input');
    const list = dialog.querySelector('.matches');
    const records = courses.flatMap(c => [
      ['课程概览','index.html'], ...c.modules, ...c.shortcuts, ...topicLinks(c)
    ].map(([title, path]) => ({title, path: prefix+c.name+'/'+path, course:c.name, id:c.id})));
    function render(quiz) {
      const keyword = input.value.trim().toLowerCase();
      const matches = records.filter(r => quiz ? r.title === '随机抽题' :
        keyword ? (r.course + ' ' + r.title).toLowerCase().includes(keyword) : ['课程概览','题库练习','随机抽题'].includes(r.title));
      list.innerHTML = matches.map(r => `<a href="${r.path}" data-subject="${r.id}"><b>${r.title}</b><span>${r.course}</span>${icon('arrow')}</a>`).join('') || '<p>未找到匹配项，可以试试课程名或章节名。</p>';
    }
    function openFinder(quiz = false) {
      setOpen(false);
      input.value = quiz ? '随机抽题' : '';
      render(quiz);
      dialog.showModal();
      input.focus();
      input.select();
    }
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.addEventListener('click', e => {
      if (e.target === dialog || e.target.closest('a')) dialog.close();
    });
    input.oninput = () => render(false);
    dialog.onkeydown = e => {
      if (e.isComposing) return;
      if (e.key === 'Enter' && e.target === input) list.querySelector('a')?.click();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const links = [input, ...list.querySelectorAll('a')];
        const i = links.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
        links[(i + links.length) % links.length].focus();
      }
    };
    search.onclick = () => openFinder();
    document.querySelector('#pickQuiz')?.addEventListener('click', () => openFinder(true));
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!dialog.open) openFinder();
      }
    });
  }

  function readingTools() {
    document.querySelectorAll('table').forEach(table => {
      if (table.closest('.table-wrap, .quick-answers, .diagram')) return;
      const wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      table.before(wrap);
      wrap.append(table);
    });
    document.querySelectorAll('.table-wrap').forEach(el => {
      el.tabIndex = 0;
      el.setAttribute('role', 'region');
      el.setAttribute('aria-label', '表格，可横向滚动');
    });
    const filter = document.getElementById('filterStatus');
    if (filter) {
      filter.setAttribute('role','status');
      const panel = document.getElementById('filterbar');
      const head = panel.querySelector('.filter-head');
      const toggle = document.createElement('button');
      const summary = document.createElement('div');
      summary.className = 'filter-summary';
      toggle.className = 'filter-toggle';
      toggle.type = 'button';
      head.append(toggle);
      head.after(summary);
      const describe = () => {
        const selected = [...panel.querySelectorAll('.chip.active[data-filter]:not([data-value="all"])')]
          .map(el => el.firstChild.textContent.trim());
        summary.textContent = selected.join(' · ') || '全部题目';
      };
      function expand(open) {
        panel.classList.toggle('compact', !open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.innerHTML = (open ? '收起' : '展开筛选') + icon('down');
        describe();
      }
      toggle.onclick = () => expand(panel.classList.contains('compact'));
      expand(!document.body.classList.contains('cv-page'));
      new MutationObserver(describe).observe(panel, {attributes:true,attributeFilter:['class'],subtree:true});
      new MutationObserver(() => {
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
          filter.animate([{opacity:.35},{opacity:1}], {duration:220});
      }).observe(filter,{childList:true});
    }
    const bar = document.querySelector('.utilities');
    for (const tool of document.querySelectorAll('.toc-fab, .qnav-toggle, .to-top')) {
      if (tool.classList.contains('toc-fab')) tool.textContent = '目录';
      if (tool.classList.contains('qnav-toggle')) tool.textContent = '题号';
      bar.prepend(tool);
    }
    // Resolve legacy section URLs by chapter number after the learning routes changed.
    function locateSection() {
      let hash;
      try { hash = decodeURIComponent(location.hash.slice(1)); } catch { return; }
      if (!hash || document.getElementById(hash) || !document.body.matches('.study')) return;
      const chapter = /^day-\d/.test(hash) ? '14' : /^(\d+)-/.exec(hash)?.[1];
      if (chapter) document.querySelector('.markdown :is(h2,h3)[id^="' + chapter + '-"]')?.scrollIntoView();
    }
    window.addEventListener('load', locateSection);
    window.addEventListener('hashchange', locateSection);
    const rail = document.querySelector('.qnav');
    if (rail) {
      const button = document.querySelector('.qnav-toggle');
      button.setAttribute('aria-controls',rail.id);
      const state = () => button.setAttribute('aria-expanded',String(rail.classList.contains('open')));
      new MutationObserver(state).observe(rail, {attributes:true, attributeFilter:['class']});
      state();
      document.addEventListener('keydown',e => {
        if (e.key==='Escape' && rail.classList.contains('open')) {
          rail.querySelector('.qnav-close').click();
          button.focus();
        }
      });
    }
  }
  document.addEventListener('DOMContentLoaded', () => {
    const active = courses.find(c => c.id === document.body.dataset.subject);
    navigation(active);
    if (active) buildOverview(active);
    else buildHome();
    readingTools();
  });
})();
