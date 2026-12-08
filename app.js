function formatDateISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const todayISO = formatDateISO(new Date());
let currentSelectedDate = todayISO;
let calendarViewDate = new Date();

// Посилання на фонові зображення
const BG_PRESETS = {
  dark: '',
  arnold: 'https://i0.wp.com/www.muscleandfitness.com/wp-content/uploads/2020/07/Young-Arnold-Schwarzenegger-Working-Out-His-Chest-And-Arms-In-Venice-Beach.jpg?w=1109&h=614&crop=1&quality=86&strip=all',
  goggins: 'https://miro.medium.com/1*JlLg2D2_-ViW_AVW0Gh2vA.jpeg',
  gym: 'https://media.istockphoto.com/id/2185627610/photo/black-dumbbell-against-dark-background.jpg?s=612x612&w=0&k=20&c=vN8tSX1iSoEOCZHVOyxIbEKJEv87KIf63KQ0CZiq8hc='
};

let appData = JSON.parse(localStorage.getItem('fitProDataV7')) || {
  profile: {
    age: 16,
    height: 185,
    baseWeight: 106,
    deficitPercent: 20
  },
  apiKey: '',
  streak: 0,
  activeStage: 0,
  records: [
    { lift: 'Жим лежачи', kg: 70 }
  ],
  favorites: [
    { name: 'Протеїн + молоко', cal: 220, prot: 28, fat: 4, carb: 14 },
    { name: 'Курка 200г + Рис 150г', cal: 525, prot: 66, fat: 8, carb: 42 }
  ],
  stages: [
    {
      title: 'Тип 1: Груди / Трицепс',
      exercises: [
        { text: 'Розминка 5 хв', done: false },
        { text: 'Жим лежачи 4x10', done: false },
        { text: 'Бруси / Віджимання 3x12', done: false }
      ]
    },
    {
      title: 'Тип 2: Спина / Біцепс',
      exercises: [
        { text: 'Підтягування / Тяга 4x10', done: false },
        { text: 'Тяга гантелі 3x12', done: false },
        { text: 'Підйом на біцепс 3x12', done: false }
      ]
    },
    {
      title: 'Тип 3: Ноги / Плечі',
      exercises: [
        { text: 'Присідання зі штангою 4x10', done: false },
        { text: 'Жим стоячи 3x12', done: false },
        { text: 'Груша / Кардіо 15 хв', done: false }
      ]
    }
  ],
  days: {},
  design: {
    bg: 'dark',
    accent: '#00e676',
    font: "'Inter', sans-serif",
    radius: '16'
  }
};

function saveData() {
  localStorage.setItem('fitProDataV7', JSON.stringify(appData));
}

function ensureDayExists(dateStr) {
  if (!appData.days[dateStr]) {
    appData.days[dateStr] = {
      foods: [],
      weight: null,
      steps: 0,
      isTrainingDay: false,
      workoutCompleted: false
    };
  }
}

window.onload = () => {
  ensureDayExists(todayISO);
  document.getElementById('today-label').innerText = `Сьогодні: ${todayISO.split('-').reverse().slice(0,2).join('.')}`;
  
  loadProfileInputs();
  applySavedDesign();
  renderDaysStrip();
  renderFavorites();
  renderAllForDate();
  renderWorkoutStage();
  renderPRs();
  renderCalendar();
  document.getElementById('streak-count').innerText = appData.streak;
};

function renderDaysStrip() {
  const strip = document.getElementById('days-strip');
  strip.innerHTML = '';

  for (let i = -10; i <= 1; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = formatDateISO(d);
    ensureDayExists(iso);

    const shortDate = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
    const weekday = d.toLocaleDateString('uk-UA', { weekday: 'short' });
    const isActive = iso === currentSelectedDate ? 'active' : '';
    const icon = appData.days[iso].workoutCompleted ? '🔥' : (appData.days[iso].isTrainingDay ? '💪' : '');

    const btn = document.createElement('button');
    btn.className = `day-chip ${isActive}`;
    btn.innerHTML = `<span>${weekday} ${icon}</span><strong>${shortDate}</strong>`;
    btn.onclick = () => {
      currentSelectedDate = iso;
      renderDaysStrip();
      renderAllForDate();
      renderCalendar();
    };
    strip.appendChild(btn);
  }

  const activeEl = strip.querySelector('.day-chip.active');
  if (activeEl) activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}

