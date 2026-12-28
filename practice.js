// Shared view controls. The original course scripts own selection, grading and persistence.
(() => {
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  function button(label, action, cls = 'btn') {
    const el = node('button',cls,label);
    el.type = 'button';
    el.addEventListener('click',action);
    return el;
  }
  function modes(change) {
    const group = node('div','view-switch');
    group.setAttribute('role','group');
    group.setAttribute('aria-label','答题方式');
    group.append(button('逐题作答',()=>change(false),''),button('整卷概览',()=>change(true),''));
    group.select = all => [...group.children].forEach((btn,i)=>btn.setAttribute('aria-pressed',String(Boolean(i)===all)));
    group.select(false);
    return group;
  }
  function focusQuestion(el) {
    el.tabIndex = -1;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'start',behavior:'instant'});
  }

  window.createPaper = (getState,render,finish,labels,returnToQuiz) => {
    const quiz = document.querySelector('#quiz');
    const setup = document.querySelector('#setup');
    const book = document.querySelector('#bookPanel');
    const shell = quiz.parentElement;
    const wrap = node('section','paper-work');
    wrap.setAttribute('aria-label','本次练习');
    const bar = node('div','paper-bar');
    const status = node('span','paper-status');
    const list = node('div','paper-list');
    const index = node('div','paper-index');
    const numbers = node('div','paper-numbers');
    const hold = node('div','paper-current');
    const setting = node('div','setup-row');
    let all = false, drafts = [], slots = [], active = -1;
    const mode = modes(change);
    const initial = modes(change);
    setting.append(node('div','setup-label','答题方式'),initial);
    setup.querySelector('#startBtn').before(setting);
    const results = button('查看结果',finish,'btn primary');
    const resume = button('下一道未答',()=>{
      const {items,idx,records} = getState();
      for (let n=1;n<=items.length;n++) {
        const i = (idx+n)%items.length;
        if (!records[i]) return jump(i);
      }
    },'paper-jump');
    status.setAttribute('role','status');
    bar.append(mode,status,resume,results);
    window.reviewDirectory?.(bar, () => [...numbers.children].map(b => ({
      group:'本卷题号', label:b.textContent, status:b.dataset.status,
      description:b.getAttribute('aria-label'), current:b.getAttribute('aria-current')==='true',
      jump:()=>b.click()
    })));
    wrap.append(bar,hold,list);
    index.append(node('b','','本卷题号'),numbers);
    quiz.before(wrap);
    book.before(index);
    close();

    function change(value) {
      all = value;
      initial.select(all);
      mode.select(all);
      if (!wrap.hidden && !getState().reviewing) {
        mount();
        focusQuestion(quiz);
      }
    }
    function begin() {
      const {items} = getState();
      active = -1;
      drafts = items.map(()=>({answer:[],pending:false}));
      slots = [];
      hold.append(quiz);
      window.MathJax?.typesetClear?.([list]);
      list.replaceChildren();
      numbers.replaceChildren(...items.map((item,i)=>button(String(i+1).padStart(2,'0'),()=>jump(i),'')));
    }
    function close() {
      hold.append(quiz);
      wrap.hidden = index.hidden = true;
      shell.classList.remove('in-session');
      active = -1;
    }
    function jump(i) {
      const state = getState();
      if (i===state.idx) return focusQuestion(quiz);
      state.idx = i;
      render();
    }
    function capture(root,i) {
      const text = root.querySelector('textarea');
      drafts[i].answer = text ? [text.value] : [...root.querySelectorAll('input:checked')].map(x=>x.value);
      refreshNumber(i);
    }
    function populate(root,i) {
      const answer = drafts[i].answer;
      const text = root.querySelector('textarea');
      if (text) text.value = answer[0] || '';
      else root.querySelectorAll('input').forEach(x=>{ x.checked = answer.includes(x.value); });
    }
    const area = document.querySelector('#answerArea');
    area.addEventListener('input',()=>{
      if (active>=0 && !getState().reviewing) capture(area,active);
    });
    // Preserve the intermediate self-assessment step without recording a grade.
    quiz.addEventListener('click',e=>{
      if (active>=0 && !getState().reviewing && e.target.id==='submitBtn') capture(area,active);
    },true);
    quiz.addEventListener('click',e=>{
      if (active>=0 && !getState().reviewing && e.target.id==='submitBtn') {
        drafts[active].pending = Boolean(quiz.querySelector('#selfOk'));
        refreshNumber(active);
      }
    });

    // Inactive rows hold drafts, never use the live quiz's input names or option
    // selectors. Move the single original form here to submit, self-grade or review.
    function makeRow(item,i) {
      const row = node('section','paper-row');
      const view = node('div','paper-copy');
      const question = node('div','qtext');
      question.innerHTML = item.question;
      const inputs = node('div','draft-inputs');
      const choices = item.type==='judge' ? ['正确','错误'].map((text,k)=>({key:text,text,sign:k?'✗':'✓'})) : item.options;
      if (['judge','single','multi'].includes(item.type)) {
        inputs.classList.add('options');
        for (const option of choices) {
          const label = node('label','draft-option');
          const input = node('input','');
          input.type = item.type==='multi'?'checkbox':'radio';
          input.name = 'draft-'+i;
          input.value = option.key;
          const text = node('span','');
          text.innerHTML = option.text;
          label.append(input,node('span','key',option.sign || option.key),text);
          inputs.append(label);
        }
      } else {
        const text = node('textarea','fillbox');
        text.placeholder = '写下你的答案';
        text.setAttribute('aria-label','第 '+(i+1)+' 题作答');
        inputs.append(text);
      }
      inputs.addEventListener('input',()=>capture(inputs,i));
      const submit = button('',()=>{
        const grade = !getState().records[i] && !drafts[i].pending;
        if (grade) capture(inputs,i);
        jump(i);
        if (grade) quiz.querySelector('#submitBtn')?.click();
      });
      const open = button('进入本题',()=>jump(i),'paper-jump');
      const title = node('div','draft-caption',(i+1)+' / '+getState().items.length+'　'+labels[item.type]+' · '+item.qno);
      view.append(title,question,inputs,submit,open);
      row.append(view);
      return {row,view,inputs,submit};
    }
    function syncRow(i) {
      if (!slots[i]) return;
      const {view,inputs,submit} = slots[i];
      const rec = getState().records[i];
      populate(inputs,i);
      const pending = drafts[i].pending;
      inputs.querySelectorAll('textarea,input').forEach(x=>{ x.disabled = Boolean(rec || pending); });
      submit.textContent = rec ? (rec.ok?'已答对 · 查看解析':'需复习 · 查看解析') : pending?'继续自评':inputs.querySelector('textarea')?'查看参考答案':'提交答案';
      view.hidden = false;
    }
    function refreshNumber(i) {
      const {records,idx} = getState();
      const b = numbers.children[i];
      const rec = records[i];
      b.dataset.status = rec ? (rec.ok?'right':'wrong') : (drafts[i].pending || drafts[i].answer.some(Boolean))?'draft':'empty';
      b.setAttribute('aria-label','第 '+(i+1)+' 题，'+({right:'答对',wrong:'需复习',draft:'待提交或自评',empty:'未作答'})[b.dataset.status]);
      b.setAttribute('aria-current',String(i===idx));
    }
    function progress() {
      const {records,items} = getState();
      const count = records.filter(Boolean).length;
      status.textContent = '已完成 '+count+' / '+items.length;
      resume.hidden = count===items.length;
      results.hidden = !resume.hidden;
      document.querySelector('#progressBar').style.width = count/items.length*100+'%';
      const last = quiz.querySelector('#finishBtn');
      if (last && !resume.hidden) last.textContent = '继续未答题 →';
    }
    function mount() {
      const {items,idx,reviewing} = getState();
      wrap.hidden = false;
      index.hidden = bar.hidden = reviewing;
      shell.classList.toggle('in-session',!reviewing);
      list.hidden = reviewing || !all;
      hold.hidden = !list.hidden;
      if (reviewing) {
        hold.append(quiz);
        return;
      }
      if (active>=0) syncRow(active);
      if (all && !slots.length) {
        slots = items.map(makeRow);
        list.append(...slots.map(s=>s.row));
        slots.forEach((_,i)=>syncRow(i));
        if (window.MathJax?.typesetPromise) {
          const copies = slots.map(s=>s.view);
          MathJax.typesetPromise(copies).catch(()=>{});
        }
      }
      active = idx;
      if (all) {
        slots[idx].view.hidden = true;
        slots[idx].row.append(quiz);
      } else hold.append(quiz);
      items.forEach((_,i)=>refreshNumber(i));
      const current = numbers.children[idx];
      if (current && (current.offsetTop < numbers.scrollTop || current.offsetTop + current.offsetHeight > numbers.scrollTop + numbers.clientHeight)) {
        numbers.scrollTop = current.offsetTop - numbers.clientHeight/2;
      }
      progress();
    }
    function restore() {
      const {records,reviewing} = getState();
      if (reviewing) return;
      if (!records[active]) {
        populate(area,active);
        if (drafts[active].pending) quiz.querySelector('#submitBtn').click();
      }
      progress();
      if (quiz.isConnected) focusQuestion(quiz);
    }
    function graded() {
      if (getState().reviewing) {
        document.querySelector('#actions').prepend(button('← 返回抽题',returnToQuiz));
        return;
      }
      drafts[active].pending = false;
      progress();
      refreshNumber(active);
    }
    function complete() {
      const state = getState();
      const missing = state.items.findIndex((_,i)=>!state.records[i]);
      if (missing>=0) {
        jump(missing);
        return false;
      }
      close();
      window.scrollTo(0,0);
      return true;
    }
    return {begin,mount,restore,graded,complete,close};
  };

  // Control theory has no automatic grader. Move the original cards temporarily
  // so diagrams, typeset formulas, calculations and answer details stay intact.
  function controlPractice() {
    const bar = document.querySelector('#filterbar');
    const row = node('div','control-draw');
    const count = node('input','count-input');
    count.type = 'number';
    count.min = '1';
    count.required = true;
    count.value = '5';
    count.setAttribute('aria-label','抽题数量');
    const pool = ()=>[...document.querySelectorAll('#bank .qcard:not([hidden])')];
    const title = node('span','','从筛选结果抽取');
    const dialog = node('dialog','control-paper');
    const actions = node('div','paper-bar');
    const list = node('div','markdown');
    const step = node('span','paper-status');
    const prev = button('上一题',()=>show(current-1));
    const next = button('下一题',()=>show(current+1));
    let all = false, current = 0, selected = [], anchor = 0;
    const initial = modes(change), mode = modes(change);
    function change(value) {
      if (all && !value && dialog.open && Math.abs(dialog.scrollTop-anchor)>8) {
        const at = [...list.children].findIndex(el=>el.getBoundingClientRect().bottom>actions.getBoundingClientRect().bottom+10);
        if (at>=0) current = at;
      }
      all = value;
      initial.select(value);
      mode.select(value);
      if (dialog.open) show(current);
    }
    function show(i) {
      current = i;
      step.textContent = all ? '共 '+selected.length+' 题' : (i+1)+' / '+selected.length;
      prev.hidden = next.hidden = all;
      prev.disabled = !i;
      next.disabled = i===selected.length-1;
      [...list.children].forEach((el,k)=>{ el.hidden = !all && k!==i; });
      dialog.scrollTop = 0;
      if (all && i) {
        dialog.scrollTop = list.children[i].getBoundingClientRect().top-actions.getBoundingClientRect().bottom;
      }
      anchor = dialog.scrollTop;
    }
    function draw() {
      const cards = pool();
      if (!cards.length) return;
      if (!count.reportValidity()) return;
      const n = Math.min(+count.value,cards.length);
      count.value = n;
      for (let i=cards.length-1;i>0;i--) {
        const k = Math.floor(Math.random()*(i+1));
        [cards[k],cards[i]] = [cards[i],cards[k]];
      }
      selected = cards.slice(0,n).map((card,i)=>{
        const marker = document.createComment('practice');
        const slot = node('section','control-question');
        const draft = node('textarea','fillbox');
        draft.placeholder = '写下答案或解题思路，展开解析自行核对';
        draft.setAttribute('aria-label','第 '+(i+1)+' 题作答');
        const opened = [...card.querySelectorAll('details[open]')];
        opened.forEach(el=>{ el.open = false; });
        card.before(marker);
        slot.append(node('b','draft-caption','第 '+(i+1)+' 题'),card,draft);
        list.append(slot);
        return {marker,card,opened};
      });
      dialog.showModal();
      show(0);
    }
    list.addEventListener('focusin',e=>{
      if (!all) return;
      const row = e.target.closest('.control-question');
      if (row) {
        current = [...list.children].indexOf(row);
        anchor = dialog.scrollTop;
      }
    });
    dialog.setAttribute('aria-label','自动控制原理随机练习');
    dialog.addEventListener('close',()=>{
      for (const {marker,card,opened} of selected) {
        card.querySelectorAll('details').forEach(el=>{ el.open = opened.includes(el); });
        marker.replaceWith(card);
      }
      list.replaceChildren();
      selected = [];
    });
    const start = button('开始抽题',draw,'btn primary');
    row.append(title,count,node('span','','题'),initial,start);
    actions.append(mode,step,prev,next,button('结束练习',()=>dialog.close()));
    window.reviewDirectory?.(actions, () => selected.map((item,i) => ({
      group:'本卷题号', label:String(i+1), current:i===current,
      jump:()=>show(i)
    })));
    dialog.append(actions,list);
    bar.after(row);
    document.body.append(dialog);
    const update = ()=>{
      const max = pool().length;
      start.disabled = !max;
      start.title = '可用 '+max+' 题';
      title.textContent = '从 '+max+' 题中抽取';
    };
    new MutationObserver(update).observe(bar,{childList:true,subtree:true,characterData:true});
    update();
    if (new URLSearchParams(location.search).get('draw')==='1') {
      row.scrollIntoView({block:'center'});
      count.focus({preventScroll:true});
    }
  }
  document.addEventListener('DOMContentLoaded',()=>{
    if (document.body.matches('.bank[data-subject=control]')) controlPractice();
  });
})();
