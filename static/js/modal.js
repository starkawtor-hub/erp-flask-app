/* =========================================================
   МОДАЛЬНЫЕ ОКНА (форма / подтверждение)
========================================================= */
function closeModal(){ document.getElementById('modal-overlay').classList.remove('show'); }

function renderFieldsInto(body, fields, initial){
  body.innerHTML = '';
  fields.forEach(f=>{
    const wrap = document.createElement('label');
    wrap.className='field';
    const val = initial && initial[f.name]!==undefined ? initial[f.name] : (f.default!==undefined?f.default:'');
    wrap.innerHTML = `<span class="${f.required?'req':''}">${f.label}</span>`;
    let input;
    if(f.type==='select'){
      input = document.createElement('select');
      (typeof f.options==='function'? f.options() : f.options).forEach(opt=>{
        const o = document.createElement('option'); o.value=opt.value; o.textContent=opt.label; input.appendChild(o);
      });
      input.value = val;
      if(input.selectedIndex===-1 && input.options.length) input.selectedIndex = 0;
    } else if(f.type==='checkgroup'){
      input = document.createElement('div');
      input.dataset.fname = f.name;
      input.dataset.checkgroup = '1';
      input.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
      const selected = Array.isArray(val) ? val : (val ? [val] : []);
      const opts = typeof f.options==='function'? f.options() : f.options;
      opts.forEach(opt=>{
        const lbl = document.createElement('label');
        lbl.style.cssText = 'display:flex;align-items:center;gap:4px;border:1px solid var(--border);border-radius:6px;padding:4px 8px;font-size:.8rem;cursor:pointer;';
        const cb = document.createElement('input');
        cb.type='checkbox'; cb.value=opt.value; cb.checked = selected.includes(opt.value);
        cb.addEventListener('change', ()=>{
          if(f.max){
            const checkedCount = input.querySelectorAll('input:checked').length;
            if(checkedCount > f.max){ cb.checked=false; alert(`Можно выбрать не более ${f.max}.`); }
          }
        });
        lbl.appendChild(cb); lbl.appendChild(document.createTextNode(opt.label));
        input.appendChild(lbl);
      });
      wrap.appendChild(input); body.appendChild(wrap);
      return;
    } else if(f.type==='addresslist'){
      input = document.createElement('div');
      input.dataset.fname = f.name;
      input.dataset.addresslist = '1';
      const maxAddr = f.max || 5;
      const existing = (Array.isArray(val) ? val.filter(Boolean) : (val ? [val] : []));
      const rowsWrap = document.createElement('div');
      rowsWrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      const addBtn = document.createElement('button');
      addBtn.type = 'button'; addBtn.className = 'btn small'; addBtn.style.marginTop = '6px'; addBtn.textContent = '+ Добавить адрес';
      function updateAddBtn(){ addBtn.style.display = rowsWrap.children.length >= maxAddr ? 'none' : ''; }
      function addRow(value){
        if(rowsWrap.children.length >= maxAddr) return;
        const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px;align-items:center;';
        const inp = document.createElement('input'); inp.type = 'text'; inp.value = value || '';
        inp.placeholder = rowsWrap.children.length===0 ? 'Основной адрес' : `Адрес точки ${rowsWrap.children.length+1}`;
        inp.style.flex = '1';
        const rm = document.createElement('button'); rm.type='button'; rm.className='btn small danger'; rm.textContent='✕';
        rm.title = 'Убрать адрес';
        rm.onclick = ()=>{ row.remove(); updateAddBtn(); };
        row.appendChild(inp); row.appendChild(rm);
        rowsWrap.appendChild(row);
        updateAddBtn();
      }
      addBtn.onclick = ()=>addRow('');
      (existing.length ? existing : ['']).forEach(addRow);
      input.appendChild(rowsWrap);
      input.appendChild(addBtn);
      wrap.appendChild(input); body.appendChild(wrap);
      return;
    } else if(f.type==='textarea'){
      input = document.createElement('textarea'); input.rows=3; input.value=val;
    } else {
      input = document.createElement('input');
      input.type = f.type||'text';
      input.value = val;
      if(f.step) input.step = f.step;
    }
    input.name = f.name;
    input.dataset.fname = f.name;
    wrap.appendChild(input);
    body.appendChild(wrap);
  });
}

function openForm(title, fields, initial, onSave){
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent = title;
  const body = document.getElementById('modal-body');
  renderFieldsInto(body, fields, initial);
  const actions = document.getElementById('modal-actions');
  actions.innerHTML = '';
  const cancel = document.createElement('button'); cancel.className='btn'; cancel.textContent='Отмена';
  cancel.onclick = closeModal;
  const save = document.createElement('button'); save.className='btn primary'; save.textContent='Сохранить';
  save.onclick = ()=>{
    const values = {};
    fields.forEach(f=>{
      if(f.type==='checkgroup'){
        const group = body.querySelector(`[data-checkgroup="1"][data-fname="${f.name}"]`);
        values[f.name] = Array.from(group.querySelectorAll('input:checked')).map(cb=>cb.value);
        return;
      }
      if(f.type==='addresslist'){
        const group = body.querySelector(`[data-addresslist="1"][data-fname="${f.name}"]`);
        values[f.name] = Array.from(group.querySelectorAll('input[type="text"]')).map(i=>i.value.trim()).filter(Boolean);
        return;
      }
      const el = body.querySelector(`[data-fname="${f.name}"]`);
      values[f.name] = f.type==='number' ? parseFloat(el.value||0) : el.value;
    });
    for(const f of fields){
      if(f.type==='checkgroup'){
        if(f.required && (!values[f.name] || !values[f.name].length)){
          const group = body.querySelector(`[data-checkgroup="1"][data-fname="${f.name}"]`);
          group.style.outline='2px solid var(--bad)'; setTimeout(()=>group.style.outline='',900);
          return;
        }
        continue;
      }
      if(f.type==='addresslist'){
        if(f.required && (!values[f.name] || !values[f.name].length)){
          const group = body.querySelector(`[data-addresslist="1"][data-fname="${f.name}"]`);
          group.style.outline='2px solid var(--bad)'; setTimeout(()=>group.style.outline='',900);
          return;
        }
        continue;
      }
      if(f.required && (values[f.name]===''||values[f.name]===null||values[f.name]===undefined)){
        el_flash(body.querySelector(`[data-fname="${f.name}"]`)); return;
      }
    }
    onSave(values);
    closeModal();
  };
  actions.appendChild(cancel); actions.appendChild(save);
  overlay.classList.add('show');
}
function el_flash(el){ if(!el) return; el.style.borderColor='var(--bad)'; setTimeout(()=>el.style.borderColor='',900); }

function openConfirm(message, onYes){
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent = 'Подтверждение';
  document.getElementById('modal-body').innerHTML = `<div id="confirm-msg">${message}</div>`;
  const actions = document.getElementById('modal-actions');
  actions.innerHTML = '';
  const cancel = document.createElement('button'); cancel.className='btn'; cancel.textContent='Отмена'; cancel.onclick=closeModal;
  const yes = document.createElement('button'); yes.className='btn danger'; yes.textContent='Подтвердить';
  yes.onclick = ()=>{ onYes(); closeModal(); };
  actions.appendChild(cancel); actions.appendChild(yes);
  overlay.classList.add('show');
}

document.getElementById('modal-overlay').addEventListener('click', e=>{
  if(e.target.id==='modal-overlay') closeModal();
});