function renderAllForDate() {
  const dParts = currentSelectedDate.split('-').reverse().slice(0, 2).join('.');
  document.getElementById('food-date-title').innerText = currentSelectedDate === todayISO ? 'Раціон на сьогодні' : `Раціон за ${dParts}`;
  
  recalculateGoals();
  renderFood();
  renderSteps();
  renderDailyLossStats();
  renderWorkoutDayButton();
  renderWeights();
}

function switchTab(tabId, btn) {
  document.querySelectorAll('.tab-section').forEach(sec => sec.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  btn.classList.add('active');
  if (tabId === 'tab-calendar') renderCalendar();
  if (tabId === 'tab-weight') renderWeights();
  if (tabId === 'tab-records') renderPRs();
}

// --- КАЛОРІЇ, БЖВ ТА РОЗРАХУНОК ВТРАТ ---
function loadProfileInputs() {
  const p = appData.profile;
  document.getElementById('user-age').value = p.age;
  document.getElementById('user-height').value = p.height;
  document.getElementById('user-base-weight').value = p.baseWeight;
  document.getElementById('deficit-percent').value = p.deficitPercent;
  document.getElementById('gemini-api-key').value = appData.apiKey || '';
}

function saveProfileAndRecalc() {
  appData.profile.age = parseInt(document.getElementById('user-age').value) || 16;
  appData.profile.height = parseInt(document.getElementById('user-height').value) || 185;
  appData.profile.baseWeight = parseFloat(document.getElementById('user-base-weight').value) || 106;
  appData.profile.deficitPercent = parseInt(document.getElementById('deficit-percent').value) || 0;
  saveData();
  recalculateGoals();
  renderFood();
  renderDailyLossStats();
}

function recalculateGoals() {
  ensureDayExists(currentSelectedDate);
  const isTraining = appData.days[currentSelectedDate].isTrainingDay;
  const { age, height, baseWeight, deficitPercent } = appData.profile;

  const bmr = (10 * baseWeight) + (6.25 * height) - (5 * age) + 5;
  const mult = isTraining ? 1.58 : 1.35;
  const maintenance = Math.round(bmr * mult);
  const targetCalories = Math.round(maintenance * (1 - deficitPercent / 100));

  const targetProtein = Math.round(baseWeight * 1.6);
  const targetFat = Math.round((targetCalories * 0.25) / 9);
  const targetCarbs = Math.max(50, Math.round((targetCalories - (targetProtein * 4) - (targetFat * 9)) / 4));

  document.getElementById('cal-goal-display').innerText = targetCalories;
  document.getElementById('prot-goal').innerText = targetProtein;
  document.getElementById('fat-goal').innerText = targetFat;
  document.getElementById('carb-goal').innerText = targetCarbs;

  const statusText = isTraining ? '💪 День тренування' : '🛋️ Відпочинок';
  document.getElementById('day-type-badge').innerText = statusText;
  document.getElementById('workout-day-status').innerText = statusText;

  return { maintenance, targetCalories, targetProtein, targetFat, targetCarbs };
}

function renderDailyLossStats() {
  ensureDayExists(currentSelectedDate);
  const dayData = appData.days[currentSelectedDate];
  const { maintenance } = recalculateGoals();
  const weight = appData.profile.baseWeight || 106;

  const eatenCal = (dayData.foods || []).reduce((sum, f) => sum + (f.cal || 0), 0);
  const steps = dayData.steps || 0;

  // Приблизна витрата калорій за крок залежно від ваги (~0.0005 * вага в кг)
  const stepBurnKcal = Math.round(steps * (weight * 0.00048));
  // Дефіцит відносно підтримки + бонусні калорії від кроків
  const totalDeficitKcal = eatenCal > 0 ? Math.max(0, (maintenance - eatenCal) + stepBurnKcal) : stepBurnKcal;
  // Приблизно 7700 ккал на 1 кг жиру
  const estFatGrams = Math.round((totalDeficitKcal / 7700) * 1000);

  document.getElementById('daily-loss-stats').innerHTML = `
    <div class="loss-box">
      <small class="muted-text">З кроків (${steps.toLocaleString('uk-UA')})</small>
      <strong>~${stepBurnKcal} ккал</strong>
    </div>
    <div class="loss-box">
      <small class="muted-text">Сумарний дефіцит</small>
      <strong>~${totalDeficitKcal} ккал</strong>
    </div>
    <div class="loss-box" style="grid-column: span 2;">
      <small class="muted-text">Приблизно спалено жиру за день</small>
      <strong>~${estFatGrams} г жиру</strong>
    </div>
  `;
}

function addFoodItem(name, cal, prot, fat = 0, carb = 0) {
  ensureDayExists(currentSelectedDate);
  appData.days[currentSelectedDate].foods.unshift({ name, cal, prot, fat, carb });
  saveData();
  renderFood();
  renderDailyLossStats();
}

function addManualFood() {
  const name = document.getElementById('food-name').value.trim() || 'Прийом їжі';
  const cal = parseInt(document.getElementById('food-cal').value) || 0;
  const prot = parseInt(document.getElementById('food-prot').value) || 0;
  const fat = parseInt(document.getElementById('food-fat').value) || 0;
  const carb = parseInt(document.getElementById('food-carb').value) || 0;
  if (cal <= 0) return;

  addFoodItem(name, cal, prot, fat, carb);
  ['food-name', 'food-cal', 'food-prot', 'food-fat', 'food-carb'].forEach(id => document.getElementById(id).value = '');
}

function deleteFood(index) {
  appData.days[currentSelectedDate].foods.splice(index, 1);
  saveData();
  renderFood();
  renderDailyLossStats();
}

function saveToFavorites(index) {
  const item = appData.days[currentSelectedDate].foods[index];
  if (!item) return;
  if (!appData.favorites.some(f => f.name === item.name)) {
    appData.favorites.unshift({ ...item });
    saveData();
    renderFavorites();
  }
}

function renderFavorites() {
  const bar = document.getElementById('favorites-bar');
  bar.innerHTML = '';
  appData.favorites.forEach(fav => {
    const btn = document.createElement('button');
    btn.className = 'fav-chip';
    btn.innerText = `⭐ ${fav.name} (+${fav.cal})`;
    btn.onclick = () => addFoodItem(fav.name, fav.cal, fav.prot, fav.fat, fav.carb);
    bar.appendChild(btn);
  });
}

function renderFood() {
  ensureDayExists(currentSelectedDate);
  const foods = appData.days[currentSelectedDate].foods;
  const { targetCalories } = recalculateGoals();

  let cal = 0, prot = 0, fat = 0, carb = 0;
  foods.forEach(f => {
    cal += f.cal || 0;
    prot += f.prot || 0;
    fat += f.fat || 0;
    carb += f.carb || 0;
  });

  document.getElementById('cal-current').innerText = cal;
  document.getElementById('prot-current').innerText = prot;
  document.getElementById('fat-current').innerText = fat;
  document.getElementById('carb-current').innerText = carb;
  document.getElementById('food-count-label').innerText = `${foods.length} позицій`;
  document.getElementById('cal-progress').style.width = Math.min((cal / targetCalories) * 100, 100) + '%';

  const list = document.getElementById('food-list');
  list.innerHTML = '';
  foods.forEach((item, index) => {
    list.innerHTML += `
      <li>
        <div>
          <div>${item.name}</div>
          <small class="muted-text">Б: ${item.prot}г · Ж: ${item.fat}г · В: ${item.carb}г</small>
        </div>
        <div style="display:flex; align-items:center; gap:2px;">
          <strong>+${item.cal}</strong>
          <button class="icon-btn" onclick="saveToFavorites(${index})" title="В обране">⭐</button>
          <button class="delete-btn" onclick="deleteFood(${index})">×</button>
        </div>
      </li>
    `;
  });
}

// --- КРОКИ ---
function addSteps(num) {
  ensureDayExists(currentSelectedDate);
  appData.days[currentSelectedDate].steps = (appData.days[currentSelectedDate].steps || 0) + num;
  saveData();
  renderSteps();
  renderDailyLossStats();
}

function addCustomSteps() {
  const inp = document.getElementById('steps-custom');
  const val = parseInt(inp.value);
  if (!val || val <= 0) return;
  addSteps(val);
  inp.value = '';
}

function renderSteps() {
  ensureDayExists(currentSelectedDate);
  document.getElementById('steps-current').innerText = (appData.days[currentSelectedDate].steps || 0).toLocaleString('uk-UA');
}

// --- ПІДРАХУНОК ЇЖІ (GEMINI API + НАДІЙНИЙ РОЗРАХУНОК) ---
function saveApiKey() {
  appData.apiKey = document.getElementById('gemini-api-key').value.trim();
  saveData();
  alert('Ключ збережено!');
}

const basicFoods = [
  { keys: ['курк', 'грудк', 'куряч', 'hähnchen', 'huhn'], name: 'Куряча грудка', cal: 165, p: 31, f: 3.6, c: 0 },
  { keys: ['рис', 'reis'], name: 'Рис', cal: 130, p: 2.7, f: 0.3, c: 28 },
  { keys: ['гречк'], name: 'Гречка', cal: 110, p: 4.2, f: 1.1, c: 21 },
  { keys: ['яйц', 'яєч', 'ei', 'eier'], name: 'Яйця', cal: 155, p: 13, f: 11, c: 1.1 },
  { keys: ['сир', 'творог', 'quark'], name: 'Сир / Творог', cal: 120, p: 17, f: 2, c: 3 },
  { keys: ['банан', 'banane'], name: 'Банан', cal: 89, p: 1.1, f: 0.3, c: 23 },
  { keys: ['хліб', 'brot'], name: 'Хліб', cal: 265, p: 9, f: 3.2, c: 49 },
  { keys: ['протеїн', 'whey'], name: 'Протеїн', cal: 380, p: 75, f: 6, c: 7 },
  { keys: ['картош', 'картопл', 'kartoffel'], name: 'Картопля', cal: 82, p: 2, f: 0.1, c: 18 },
  { keys: ['макарон', 'паста', 'nudeln'], name: 'Макарони', cal: 150, p: 5, f: 1, c: 30 },
  { keys: ['зефір', 'мармелад', 'haribo'], name: 'Мармелад / Зефір', cal: 320, p: 2, f: 0.2, c: 78 }
];

function smartFallbackFood(text) {
  const lower = text.toLowerCase();
  const gramsMatch = lower.match(/(\d+)\s*(г|гр|g|ml|мл)?/);
  const grams = gramsMatch ? parseInt(gramsMatch[1]) : 150;
  const mult = grams / 100;

  for (const item of basicFoods) {
    if (item.keys.some(k => lower.includes(k))) {
      return {
        name: `${item.name} (~${grams}г)`,
        cal: Math.round(item.cal * mult),
        prot: Math.round(item.p * mult),
        fat: Math.round(item.f * mult),
        carb: Math.round(item.c * mult)
      };
    }
  }

  return {
    name: text,
    cal: Math.round(grams * 1.8),
    prot: Math.round(grams * 0.12),
    fat: Math.round(grams * 0.06),
    carb: Math.round(grams * 0.18)
  };
}

async function callGeminiAPI(partsArray) {
  const cleanKey = (appData.apiKey || '').trim();
  if (!cleanKey) throw new Error('NO_KEY');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: partsArray }],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`HTTP_${response.status}: ${errBody}`);
  }

  const data = await response.json();
  const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!candidateText) throw new Error('EMPTY_RESPONSE');

  return JSON.parse(candidateText.replace(/```json|```/g, '').trim());
}

