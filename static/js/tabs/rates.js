/* =========================================================
   СТАВКИ ГРАФИКА
========================================================= */
const FLAT_RATE_TYPES = ['Выходной','Отпуск','Больничный','Обучение','Командировка','Подмена','Полдня'];
RENDERERS.rates = function(){
  if(!db.shiftRates) db.shiftRates = {};
  return `
  <div class="panel">
    <div class="panel-head"><h2>Ставки графика</h2></div>
    <p style="color:var(--muted);font-size:.85rem;margin-top:0;">
      Суммы ниже начисляются за день такого типа <strong>вместо</strong> обычной ставки сотрудника и автоматически
      попадают в расчёт зарплаты. Типы «Рабочая смена» и «Подмена» по умолчанию считаются от личной ставки сотрудника,
      но здесь можно задать фиксированную сумму, которая заменит личную ставку.
    </p>
    ${Object.keys(db.payrollSnapshots||{}).length?`<div style="background:var(--warn-bg);border:1px solid var(--warn);border-radius:7px;padding:10px 14px;margin-bottom:14px;font-size:.83rem;color:var(--warn);">
      <strong>Внимание:</strong> Зафиксированные зарплатные периоды не пересчитываются автоматически при изменении ставок.
      Изменения применятся только к новым расчётам.
    </div>`:''}
    <div class="table-wrap"><table>
      <tr><th>Тип смены</th><th>Сумма за день, ₽</th><th></th></tr>
      ${FLAT_RATE_TYPES.map(t=>`<tr>
        <td>${t}</td>
        <td><input type="number" id="rate-${t}" value="${db.shiftRates[t]||0}" style="width:140px;"></td>
        <td><button class="btn small primary" data-action="save" data-entity="shiftrate" data-id="${t}">Сохранить</button></td>
      </tr>`).join('')}
    </table></div>
  </div>`;
};
ACTIONS.shiftrate = {
  save(type){
    const val = parseFloat(document.getElementById('rate-'+type).value || 0);
    const oldVal = (db.shiftRates||{})[type] || 0;
    mutate(()=>{ if(!db.shiftRates) db.shiftRates={}; db.shiftRates[type] = val; });
    if(oldVal !== val) notify(['director','citydir'], `Изменена ставка «${type}»: ${money(oldVal)} → ${money(val)}`);
  }
};
