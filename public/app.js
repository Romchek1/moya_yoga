  const longDays = ["Понедельник","Вторник","Среда","Четверг","Пятница","Суббота","Воскресенье"];
  const periods = ["Утро","День","Вечер"];
  const loadLabels = {light:"Лёгкая нагрузка",medium:"Средняя нагрузка",high:"Тяжёлая нагрузка"};
  const demoMode = !window.YOGA_CONFIG.scheduleUrl;
  const scheduleUrl = window.YOGA_CONFIG.scheduleUrl || "./data/schedule.demo.json";
  const schedule = longDays.map(() => []);
  const lessonNouns = {one:"занятие",few:"занятия",many:"занятий",other:"занятия"};
  const countForm = new Intl.PluralRules("ru");
  const lessons = document.querySelector("#lessons");
  const summary = document.querySelector("#day-summary");
  const day = document.querySelector("#day");
  const direction = document.querySelector("#direction");
  const coach = document.querySelector("#coach");
  const hall = document.querySelector("#hall");
  const load = document.querySelector("#load");
  const timeFrom = document.querySelector("#time-from");
  const timeTo = document.querySelector("#time-to");
  const timeError = document.querySelector("#time-error");
  const lessonDialog = document.querySelector("#lesson-dialog");
  const lessonTitle = document.querySelector("#lesson-title");
  const lessonDescription = document.querySelector("#lesson-description");
  const lessonWhen = document.querySelector("#lesson-when");
  const lessonWhere = document.querySelector("#lesson-where");
  const lessonConditions = document.querySelector("#lesson-conditions");
  document.querySelector("#lesson-more").href = document.querySelector("#directions-link").href;
  const filters = [day,direction,coach,hall,load,timeFrom,timeTo];
  for (const input of filters) input.disabled = true;
  document.querySelector("#demo-note").hidden = !demoMode;

  function parseSchedule(payload) {
    if (!Array.isArray(payload?.lessons)) throw new Error("Missing lessons array");
    const timeFormat = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    return payload.lessons.map((row,index) => {
      if (!row || typeof row !== "object") throw new Error(`Invalid lesson at index ${index}`);
      const {weekday,start,end,title,instructor,hall,status="",load="",description=""} = row;
      const valid = Number.isInteger(weekday) && weekday >= 1 && weekday <= 7
        && typeof start === "string" && timeFormat.test(start)
        && typeof end === "string" && timeFormat.test(end) && end > start
        && [title,instructor,hall].every(text => typeof text === "string" && text.trim())
        && ["","paid","registration"].includes(status)
        && ["","light","medium","high"].includes(load)
        && typeof description === "string";
      if (!valid) throw new Error(`Invalid lesson at index ${index}`);
      return {weekday,start,end,title:title.trim(),instructor:instructor.trim(),hall:hall.trim(),status,load,description:description.trim()};
    });
  }
  function node(tag, value, className) {
    const element = document.createElement(tag);
    element.textContent = value;
    if(className) element.className = className;
    return element;
  }
  function showLesson({start,end,title,instructor,hall,status,load,description}, weekday) {
    lessonTitle.textContent = title;
    lessonDescription.textContent = description || "О программе занятия и уровне подготовки можно узнать у студии.";
    lessonWhen.textContent = weekday+" · "+start+"–"+end+" по Томску";
    lessonWhere.textContent = [instructor,hall].join(" · ");
    const conditions = [
      loadLabels[load] && loadLabels[load]+(demoMode ? " (ориентировочно)" : ""),
      status && "Отдельная оплата",
      status === "registration" && "По записи"
    ].filter(Boolean);
    lessonConditions.textContent = conditions.join(" · ");
    lessonConditions.hidden = conditions.length === 0;
    lessonDialog.showModal();
  }
  function lessonCard(lesson, weekday) {
    const {start,end,title,instructor,hall,status} = lesson;
    const card = node("button","","lesson"+(status ? " paid" : ""));
    card.type = "button";
    card.setAttribute("aria-haspopup","dialog");
    const details = node("span","");
    const meta = node("span",instructor+" · "+hall,"meta");
    if (status) meta.append(node("span"," · Отдельная оплата","lesson-status"));
    details.append(node("span",title,"lesson-name"),meta);
    card.append(node("span",start+"–"+end,"lesson-time"),details);
    card.addEventListener("click",() => showLesson(lesson,weekday));
    return card;
  }
  function daySection(name,matches) {
    const dayBlock = node("section","","day-section");
    const dayPeriods = node("div","","day-periods");
    dayBlock.append(node("h2",name,"day-title"),dayPeriods);
    const groups = periods.map(() => []);
    for (const lesson of matches) {
      const hour = Number(lesson.start.slice(0,2));
      groups[hour < 12 ? 0 : hour < 17 ? 1 : 2].push(lesson);
    }
    for (const [index, group] of groups.entries()) {
      if (!group.length) continue;
      const section = node("section","","time-group");
      const grid = node("div","","lessons");
      grid.append(...group.map(lesson => lessonCard(lesson,name)));
      section.append(node("h3",periods[index],"time-heading"),grid);
      dayPeriods.append(section);
    }
    return dayBlock;
  }
  function render(animate = false) {
    const from = timeFrom.value;
    const to = timeTo.value;
    const reversed = Boolean(from && to && from > to);
    timeError.hidden = !reversed;
    timeTo.setAttribute("aria-invalid",String(reversed));
    if (reversed) {
      summary.textContent = "";
      lessons.replaceChildren();
      return;
    }
    const criteria = [["title",direction.value],["instructor",coach.value],["hall",hall.value],["load",load.value]];
    const indices = day.value === "" ? schedule.map((_,i) => i) : [Number(day.value)];
    const sections = [];
    let count = 0;
    for (const i of indices) {
      const matches = schedule[i].filter(lesson => {
        const {start} = lesson;
        return (!from || start >= from) && (!to || start <= to)
          && criteria.every(([column,value]) => !value || lesson[column] === value);
      });
      count += matches.length;
      if (matches.length) sections.push(daySection(longDays[i],matches));
    }
    summary.textContent = count+" "+lessonNouns[countForm.select(count)];
    const emptyMessage = schedule.some(group => group.length)
      ? "По выбранным условиям занятий нет. Попробуйте изменить фильтры."
      : "На эту неделю пока нет занятий.";
    lessons.replaceChildren(...(sections.length ? sections : [node("p",emptyMessage,"empty")]));
    lessons.classList.toggle("changed",animate);
  }
  async function loadSchedule() {
    lessons.setAttribute("aria-busy","true");
    const loading = node("p","Загружаем расписание…","empty");
    loading.setAttribute("role","status");
    lessons.replaceChildren(loading);
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(),10000);
    try {
      const response = await fetch(scheduleUrl,{
        headers:{Accept:"application/json"},
        cache:"no-cache",
        signal:request.signal
      });
      if (!response.ok) throw new Error(`Schedule HTTP ${response.status}`);
      const contentType = response.headers.get("content-type")?.split(";",1)[0].trim().toLowerCase();
      if (contentType !== "application/json") throw new Error("Schedule response must be JSON");
      const entries = parseSchedule(await response.json());
      entries.sort((a,b) => a.start.localeCompare(b.start));
      for (const lesson of entries) schedule[lesson.weekday-1].push(lesson);
      longDays.forEach((name,index) => day.append(new Option(name,String(index))));
      for (const [select,field] of [[direction,"title"],[coach,"instructor"],[hall,"hall"]]) {
        const values = [...new Set(entries.map(lesson => lesson[field]))];
        values.sort((a,b) => a.localeCompare(b,"ru",{numeric:true}));
        for (const value of values) select.append(new Option(value,value));
      }
      for (const input of filters) {
        input.disabled = false;
        input.addEventListener(input.type === "time" ? "input" : "change",() => render(true));
      }
      render();
    } catch (error) {
      console.error("Не удалось загрузить расписание",error);
      const message = node("p","Не удалось загрузить расписание. Обновите страницу или свяжитесь со студией.","empty");
      message.setAttribute("role","alert");
      lessons.replaceChildren(message);
    } finally {
      clearTimeout(timeout);
      lessons.removeAttribute("aria-busy");
    }
  }
  loadSchedule();

  const scenes = document.querySelectorAll(".page-background img");
  let currentScene = 0;
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  let rotation;
  function updateRotation() {
    clearInterval(rotation);
    if (motionPreference.matches || document.hidden) return;
    rotation = setInterval(() => {
      const next = (currentScene+1)%scenes.length;
      if (!scenes[next].complete || !scenes[next].naturalWidth) return;
      scenes[currentScene].classList.remove("current");
      scenes[next].classList.add("current");
      currentScene = next;
    },8000);
  }
  document.addEventListener("visibilitychange",updateRotation);
  motionPreference.addEventListener("change",updateRotation);
  updateRotation();