async function analyzeFoodWithAI() {
  const promptText = document.getElementById('ai-food-prompt').value.trim();
  if (!promptText) return;

  const btn = document.getElementById('ai-calc-btn');
  const note = document.getElementById('ai-status-note');
  btn.innerText = '⏳';
  btn.disabled = true;
  note.innerText = '';

  if (!appData.apiKey) {
    const fb = smartFallbackFood(promptText);
    addFoodItem(fb.name, fb.cal, fb.prot, fb.fat, fb.carb);
    document.getElementById('ai-food-prompt').value = '';
    note.innerText = 'Додано за авто-оцінкою (без API ключа).';
    btn.innerText = 'Додати';
    btn.disabled = false;
    return;
  }

  try {
    const parsed = await callGeminiAPI([
      {
        text: `Оціни калорійність та БЖВ для їжі: "${promptText}". Поверни ТІЛЬКИ JSON у форматі {"name": "назва з вагою українською", "cal": число, "prot": число, "fat": число, "carb": число}.`
      }
    ]);
    addFoodItem(`✨ ${parsed.name || promptText}`, Math.round(parsed.cal || 0), Math.round(parsed.prot || 0), Math.round(parsed.fat || 0), Math.round(parsed.carb || 0));
    document.getElementById('ai-food-prompt').value = '';
    note.innerText = 'Пораховано через Gemini API.';
  } catch (err) {
    const fb = smartFallbackFood(promptText);
    addFoodItem(fb.name, fb.cal, fb.prot, fb.fat, fb.carb);
    document.getElementById('ai-food-prompt').value = '';
    note.innerText = `API не відповіло (${err.message.split(':')[0]}), використано авто-оцінку.`;
  } finally {
    btn.innerText = 'Додати';
    btn.disabled = false;
  }
}

