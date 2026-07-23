/* =========================================================
   МОДЕЛЬ ДАННЫХ / ДЕМО-ЗАПОЛНЕНИЕ
========================================================= */
function seedData(){
  const mk = currentMonth();
  const today = new Date();
  const cities = [
    {id:'c-barnaul', name:'Барнаул'},
    {id:'c-ekb', name:'Екатеринбург'},
    {id:'c-omsk', name:'Омск'},
  ];
  const points = [
    {id:'p-gora', cityId:'c-barnaul', name:'Гора', code:'Г', type:'retail', archived:false},
    {id:'p-vzlet', cityId:'c-barnaul', name:'Взлетная', code:'ВЗ', type:'retail', archived:false},
    {id:'p-dvorik', cityId:'c-barnaul', name:'Дворик', code:'Д', type:'retail', archived:false},
    {id:'p-sitimarket', cityId:'c-barnaul', name:'Сити Маркет', code:'СМ', type:'retail', archived:false},
    {id:'p-granat', cityId:'c-ekb', name:'Гранат', code:'ГР', type:'retail', archived:false},
    {id:'p-omsk1', cityId:'c-omsk', name:'Точка 1', code:'Т1', type:'retail', archived:false},
  ];
  // Сотрудники с должностями
  const employees = [
    // Барнаул
    {id:'e-egor', name:'Гуревич Егор Павлович', surname:'Гуревич', firstName:'Егор', patronymic:'Павлович', cityIds:['c-barnaul'], pointIds:['p-gora','p-sitimarket'], cityId:'c-barnaul', pointId:'p-gora', role:'Старший розницы', rateType:'salary', rate:60000, phone:'+7 900 100-06-06', email:'egor@company.ru', status:'active', hireDate:'2023-03-15'},
    {id:'e-denis', name:'Бирюков Денис', surname:'Бирюков', firstName:'Денис', patronymic:'', cityIds:['c-barnaul'], pointIds:['p-gora','p-sitimarket'], cityId:'c-barnaul', pointId:'p-gora', role:'Старший продавец', rateType:'salary', rate:45000, phone:'+7 900 100-04-04', email:'denis@company.ru', status:'active', hireDate:'2023-06-01'},
    {id:'e-olga', name:'Ольга', surname:'', firstName:'Ольга', patronymic:'', cityIds:['c-barnaul'], pointIds:['p-gora'], cityId:'c-barnaul', pointId:'p-gora', role:'Продавец', rateType:'shift', rate:2500, phone:'+7 900 100-01-01', email:'olga@company.ru', status:'active', hireDate:'2024-01-10'},
    {id:'e-tatiana', name:'Татьяна', surname:'', firstName:'Татьяна', patronymic:'', cityIds:['c-barnaul'], pointIds:['p-vzlet'], cityId:'c-barnaul', pointId:'p-vzlet', role:'Продавец', rateType:'shift', rate:2500, phone:'+7 900 100-02-02', email:'tatiana@company.ru', status:'active', hireDate:'2024-02-15'},
    {id:'e-oksana', name:'Оксана', surname:'', firstName:'Оксана', patronymic:'', cityIds:['c-barnaul'], pointIds:['p-vzlet'], cityId:'c-barnaul', pointId:'p-vzlet', role:'Продавец', rateType:'shift', rate:2500, phone:'+7 900 100-03-03', email:'oksana@company.ru', status:'active', hireDate:'2024-03-01'},
    {id:'e-olgas', name:'Ольга Сергеевна', surname:'', firstName:'Ольга Сергеевна', patronymic:'', cityIds:['c-barnaul'], pointIds:['p-dvorik'], cityId:'c-barnaul', pointId:'p-dvorik', role:'Продавец', rateType:'shift', rate:2500, phone:'+7 900 100-05-05', email:'olga.s@company.ru', status:'active', hireDate:'2024-01-20'},
    {id:'e-horiki', name:'Хорики', surname:'', firstName:'Хорики', patronymic:'', cityIds:['c-barnaul'], pointIds:[], cityId:'c-barnaul', pointId:null, role:'Менеджер', rateType:'salary', rate:50000, phone:'+7 900 100-07-07', email:'horiki@company.ru', status:'active', hireDate:'2023-01-10'},
    // Екатеринбург
    {id:'e-andrey', name:'Андрей', surname:'', firstName:'Андрей', patronymic:'', cityIds:['c-ekb'], pointIds:[], cityId:'c-ekb', pointId:null, role:'Директор города', rateType:'salary', rate:100000, phone:'+7 900 100-08-08', email:'andrey@company.ru', status:'active', hireDate:'2022-06-01'},
    {id:'e-natalia', name:'Наталья', surname:'', firstName:'Наталья', patronymic:'', cityIds:['c-ekb'], pointIds:['p-granat'], cityId:'c-ekb', pointId:'p-granat', role:'Продавец', rateType:'shift', rate:2500, phone:'+7 900 100-09-09', email:'natalia@company.ru', status:'active', hireDate:'2024-04-01'},
    // Омск
    {id:'e-dmitry', name:'Дмитрий', surname:'', firstName:'Дмитрий', patronymic:'', cityIds:['c-omsk'], pointIds:[], cityId:'c-omsk', pointId:null, role:'Директор города', rateType:'salary', rate:100000, phone:'+7 900 100-10-10', email:'dmitry@company.ru', status:'active', hireDate:'2022-09-01'},
  ];
  // График на июль 2026
  const shifts = [];
  const july = '2026-07';
  const retailStaff = {
    'p-gora':['e-olga','e-denis'], 'p-vzlet':['e-tatiana','e-oksana'],
    'p-dvorik':['e-olgas'], 'p-granat':['e-natalia']
  };
  // Заполняем июль — 31 день
  for(let day=1; day<=31; day++){
    const iso = july + '-' + String(day).padStart(2,'0');
    const d = new Date(2026, 6, day);
    const dow = d.getDay(); // 0=Вс, 1=Пн, ...
    Object.entries(retailStaff).forEach(([pointId, staff])=>{
      staff.forEach((empId, idx)=>{
        // Чередуем выходные: каждому 2 рабочих / 1 выходной
        const cycle = (day + idx) % 3;
        if(cycle === 0){
          // Выходной
          shifts.push({id:uid('sh'), employeeId:empId, pointId, date:iso, start:'09:00', end:'21:00', type:'Выходной', status:'confirmed'});
        } else {
          // Рабочая смена
          shifts.push({id:uid('sh'), employeeId:empId, pointId, date:iso, start:'09:00', end:'21:00', type:'Рабочая смена', status: day <= today.getDate() ? 'confirmed' : 'planned'});
        }
      });
    });
  }
  function shiftDate(off){ const d=new Date(today); d.setDate(d.getDate()+off); return d.toISOString().slice(0,10); }
  const tasks = [
    {id:uid('t'), title:'Проверить ценники на витрине', assigneeId:'e-olga', cityId:'c-barnaul', pointId:'p-gora', due: shiftDate(-1), priority:'Средний', status:'Просрочена', comment:''},
    {id:uid('t'), title:'Сдать отчет по кассе', assigneeId:'e-tatiana', cityId:'c-barnaul', pointId:'p-vzlet', due: shiftDate(0), priority:'Высокий', status:'В работе', comment:''},
    {id:uid('t'), title:'Инвентаризация холодильников', assigneeId:'e-denis', cityId:'c-barnaul', pointId:'p-gora', due: shiftDate(2), priority:'Средний', status:'Назначена', comment:''},
    {id:uid('t'), title:'Связаться с клиентом «Ресторан Плюс»', assigneeId:'e-horiki', cityId:'c-barnaul', pointId:null, due: shiftDate(0), priority:'Высокий', status:'В работе', comment:'Обещали оплату'},
    {id:uid('t'), title:'Утвердить график на август', assigneeId:'e-egor', cityId:'c-barnaul', pointId:null, due: shiftDate(5), priority:'Высокий', status:'Запланирована', comment:''},
  ];
  const retailPlans = [
    {id:uid('rp'), pointId:'p-gora', month:mk, plan1:1200000, bonus1:5, plan2:1500000, bonus2:10, plan3:1800000, bonus3:15},
    {id:uid('rp'), pointId:'p-vzlet', month:mk, plan1:1500000, bonus1:4, plan2:1800000, bonus2:8, plan3:2100000, bonus3:12},
    {id:uid('rp'), pointId:'p-dvorik', month:mk, plan1:1000000, bonus1:5, plan2:1300000, bonus2:9, plan3:1600000, bonus3:14},
    {id:uid('rp'), pointId:'p-sitimarket', month:mk, plan1:1400000, bonus1:5, plan2:1700000, bonus2:10, plan3:2000000, bonus3:15},
    {id:uid('rp'), pointId:'p-granat', month:mk, plan1:900000, bonus1:5, plan2:1150000, bonus2:9, plan3:1400000, bonus3:13},
    {id:uid('rp'), pointId:'p-omsk1', month:mk, plan1:800000, bonus1:5, plan2:1000000, bonus2:9, plan3:1250000, bonus3:13},
  ];
  // Продажи за июль — генерируем данные
  const retailSales = [];
  function distribute(pointId, total, employeeId){
    const days = 31;
    let remaining = total;
    for(let day=1; day<=days; day++){
      const iso = july + '-' + String(day).padStart(2,'0');
      const share = day===days ? remaining : Math.round(total/days * (0.7+Math.random()*0.6));
      const amount = day===days ? remaining : Math.min(share, remaining-1000);
      remaining -= amount;
      retailSales.push({id:uid('rs'), pointId, date:iso, amount:Math.max(amount,0), cash:Math.round(amount*0.6), noncash:Math.round(amount*0.4), employeeId, receiptCount:Math.floor(Math.random()*25)+8, comment:''});
    }
  }
  distribute('p-gora', 1620000, 'e-olga');
  distribute('p-vzlet', 1470000, 'e-tatiana');
  distribute('p-dvorik', 1310000, 'e-olgas');
  distribute('p-sitimarket', 1550000, 'e-denis');
  distribute('p-granat', 980000, 'e-natalia');
  distribute('p-omsk1', 760000, null);
  const wholesalePlans = [
    {id:uid('wp'), cityId:'c-barnaul', month:mk, plan1:4000000, bonus1:3, plan2:5000000, bonus2:5, plan3:6000000, bonus3:8},
    {id:uid('wp'), cityId:'c-ekb', month:mk, plan1:3000000, bonus1:3, plan2:4000000, bonus2:5, plan3:5000000, bonus3:7},
    {id:uid('wp'), cityId:'c-omsk', month:mk, plan1:2500000, bonus1:2, plan2:3000000, bonus2:4, plan3:4000000, bonus3:6},
  ];
  const clients = [
    {id:'cl-restplus', name:'Ресторан «Плюс»', cityId:'c-barnaul', managerId:'e-horiki', phone:'+7 900 000-11-22', email:'zakup@restplus.ru', segment:'HoReCa', contactName:'Ирина, закупщик', assortment:'Полуфабрикаты, соусы, специи', acquiredManagerId:'e-horiki', acquiredDate: shiftDate(-40), activityLog:[{date:shiftDate(-10), managerId:'e-horiki', text:'Звонок, обсудили новую поставку'}], archived:false},
    {id:'cl-market5', name:'Магазин №5', cityId:'c-barnaul', managerId:'e-horiki', phone:'+7 900 000-33-44', email:'info@market5.ru', segment:'Розница', contactName:'Сергей, директор', assortment:'Бакалея, напитки', acquiredManagerId:'e-horiki', acquiredDate: shiftDate(-120), activityLog:[], archived:false},
    {id:'cl-cafe-ekb', name:'Кофейня «Уют»', cityId:'c-ekb', managerId:'e-andrey', phone:'+7 900 000-55-66', email:'ooo.uyut@mail.ru', segment:'HoReCa', contactName:'Мария, управляющий', assortment:'Кофе, десерты, упаковка', acquiredManagerId:'e-andrey', acquiredDate: shiftDate(-15), activityLog:[], archived:false},
  ];
  const wholesalePayments = [];
  function distributeWholesale(cityId, clientId, total){
    const days = 25;
    let remaining = total;
    for(let day=1; day<=days; day+=3){
      const iso = mk + '-' + String(day).padStart(2,'0');
      const amount = (day+3>days) ? remaining : Math.round(total/Math.ceil(days/3));
      remaining -= amount;
      wholesalePayments.push({id:uid('wpay'), cityId, clientId, date:iso, amount:Math.max(amount,0), type:'Оплата', comment:''});
    }
  }
  distributeWholesale('c-barnaul','cl-restplus', Math.round(5400000*0.6));
  distributeWholesale('c-barnaul','cl-market5', Math.round(5400000*0.4));
  distributeWholesale('c-ekb','cl-cafe-ekb', 2100000);
  const receivables = [
    {id:uid('rec'), clientId:'cl-restplus', amount:180000, dueDate: shiftDate(-2), status:'Просрочена', managerId:'e-horiki', comment:'Обещали оплатить на этой неделе'},
    {id:uid('rec'), clientId:'cl-market5', amount:65000, dueDate: shiftDate(3), status:'В работе', managerId:'e-horiki', comment:''},
  ];
  return {
    cities, points, employees, shifts, tasks,
    retailPlans, retailSales, wholesalePlans, clients, wholesalePayments, receivables,
    payrollAdjustments: {},
    payrollSnapshots: {},
    shiftRates: {'Выходной':0, 'Отпуск':0, 'Больничный':0, 'Обучение':1000, 'Командировка':0, 'Подмена':0, 'Полдня':0},
    shiftHistory: [],
    reminders: [
      {id:uid('rm'), date:todayISO(), text:'Проверить наличие на складе', employeeId:'e-egor', done:false, fired:false, createdAt:new Date().toISOString()},
      {id:uid('rm'), date:todayISO(), text:'Позвонить поставщику по заказу', employeeId:'e-horiki', done:false, fired:false, createdAt:new Date().toISOString()},
    ],
    deals: [
      {id:uid('dl'), title:'Оптовая поставка «Ресторан Плюс»', clientId:'cl-restplus', cityId:'c-barnaul', managerId:'e-horiki', amount:450000, stage:'negotiation', probability:60, createdAt:todayISO(), dueDate:shiftDate(5), comment:'Ждут финальное предложение'},
      {id:uid('dl'), title:'Розничный контракт «Кафе Восток»', clientId:null, cityId:'c-ekb', managerId:'e-andrey', amount:180000, stage:'proposal', probability:40, createdAt:todayISO(), dueDate:shiftDate(10), comment:'Отправили КП'},
      {id:uid('dl'), title:'Оптовая поставка «Магазин №5»', clientId:'cl-market5', cityId:'c-barnaul', managerId:'e-horiki', amount:720000, stage:'closed_won', probability:100, createdAt:shiftDate(-15), dueDate:shiftDate(-2), comment:'Оплачено, отгружено'},
      {id:uid('dl'), title:'Поставка для «Кафе Экб»', clientId:'cl-cafe-ekb', cityId:'c-ekb', managerId:'e-andrey', amount:310000, stage:'lead', probability:10, createdAt:todayISO(), dueDate:shiftDate(20), comment:'Первичный контакт'},
      {id:uid('dl'), title:'Корпоративный заказ «ОмскХлеб»', clientId:null, cityId:'c-omsk', managerId:'e-dmitry', amount:550000, stage:'negotiation', probability:50, createdAt:shiftDate(-5), dueDate:shiftDate(8), comment:'Согласование условий'},
      {id:uid('dl'), title:'Розничный контракт «Точка 1»', clientId:null, cityId:'c-omsk', managerId:'e-dmitry', amount:95000, stage:'closed_lost', probability:0, createdAt:shiftDate(-20), dueDate:shiftDate(-10), comment:'Клиент отказался'},
    ],
    notifications: [],
  };
}