async function analyzePhotoWithAI(event) {
  const file = event.target.files[0];
  if (!file) return;
  const note = document.getElementById('ai-status-note');

  if (!appData.apiKey) {
    alert('Для аналізу фото встав ключ Gemini у вкладці "Профіль".');
    return;
  }

  note.innerText = 'Аналізую фото...';
  const reader = new FileReader();
  reader.onload = async () => {
    const base64Data = reader.result.split(',')[1];
    try {
      const parsed = await callGeminiAPI([
        { text: 'Визнач страву на фото, вагу порції та оціни калорії і БЖВ. Відповідай ТІЛЬКИ JSON: {"name": "назва українською", "cal": число, "prot": число, "fat": число, "carb": число}' },
        { inline_data: { mime_type: file.type, data: base64Data } }
      ]);
      addFoodItem(`📸 ${parsed.name || 'Страва по фото'}`, Math.round(parsed.cal || 0), Math.round(parsed.prot || 0), Math.round(parsed.fat || 0), Math.round(parsed.carb || 0));
      note.innerText = 'Фото розпізнано!';
    } catch (e) {
      note.innerText = 'Помилка розпізнавання фото (перевір ключ або з\'єднання).';
    }
  };
  reader.readAsDataURL(file);
}

// --- КАЛЕНДАР ---
function changeCalendarMonth(offset) {
  calendarViewDate.setMonth(calendarViewDate.getMonth() + offset);
  renderCalendar();
}

function renderCalendar() {
  const year = calendarViewDate.getFullYear();
  const month = calendarViewDate.getMonth();
  document.getElementById('calendar-month-title').innerText = calendarViewDate.toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' });

  const grid = document.getElementById('calendar-grid');
  grid.innerHTML = '';

  const firstDay = new Date(year, month, 1).getDay();
  const startOffset = firstDay === 0 ? 6 : firstDay - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  for (let i = 0; i < startOffset; i++) {
    grid.innerHTML += `<div class="cal-cell empty"></div>`;
  }

  const { targetCalories } = recalculateGoals();

  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dData = appData.days[iso];

    let statusClass = '';
    let dot = '';

    if (dData) {
      const totalCal = (dData.foods || []).reduce((acc, f) => acc + (f.cal || 0), 0);
      if (dData.workoutCompleted) {
        statusClass = 'status-fire';
        dot = '🔥';
      } else if (totalCal > 0 && totalCal <= targetCalories + 100) {
        statusClass = 'status-good';
        dot = '✅';
      } else if (totalCal > targetCalories + 100 || dData.isTrainingDay || dData.steps > 0) {
        statusClass = 'status-warn';
        dot = '•';
      }
    }

    const isToday = iso === todayISO ? 'today' : '';
    const isSel = iso === currentSelectedDate ? 'selected' : '';

    const cell = document.createElement('div');
    cell.className = `cal-cell ${statusClass} ${isToday} ${isSel}`;
    cell.innerHTML = `<span>${day}</span><span class="cal-dot">${dot}</span>`;
    cell.onclick = () => {
      currentSelectedDate = iso;
      ensureDayExists(iso);
      renderDaysStrip();
      renderAllForDate();
      renderCalendar();
      showCalendarDayDetails(iso);
    };
    grid.appendChild(cell);
  }
  showCalendarDayDetails(currentSelectedDate);
}

function showCalendarDayDetails(iso) {
  const d = appData.days[iso];
  const dLabel = iso.split('-').reverse().join('.');
  document.getElementById('cal-summary-title').innerText = `Звіт за ${dLabel}`;

  if (!d || (d.foods.length === 0 && !d.weight && !d.workoutCompleted && !d.steps)) {
    document.getElementById('cal-summary-body').innerHTML = 'За цей день записів ще немає.';
    return;
  }

  const cal = d.foods.reduce((s, f) => s + f.cal, 0);
  const prot = d.foods.reduce((s, f) => s + f.prot, 0);

  document.getElementById('cal-summary-body').innerHTML = `
    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; color: var(--text-main);">
      <div>🍗 Калорії: <strong>${cal} ккал</strong></div>
      <div>🥩 Білок: <strong>${prot} г</strong></div>
      <div>👟 Кроки: <strong>${d.steps || 0}</strong></div>
      <div>⚖️ Вага: <strong>${d.weight ? d.weight + ' кг' : '—'}</strong></div>
      <div style="grid-column: span 2;">🔥 Тренування: <strong>${d.workoutCompleted ? 'Виконано!' : (d.isTrainingDay ? 'Заплановано' : 'Відпочинок')}</strong></div>
    </div>
  `;
}

// --- ТРЕНУВАННЯ, РЕКОРДИ ТА ТАЙМЕР ---
function toggleTrainingDayForDate() {
  ensureDayExists(currentSelectedDate);
  appData.days[currentSelectedDate].isTrainingDay = !appData.days[currentSelectedDate].isTrainingDay;
  saveData();
  renderDaysStrip();
  renderAllForDate();
}

function renderWorkoutDayButton() {
  ensureDayExists(currentSelectedDate);
  const isTraining = appData.days[currentSelectedDate].isTrainingDay;
  const btn = document.getElementById('toggle-training-btn');
  if (isTraining) {
    btn.innerText = '✅ Тренувальний день активовано';
    btn.style.background = '#38bdf8';
  } else {
    btn.innerText = '💪 Почати тренування сьогодні';
    btn.style.background = 'var(--accent)';
  }
}

function selectWorkoutStage(idx) {
  appData.activeStage = idx;
  saveData();
  renderWorkoutStage();
}

function nextStageManual() {
  appData.activeStage = (appData.activeStage + 1) % 3;
  saveData();
  renderWorkoutStage();
}

function updateStageTitle() {
  const val = document.getElementById('stage-title-input').value.trim();
  if (val) {
    appData.stages[appData.activeStage].title = val;
    saveData();
  }
}

function renderWorkoutStage() {
  const idx = appData.activeStage;
  document.querySelectorAll('.stage-btn').forEach((b, i) => b.classList.toggle('active', i === idx));

  const stage = appData.stages[idx];
  document.getElementById('stage-title-input').value = stage.title;

  const list = document.getElementById('exercise-list');
  list.innerHTML = '';

  let doneCount = 0;
  stage.exercises.forEach((ex, i) => {
    if (ex.done) doneCount++;
    list.innerHTML += `
      <li>
        <label style="display:flex; align-items:center; gap:10px; cursor:pointer; flex:1;">
          <input type="checkbox" ${ex.done ? 'checked' : ''} onchange="toggleExercise(${i})" style="width:19px; height:19px; accent-color: var(--accent);">
          <span style="${ex.done ? 'text-decoration: line-through; opacity: 0.5;' : ''}">${ex.text}</span>
        </label>
        <div style="display:flex; align-items:center; gap:4px;">
          <button class="btn-small" onclick="quickStartRest()" title="Відпочинок">⏱️</button>
          <button class="delete-btn" onclick="deleteExercise(${i})">×</button>
        </div>
      </li>
    `;
  });

  const total = stage.exercises.length;
  const completeBtn = document.getElementById('complete-workout-btn');
  if (total > 0 && doneCount === total) {
    completeBtn.disabled = false;
    completeBtn.innerText = `🔥 Завершити (${doneCount}/${total})`;
  } else {
    completeBtn.disabled = true;
    completeBtn.innerText = `🔒 Завершити (${doneCount}/${total})`;
  }
}

function quickStartRest() {
  resetTimer();
  toggleTimer();
}

function checkAllExercises() {
  appData.stages[appData.activeStage].exercises.forEach(ex => ex.done = true);
  saveData();
  renderWorkoutStage();
}

function addExercise() {
  const input = document.getElementById('exercise-input');
  const text = input.value.trim();
  if (!text) return;
  appData.stages[appData.activeStage].exercises.push({ text, done: false });
  input.value = '';
  saveData();
  renderWorkoutStage();
}

function toggleExercise(i) {
  appData.stages[appData.activeStage].exercises[i].done = !appData.stages[appData.activeStage].exercises[i].done;
  saveData();
  renderWorkoutStage();
}

function deleteExercise(i) {
  appData.stages[appData.activeStage].exercises.splice(i, 1);
  saveData();
  renderWorkoutStage();
}

function completeWorkout() {
  const oldStreak = appData.streak;
  appData.streak += 1;

  ensureDayExists(currentSelectedDate);
  appData.days[currentSelectedDate].isTrainingDay = true;
  appData.days[currentSelectedDate].workoutCompleted = true;

  appData.stages[appData.activeStage].exercises.forEach(ex => ex.done = false);
  appData.activeStage = (appData.activeStage + 1) % 3;

  saveData();
  renderDaysStrip();
  renderWorkoutStage();
  renderCalendar();
  triggerStreakAnimation(oldStreak, appData.streak);
}

function triggerStreakAnimation(fromNum, toNum) {
  const overlay = document.getElementById('streak-overlay');
  const roller = document.getElementById('streak-roller-num');
  const badge = document.getElementById('header-streak-badge');

  roller.innerText = fromNum;
  overlay.classList.remove('hidden');

  setTimeout(() => {
    roller.innerText = toNum;
    roller.style.transform = 'scale(1.3)';
    roller.style.transition = 'transform 0.3s ease';
    document.getElementById('streak-count').innerText = toNum;
    badge.classList.add('streak-pulse');
    setTimeout(() => {
      roller.style.transform = 'scale(1)';
      badge.classList.remove('streak-pulse');
    }, 350);
  }, 450);
}

function closeStreakModal() {
  document.getElementById('streak-overlay').classList.add('hidden');
}

// Рекорди
function savePR() {
  const nameInp = document.getElementById('pr-lift-name');
  const kgInp = document.getElementById('pr-lift-kg');
  const lift = nameInp.value.trim();
  const kg = parseFloat(kgInp.value);
  if (!lift || !kg || kg <= 0) return;

  const existing = appData.records.find(r => r.lift.toLowerCase() === lift.toLowerCase());
  if (existing) {
    existing.kg = kg;
  } else {
    appData.records.unshift({ lift, kg });
  }
  nameInp.value = '';
  kgInp.value = '';
  saveData();
  renderPRs();
}

function renderPRs() {
  const list = document.getElementById('pr-list');
  list.innerHTML = '';
  document.getElementById('pr-count-label').innerText = `${appData.records.length} записів`;

  appData.records.forEach((r, idx) => {
    list.innerHTML += `
      <li>
        <span>🏆 ${r.lift}</span>
        <div>
          <strong style="color: var(--accent); font-size: 1rem;">${r.kg} кг</strong>
          <button class="delete-btn" onclick="deletePR(${idx})">×</button>
        </div>
      </li>
    `;
  });
}

function deletePR(idx) {
  appData.records.splice(idx, 1);
  saveData();
  renderPRs();
}

// Сигнал кінця таймера (свій аудіофайл timer_alert.mp3 або звуковий сигнал + вібрація)
function triggerTimerEndAlert() {
  document.getElementById('timer-alert-banner').classList.remove('hidden');
  if (navigator.vibrate) navigator.vibrate([250, 120, 250]);

  const customAudio = document.getElementById('custom-timer-audio');
  if (customAudio) {
    customAudio.currentTime = 0;
    customAudio.play().catch(() => {
      playFallbackSignal();
    });
  } else {
    playFallbackSignal();
  }
}

function hideTimerBanner() {
  document.getElementById('timer-alert-banner').classList.add('hidden');
}

function playFallbackSignal() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [660, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.18);
      gain.gain.setValueAtTime(0.16, ctx.currentTime + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.18 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.18);
      osc.stop(ctx.currentTime + idx * 0.18 + 0.17);
    });
  } catch (e) {}
}

let timerSeconds = 90, defaultTimer = 90, timerInterval = null;

function updateTimerDisplay() {
  const m = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
  const s = String(timerSeconds % 60).padStart(2, '0');
  document.getElementById('timer-display').innerText = `${m}:${s}`;
}

function setTimer(sec) {
  clearInterval(timerInterval);
  timerInterval = null;
  document.getElementById('timer-start-btn').innerText = 'Старт';
  defaultTimer = sec;
  timerSeconds = sec;
  updateTimerDisplay();
}

function toggleTimer() {
  const btn = document.getElementById('timer-start-btn');
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
    btn.innerText = 'Продовжити';
  } else {
    btn.innerText = 'Пауза';
    timerInterval = setInterval(() => {
      if (timerSeconds > 0) {
        timerSeconds--;
        updateTimerDisplay();
      } else {
        clearInterval(timerInterval);
        timerInterval = null;
        btn.innerText = 'Старт';
        triggerTimerEndAlert();
        resetTimer();
      }
    }, 1000);
  }
}

function resetTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  document.getElementById('timer-start-btn').innerText = 'Старт';
  timerSeconds = defaultTimer;
  updateTimerDisplay();
}

// --- ВАГА ТА ГРАФІК ---
function addWeightForSelectedDate() {
  const input = document.getElementById('weight-input');
  const val = parseFloat(input.value);
  if (!val || val <= 0) return;

  ensureDayExists(currentSelectedDate);
  appData.days[currentSelectedDate].weight = val;
  appData.profile.baseWeight = val;
  document.getElementById('user-base-weight').value = val;

  input.value = '';
  saveData();
  recalculateGoals();
  renderWeights();
  renderDailyLossStats();
}

function renderWeights() {
  const list = document.getElementById('weight-list');
  list.innerHTML = '';

  const entries = Object.entries(appData.days)
    .filter(([_, d]) => d.weight !== null)
    .sort((a, b) => b[0].localeCompare(a[0]));

  if (entries.length > 0) {
    const latest = entries[0][1].weight;
    const first = entries[entries.length - 1][1].weight;
    const diff = (latest - first).toFixed(1);

    document.getElementById('current-weight').innerText = latest;
    const diffEl = document.getElementById('weight-diff');
    diffEl.innerText = (diff > 0 ? `+${diff}` : diff) + ' кг';
    diffEl.style.color = diff <= 0 ? 'var(--accent)' : '#ff5252';
  }

  entries.forEach(([dateStr, d]) => {
    const dShort = dateStr.split('-').reverse().slice(0, 2).join('.');
    list.innerHTML += `
      <li>
        <span class="muted-text">${dShort}</span>
        <strong>${d.weight} кг</strong>
      </li>
    `;
  });

  renderWeightChart(entries.slice().reverse());
}

function renderWeightChart(chronologicalEntries) {
  const container = document.getElementById('weight-chart-container');
  if (chronologicalEntries.length < 2) {
    container.innerHTML = '<span class="muted-text">Додай хоча б 2 записи ваги, щоб побачити графік прогресу 📈</span>';
    return;
  }

  const weights = chronologicalEntries.map(e => e[1].weight);
  const minW = Math.min(...weights) - 0.5;
  const maxW = Math.max(...weights) + 0.5;
  const w = 320, h = 90;

  const points = weights.map((val, idx) => {
    const x = (idx / (weights.length - 1)) * (w - 20) + 10;
    const y = h - ((val - minW) / (maxW - minW)) * (h - 20) - 10;
    return `${x},${y}`;
  }).join(' ');

  container.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:95px; overflow:visible;">
      <polyline fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${points}" />
    </svg>
  `;
}

// --- ДИЗАЙН, ФОНИ ТА БЕКАП ---
function updateDesign() {
  const bg = document.getElementById('bg-preset').value;
  const accent = document.getElementById('accent-picker').value;
  const font = document.getElementById('font-picker').value;
  const radius = document.getElementById('radius-picker').value;
  appData.design = { bg, accent, font, radius };
  saveData();
  applySavedDesign();
}

function applySavedDesign() {
  const { bg = 'dark', accent, font, radius } = appData.design;
  const container = document.getElementById('app-container');
  const bgUrl = BG_PRESETS[bg] || '';

  if (bgUrl) {
    container.style.backgroundImage = `url('${bgUrl}')`;
    container.classList.add('has-bg-image');
  } else {
    container.style.backgroundImage = 'none';
    container.classList.remove('has-bg-image');
  }

  document.documentElement.style.setProperty('--accent', accent);
  document.documentElement.style.setProperty('--font-family', font);
  document.documentElement.style.setProperty('--radius', radius + 'px');

  document.getElementById('bg-preset').value = bg;
  document.getElementById('accent-picker').value = accent;
  document.getElementById('font-picker').value = font;
  document.getElementById('radius-picker').value = radius;
}

function exportData() {
  const code = btoa(unescape(encodeURIComponent(JSON.stringify(appData))));
  navigator.clipboard.writeText(code).then(() => {
    alert('Код бекапу скопійовано в буфер обміну!');
  });
}

function importData() {
  const code = prompt('Встав сюди раніше збережений код бекапу:');
  if (!code) return;
  try {
    const decoded = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
    appData = decoded;
    saveData();
    location.reload();
  } catch (e) {
    alert('Невірний код бекапу!');
  }
}