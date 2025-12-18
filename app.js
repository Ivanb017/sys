// ==========================================
// 1. SISTEMA DE PIN (GLOBAL)
// ==========================================
var PIN_SECRETO = "1700";
var pinActual = "";

if (localStorage.getItem('app_unlocked') === 'true') {
    var estilo = document.createElement('style');
    estilo.innerHTML = '#lockScreen { display: none !important; }';
    document.head.appendChild(estilo);
}

function pressPin(num) {
    if (localStorage.getItem('app_unlocked') === 'true') return;
    pinActual += num.toString();
    actualizarPuntos();
    if (pinActual.length === 4) setTimeout(verificarPin, 100);
}

function clearPin() {
    pinActual = "";
    actualizarPuntos();
}

function actualizarPuntos() {
    var dots = document.querySelectorAll('.pin-dot');
    for (var i = 0; i < dots.length; i++) {
        if (i < pinActual.length) dots[i].classList.add('filled');
        else dots[i].classList.remove('filled');
        dots[i].classList.remove('error');
    }
}

function verificarPin() {
    var pantalla = document.getElementById('lockScreen');
    var dots = document.querySelectorAll('.pin-dot');
    if (pinActual === PIN_SECRETO) {
        localStorage.setItem('app_unlocked', 'true');
        if (pantalla) {
            pantalla.classList.add('unlocking');
            setTimeout(function() { pantalla.style.display = 'none'; }, 500);
        }
    } else {
        for (var i = 0; i < dots.length; i++) dots[i].classList.add('error');
        if (navigator.vibrate) navigator.vibrate(200);
        setTimeout(function() { pinActual = ""; actualizarPuntos(); }, 400);
    }
}

// ==========================================
// 2. LÓGICA PRINCIPAL (V44 CLEANSED)
// ==========================================
(() => {
  "use strict";

  document.addEventListener('DOMContentLoaded', function() {
    
    /* CONFIGURATION */
    const CONFIG = { ver: "arc_v44_final", soundEnabled: true, haptics: true };
    const MAX_STAT_XP = 10000; 
    const USER_NAME = "Iván"; 

    /* AUDIO ENGINE */
    const AudioSys = {
        ctx: null,
        systemSound: null,
        init: () => {
            if (!CONFIG.soundEnabled) return;
            try {
                AudioSys.systemSound = new Audio('system.mp3');
                AudioSys.systemSound.volume = 0.6;
                AudioSys.systemSound.onerror = () => {}; 
            } catch (e) {}
            try {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                if (AudioContext) AudioSys.ctx = new AudioContext();
            } catch (e) {}
        },
        play: (type) => {
            if (!CONFIG.soundEnabled) return;
            if (AudioSys.ctx && AudioSys.ctx.state === 'suspended') AudioSys.ctx.resume();
            const now = AudioSys.ctx ? AudioSys.ctx.currentTime : 0;

            if (type === 'system' || type === 'open' || type === 'error') {
                if (AudioSys.systemSound && AudioSys.systemSound.readyState >= 2) {
                    AudioSys.systemSound.currentTime = 0;
                    AudioSys.systemSound.play().catch(e => {});
                } else if (AudioSys.ctx) {
                    playTone(1200, 'sine', now, 0.5, 0.1);
                }
            }
            else if (type === 'click') {
                if(AudioSys.ctx) playTone(1200, 'sine', now, 0.05, 0.02);
            } 
            else if (type === 'success') {
                if(AudioSys.ctx) {
                    playTone(880, 'sine', now, 0.1, 0.1);
                    setTimeout(() => playTone(1760, 'sine', now + 0.1, 0.2, 0.1), 100);
                }
            } 
            else if (type === 'levelup') {
                if(AudioSys.ctx) {
                    const osc = (f, t) => playTone(f, 'triangle', now + t, 1.5, 0.1);
                    osc(261.63, 0); osc(329.63, 0.1); osc(392.00, 0.2); osc(523.25, 0.3);
                }
            } 
        }
    };

    const playTone = (freq, type, startTime, dur, vol) => {
        const osc = AudioSys.ctx.createOscillator();
        const gain = AudioSys.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(vol, startTime + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
        osc.connect(gain);
        gain.connect(AudioSys.ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + dur + 0.1);
    };

    /* HELPERS */
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
    const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
    const pad2 = (n) => String(n).padStart(2, "0");
    function dateToKey(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
    function keyToDate(k) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); }
    function todayKey() { return dateToKey(new Date()); }
    function niceDate(key) {
        const dt = keyToDate(key);
        const wd = dt.toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "");
        const mo = dt.toLocaleDateString("es-ES", { month: "short" }).replace(".", "");
        const day = dt.getDate();
        return `${wd.charAt(0).toUpperCase() + wd.slice(1)} ${day} ${mo.charAt(0).toUpperCase() + mo.slice(1)}`;
    }
    function safeParse(text) { try { return { ok: true, v: JSON.parse(text) }; } catch { return { ok: false, v: null }; } }
    function uid() { return Math.random().toString(36).substr(2, 9); }
    function escapeHTML(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c])); }

    /* STORAGE & CONFIG */
    const LS_KEY = "arc_system_v10_data"; 
    const HEAT_START = "2025-01-01";
    const HEAT_END   = "2025-12-31";

    function xpForLevel(level) {
        const L = Math.max(1, level);
        return Math.round(2000 + (Math.pow(L, 1.2) * 100));
    }
    
    function getRank(level) {
        if (level >= 100) return "S";
        if (level >= 80) return "A";
        if (level >= 60) return "B";
        if (level >= 40) return "C";
        if (level >= 20) return "D";
        return "E";
    }

    function capsForLevel(levelAtDay) {
        const lvlXP = xpForLevel(levelAtDay); 
        let speedFactor = 0.65 - ((levelAtDay / 150) * 0.35);
        speedFactor = Math.max(0.30, speedFactor); 
        const dailyPotential = lvlXP * speedFactor;
        return {
            levelXP: lvlXP,
            physical: Math.round(dailyPotential * PARTS.physical),
            knowledge: Math.round(dailyPotential * PARTS.knowledge),
            nutrition: Math.round(dailyPotential * PARTS.nutrition),
            sleep: Math.round(dailyPotential * PARTS.sleep),
            discipline: Math.round(dailyPotential * PARTS.discipline),
            customPool: Math.round(dailyPotential * CUSTOM_POOL),
            gym: Math.max(50, Math.round(dailyPotential * 0.08))
        };
    }
    function physicalTargetsForLevel(level) {
        const L = Math.max(1, level);
        const squats = clamp(Math.round(20 + (L * 1.2)), 20, 200);
        const abs    = clamp(Math.round(20 + (L * 1.0)), 20, 150);
        const push   = clamp(Math.round(10 + (L * 0.6)), 10, 100);
        const cardio = clamp(Math.round(10 + (L * 0.34)), 10, 60);
        return { squats, abs, pushups: push, cardioMin: cardio };
    }
    const PARTS = { physical: 0.30, knowledge: 0.25, nutrition: 0.15, sleep: 0.10, discipline: 0.10 };
    const CUSTOM_POOL = 1.0 - (PARTS.physical + PARTS.knowledge + PARTS.nutrition + PARTS.sleep + PARTS.discipline);

    /* STATE MANAGEMENT */
    const DEFAULT_STATE = {
        meta: { schema: 12, createdAt: Date.now(), lastWeeklyCheck: null },
        player: { level: 1, xpInLevel: 0, stats: { physical: 0, knowledge: 0, nutrition: 0, sleep: 0, discipline: 0 } },
        settings: { playerName: "Usuario", haptics: true, sound: true },
        ui: { activeTab: "daily", selectedDate: null, accOpen: { primary: true, secondary: true } },
        briefings: { byDate: {} },
        habits: { custom: [{ id: uid(), name: "Hidratación", category: "Salud", enabled: true }, { id: uid(), name: "Finanzas", category: "Gestión", enabled: true }] },
        history: { days: {} },
        penalty: { active: false, task: "", date: null }
    };

    function migrate(s) {
        if (!s || typeof s !== "object") return structuredClone(DEFAULT_STATE);
        if (!s.player) s.player = structuredClone(DEFAULT_STATE.player);
        if (!s.player.stats) s.player.stats = { physical: 0, knowledge: 0, nutrition: 0, sleep: 0, discipline: 0 };
        if (!s.habits) s.habits = structuredClone(DEFAULT_STATE.habits);
        if (!s.history) s.history = { days: {} };
        if (!s.settings) s.settings = structuredClone(DEFAULT_STATE.settings);
        if (!s.penalty) s.penalty = { active: false, task: "", date: null };
        return s;
    }
    
    function loadState() {
        const raw = localStorage.getItem(LS_KEY);
        if (!raw) return structuredClone(DEFAULT_STATE);
        const p = safeParse(raw);
        return p.ok ? migrate(p.v) : structuredClone(DEFAULT_STATE);
    }
    let State = loadState();
    const saveState = () => localStorage.setItem(LS_KEY, JSON.stringify(State));
    CONFIG.soundEnabled = State.settings.sound !== false;

    /* LOGIC CORE */
    function blankDay(key, levelAtDay) {
        return {
            v: 9, date: key, levelAtDay,
            physDone: false, gymDone: false, studyDone: false, readDone: false, nutritionOk: false, sleepScore: null,
            physEx: { push: false, abs: false, squat: false, cardio: false },
            custom: {},
            xp: { physical: 0, gym: 0, knowledge: 0, nutrition: 0, sleep: 0, custom: 0, discipline: 0 },
            totals: { xp: 0, complete: false }, updatedAt: Date.now()
        };
    }
    function getDay(key) {
        if (!State.history.days[key]) { State.history.days[key] = blankDay(key, State.player.level); saveState(); }
        if (!State.history.days[key].physEx) State.history.days[key].physEx = { push: false, abs: false, squat: false, cardio: false };
        return State.history.days[key];
    }
    function sumCustomXP(map) { let t = 0; if (!map) return 0; for (const id of Object.keys(map)) t += Number(map[id]?.xp || 0); return t; }
    
    function recomputeDay(day) {
        const caps = capsForLevel(day.levelAtDay);
        day.xp.gym = clamp(day.xp.gym || 0, 0, caps.gym);
        day.xp.knowledge = clamp(day.xp.knowledge || 0, 0, caps.knowledge);
        day.xp.nutrition = clamp(day.xp.nutrition || 0, 0, caps.nutrition);
        day.xp.sleep = clamp(day.xp.sleep || 0, 0, caps.sleep);
        day.xp.custom = clamp(sumCustomXP(day.custom), 0, caps.customPool);
        day.xp.discipline = clamp(day.xp.discipline || 0, 0, caps.discipline);
        let pCount = 0;
        if(day.physEx.push) pCount++; if(day.physEx.abs) pCount++; if(day.physEx.squat) pCount++; if(day.physEx.cardio) pCount++;
        day.xp.physical = Math.round(pCount * (caps.physical / 4));
        day.physDone = (pCount === 4);
        const eligible = day.physDone && (day.studyDone && day.readDone) && day.nutritionOk && (Number.isFinite(day.sleepScore));
        day.xp.discipline = eligible ? caps.discipline : 0;
        day.totals.complete = eligible;
        day.totals.xp = day.xp.physical + day.xp.gym + day.xp.knowledge + day.xp.nutrition + day.xp.sleep + day.xp.custom + day.xp.discipline;
        day.updatedAt = Date.now();
    }
    function currentLevelXP() { return xpForLevel(State.player.level); }
    function xpPercent() { return clamp(State.player.xpInLevel / Math.max(1, currentLevelXP()), 0, 1); }
    
    function addXP(amount, statCategory = null) {
        if(State.penalty.active) return; 

        if (!Number.isFinite(amount) || amount <= 0) return;
        let xp = Math.round(amount);
        const oldLevel = State.player.level;

        if(statCategory && State.player.stats[statCategory] !== undefined) State.player.stats[statCategory] += xp;
        else if (statCategory === 'physical_split') State.player.stats.physical += xp;
        
        let levelUp = false;
        while (xp > 0) {
            const need = currentLevelXP();
            const remain = need - State.player.xpInLevel;
            if (xp < remain) { State.player.xpInLevel += xp; xp = 0; }
            else {
                State.player.xpInLevel += remain; xp -= remain;
                if (State.player.level < 150) { State.player.level += 1; State.player.xpInLevel = 0; levelUp = true; }
                else { State.player.xpInLevel = need; xp = 0; }
            }
        }
        pulseHUD(levelUp); 
        saveState();
        if (State.player.level > oldLevel) setTimeout(() => { showLevelUpScreen(State.player.level); }, 300);
    }

    // --- LÓGICA DE CASTIGO ---
    function checkPenaltyLogic() {
        if (State.penalty.active) return;

        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const k = dateToKey(yesterday);

        if (State.history.days[k]) {
            const yesterdayData = State.history.days[k];
            const earnedXP = yesterdayData.totals.xp;
            
            const caps = capsForLevel(yesterdayData.levelAtDay);
            const maxPossibleXP = caps.physical + caps.knowledge + caps.nutrition + caps.sleep + caps.discipline + caps.customPool;
            
            if (earnedXP < (maxPossibleXP * 0.8)) {
                triggerPenalty("Rendimiento Inferior al 80%");
            }
        }
    }

    function triggerPenalty(reason) {
        const tasks = [
            "50 Flexiones", 
            "Plancha 3 min", 
            "2 Ejercicios Matemáticos",
            "Ayuno de Dopamina 4h", 
            "Leer 50 Páginas", 
            "Sprint 1km"
        ];
        const randomTask = tasks[Math.floor(Math.random() * tasks.length)];
        
        State.penalty = { active: true, task: randomTask, date: todayKey() };
        saveState();
        render(); 
        AudioSys.play('error');
        
        openBriefing({ 
            headline: "ALERTA · SISTEMA", 
            subtitle: "CASTIGO ACTIVADO", 
            htmlBody: `
            <div style="text-align:center; color: var(--danger);">
                <div style="font-size:40px;">☠️</div>
                <div style="font-weight:bold; margin:10px 0;">${reason}</div>
                <div class="card" style="border-color:var(--danger); background:rgba(255,75,107,0.1);">
                    <div class="sub" style="color:var(--danger)">MISIÓN DE PENITENCIA</div>
                    <div class="title" style="font-size:18px;">${randomTask}</div>
                </div>
                <div class="note" style="color:var(--danger); border-color:var(--danger);">XP Bloqueada hasta completar.</div>
            </div>` 
        });
    }

    function resolvePenalty() {
        State.penalty.active = false;
        saveState();
        render();
        AudioSys.play('success'); 
    }

    /* UI HELPERS */
    const rootElement = $("#appRoot");
    function pulseHUD(isLevelUp) {
        const xpbar = $(".xpbar"); if (!xpbar) return;
        xpbar.classList.remove("pulse"); void xpbar.offsetWidth; xpbar.classList.add("pulse");
        if(isLevelUp) { setTimeout(() => AudioSys.play('success'), 100); setTimeout(() => AudioSys.play('success'), 300); }
    }

    function showLevelUpScreen(newLevel) {
        AudioSys.play('levelup');
        const html = `
            <div style="text-align:center; padding: 20px 0;">
                <div style="font-size: 48px; color: var(--accent); margin-bottom: 10px;">▲</div>
                <div style="font-size: 24px; font-weight: bold; color: #fff; margin-bottom: 5px;">LEVEL UP!</div>
                <div style="font-size: 14px; color: var(--muted); margin-bottom: 20px;">CAPACIDAD AUMENTADA</div>
                <div class="card" style="border-color: var(--accent);">
                    <div style="font-size: 12px; color: var(--muted);">NIVEL ACTUAL</div>
                    <div style="font-size: 32px; font-weight: bold; font-family: var(--font-mono); color: var(--accent);">${newLevel}</div>
                </div>
            </div>
        `;
        openBriefing({ headline: "SISTEMA · EVOLUCIÓN", subtitle: "ACTUALIZACIÓN DE ESTADO", htmlBody: html });
    }

    // --- FUNCIÓN ESTADO ---
    function showDailyStatus(forceDate = null) {
        const key = forceDate || currentDateKey(); 
        const day = getDay(key);
        const t = physicalTargetsForLevel(day.levelAtDay); 
        
        const pushStat = day.physEx.push ? `${t.pushups}/${t.pushups}` : `0/${t.pushups}`;
        const absStat  = day.physEx.abs  ? `${t.abs}/${t.abs}`       : `0/${t.abs}`;
        const squatStat= day.physEx.squat? `${t.squats}/${t.squats}` : `0/${t.squats}`;
        const cardioStat=day.physEx.cardio?`${t.cardioMin}/${t.cardioMin}m` : `0/${t.cardioMin}m`;

        const gymStat = day.gymDone ? "COMPLETO" : "PENDIENTE";
        const studyStat = day.studyDone ? "2h/2h" : "0h/2h";
        const readStat = day.readDone ? "30m/30m" : "0m/30m";
        const dietStat = day.nutritionOk ? "LIMPIA" : "PENDIENTE";
        const sleepStat = day.sleepScore ? `${day.sleepScore}%` : "-";

        let customRows = "";
        if (State.habits.custom && State.habits.custom.length > 0) {
            const rows = State.habits.custom.map(h => {
                const isDone = day.custom[h.id]?.done;
                return `<div class="row" style="margin-bottom:4px"><div class="sub">${h.name}</div><div class="badge ${isDone ? 'ok' : 'warn'}">${isDone ? 'HECHO' : 'PENDIENTE'}</div></div>`;
            }).join("");
            customRows = `<div class="card"><div class="title" style="margin-bottom:8px; color:var(--muted)">PERSONAL</div>${rows}</div>`;
        }

        const html = `
            <div style="max-height: 50vh; overflow-y: auto; padding-right: 5px; padding-bottom: 20px;">
                <div class="card">
                    <div class="title" style="margin-bottom:8px; color:var(--muted)">ENTRENAMIENTO</div>
                    <div class="row" style="margin-bottom:4px"><div class="sub">Flexiones</div> <div class="mono" style="color:${day.physEx.push ? 'var(--ok)' : 'var(--text)'}">${pushStat}</div></div>
                    <div class="row" style="margin-bottom:4px"><div class="sub">Abdominales</div> <div class="mono" style="color:${day.physEx.abs ? 'var(--ok)' : 'var(--text)'}">${absStat}</div></div>
                    <div class="row" style="margin-bottom:4px"><div class="sub">Sentadillas</div> <div class="mono" style="color:${day.physEx.squat ? 'var(--ok)' : 'var(--text)'}">${squatStat}</div></div>
                    <div class="row"><div class="sub">Cardio</div> <div class="mono" style="color:${day.physEx.cardio ? 'var(--ok)' : 'var(--text)'}">${cardioStat}</div></div>
                    <div class="sep"></div>
                    <div class="row"><div class="sub">Gimnasio</div> <div class="badge ${day.gymDone ? 'ok' : 'warn'}">${gymStat}</div></div>
                </div>
                ${customRows}
            </div>
        `;
        openBriefing({ headline: `REPORTE · ${niceDate(key)}`, subtitle: "HISTORIAL DE ACTIVIDAD", htmlBody: html });
    }

    /* SYSTEM OVERLAY */
    const overlay = $("#systemOverlay");
    const sysScrim = $(".sysScrim", overlay);
    const okBtn = $("#briefingOkBtn");
    const hEl = $("#briefingHeadline");
    const dEl = $("#briefingDate");
    const bEl = $("#briefingBody");
    let briefingTick = 0;

    function msUntilMidnight() {
        const now = new Date();
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 24, 0, 0, 0);
        return Math.max(0, end - now);
    }
    function formatHHMMSS(ms) {
        const s = Math.floor(ms / 1000);
        const hh = Math.floor(s / 3600);
        const mm = Math.floor((s % 3600) / 60);
        const ss = s % 60;
        return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`;
    }
    
    function openBriefing(data) {
        AudioSys.play('system'); 
        hEl.textContent = data.headline;
        dEl.textContent = data.subtitle;
        bEl.innerHTML = data.htmlBody;
        overlay.setAttribute("aria-hidden", "false");
        document.body.classList.add("lock-scroll");
        overlay.classList.remove("hidden");
        overlay.classList.add("sys-dim");
        setTimeout(() => {
            overlay.classList.add("sys-stage-line");
            setTimeout(() => {
                overlay.classList.add("sys-stage-panel");
                startBriefingTimer();
            }, 100); 
        }, 50); 
    }

    function closeBriefing() {
        AudioSys.play('click');
        clearInterval(briefingTick);
        overlay.classList.remove("sys-stage-panel");
        setTimeout(() => {
            overlay.classList.remove("sys-stage-line");
            setTimeout(() => {
                overlay.classList.remove("sys-dim");
                setTimeout(() => {
                    overlay.setAttribute("aria-hidden", "true");
                    overlay.classList.add("hidden");
                    document.body.classList.remove("lock-scroll");
                }, 200);
            }, 100);
        }, 100);
    }
    function startBriefingTimer() {
        clearInterval(briefingTick);
        const t = $("#briefingTimer");
        if (!t) return;
        const paint = () => (t.textContent = formatHHMMSS(msUntilMidnight()));
        paint();
        briefingTick = setInterval(paint, 1000);
    }
    okBtn.addEventListener("click", closeBriefing);
    sysScrim.addEventListener("click", closeBriefing);

    function maybeShowDailyBriefing() {
        if(State.penalty.active) return; 
        const key = todayKey();
        if (State.briefings.byDate[key]) return;
        State.briefings.byDate[key] = true;
        saveState();
        const day = getDay(key);
        const t = physicalTargetsForLevel(day.levelAtDay);
        const name = USER_NAME;
        const html = `
        <div class="note" style="margin-bottom:12px;">Bienvenido, <b>${escapeHTML(name)}</b>. Protocolos iniciados.</div>
        <div class="briefTimer"><div class="ic">⏱</div><div class="tt mono" id="briefingTimer">00:00:00</div></div>
        <div class="sep"></div>
        <div class="note"><b>Misiones Prioritarias:</b><br>• Entrenamiento Físico<br>• Estudio (2h)<br>• Lectura (30m)<br>• Nutrición Limpia</div>
        <details class="brief-details">
            <summary class="brief-summary">Objetivos Físicos</summary>
            <div class="note" style="margin-top:10px;">• Flexiones: <b>${t.pushups}</b><br>• Abs: <b>${t.abs}</b><br>• Squats: <b>${t.squats}</b><br>• Cardio: <b>${t.cardioMin}</b> min</div>
        </details>`;
        openBriefing({ headline: "SISTEMA · INICIO", subtitle: niceDate(key), htmlBody: html });
    }

    /* SHEET UI */
    const sheet = $("#sheet");
    const sheetScrim = $("#sheetScrim");
    const sheetCloseBtn = $("#sheetCloseBtn");
    const sheetTitle = $("#sheetTitle");
    const sheetContent = $("#sheetContent");
    function openSheet(title, html) {
        AudioSys.play('open');
        sheetTitle.textContent = title; sheetContent.innerHTML = html;
        sheet.classList.add("open"); sheet.setAttribute("aria-hidden", "false");
    }
    function closeSheet() {
        AudioSys.play('click');
        sheet.classList.remove("open"); sheet.setAttribute("aria-hidden", "true");
    }
    sheetScrim.addEventListener("click", closeSheet);
    sheetCloseBtn.addEventListener("click", closeSheet);

    /* RENDER */
    function currentDateKey() { return State.ui.selectedDate || todayKey(); }
    
    function render() {
        const root = rootElement; 
        const oldMain = $("#mainArea", root); 
        let scrollPos = 0; 
        if (oldMain) scrollPos = oldMain.scrollTop;
        
        root.innerHTML = renderLayout(); 
        const mainArea = $("#mainArea", root); 
        const tab = State.ui.activeTab;
        
        if(tab === 'daily') { 
            mainArea.innerHTML = renderDaily(); 
            bindDailyEvents(); 
        }
        else if (tab === 'stats') { 
            mainArea.innerHTML = renderStats(); 
            setTimeout(() => { if(State.ui.activeTab === 'stats') { drawRadarChart(); drawHeatmap(); } }, 10);
        }
        else { 
            mainArea.innerHTML = renderSettings(); 
            bindSettingsEvents(); 
        }
        bindGlobalEvents(); 
        if (mainArea) mainArea.scrollTop = scrollPos;
    }

    function renderLayout() {
        const key = currentDateKey(); 
        const curXP = Math.round(State.player.xpInLevel);
        const maxXP = xpForLevel(State.player.level);
        const pct = Math.round(xpPercent() * 100);
        const rank = getRank(State.player.level);

        return `
        <header class="hud">
            <div class="hud-row">
            <div class="brand"><div class="name">ARC · SYSTEM</div><button class="datebtn" id="hudDateBtn">${niceDate(key)}</button></div>
            <div class="stats">
                <div style="display:flex; gap:6px;">
                    <div class="pill"><span class="label">Rango</span><span class="value" style="color:var(--accent)">${rank}</span></div>
                    <div class="pill"><span class="label">Nivel</span><span class="value">${State.player.level}</span></div>
                </div>
                <div class="pill"><span class="label">XP</span><span class="value">${curXP} / ${maxXP}</span></div>
                <div class="xpbar"><i id="hudBar" style="width:${clamp(pct, 0, 100)}%"></i></div>
            </div>
            </div>
        </header>
        <main class="main main-anim-enter" id="mainArea"></main>
        <footer class="tabs">
            <div class="tabbar" style="grid-template-columns: 1fr 1fr 1fr 1fr;">
                <button class="tab" id="btnShowStatus"><span>⚡</span> Estado</button>
                <button class="tab ${State.ui.activeTab === 'daily' ? 'active' : ''}" data-tab="daily"><span class="${State.ui.activeTab === 'daily' ? 'dot' : ''}"></span>Diario</button>
                <button class="tab ${State.ui.activeTab === 'stats' ? 'active' : ''}" data-tab="stats"><span class="${State.ui.activeTab === 'stats' ? 'dot' : ''}"></span>Stats</button>
                <button class="tab ${State.ui.activeTab === 'settings' ? 'active' : ''}" data-tab="settings"><span class="${State.ui.activeTab === 'settings' ? 'dot' : ''}"></span>Ajustes</button>
            </div>
        </footer>`;
    }

    function renderDaily() {
        // --- 1. PANTALLA DE CASTIGO (Si está activa) ---
        if (State.penalty.active) {
            return `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; text-align:center; padding:20px; border: 2px solid var(--danger); background: rgba(255,75,107,0.05); border-radius:12px;">
                <div style="font-size:60px; margin-bottom:20px;">☠️</div>
                <div style="color:var(--danger); font-weight:bold; font-size:24px; margin-bottom:10px;">PENALIZACIÓN</div>
                <div style="color:var(--text); margin-bottom:20px;">Falla detectada (< 80%).</div>
                
                <div class="card" style="width:100%; border-color:var(--danger); margin-bottom:30px;">
                    <div class="sub" style="color:var(--danger)">MISIÓN</div>
                    <div class="title" style="font-size:20px;">${State.penalty.task}</div>
                </div>
                
                <button class="btn btn-danger" id="btnResolvePenalty" style="width:100%; padding:15px; font-weight:bold;">HE CUMPLIDO</button>
            </div>`;
        }

        const key = currentDateKey(); const day = getDay(key); recomputeDay(day); saveState();
        const t = physicalTargetsForLevel(day.levelAtDay); const caps = capsForLevel(day.levelAtDay); const complete = day.totals.complete; const accOpen = State.ui.accOpen;
        
        return `
        <section class="section">
            <div class="section-title"><span>Estado Diario</span><span class="hint">${complete ? "COMPLETO" : "EN CURSO"}</span></div>
            <div class="card" style="border-left: 2px solid ${complete ? 'var(--ok)' : 'var(--accent)'}">
                <div class="row"><div><div class="title">Resumen</div><div class="sub">XP Obtenida: <span class="mono">${day.totals.xp}</span></div></div><div class="badge ${complete ? "ok" : "warn"}">${complete ? "Sincronizado" : "Pendiente"}</div></div>
            </div>
        </section>

        <section class="section">
            <div class="acc ${accOpen.primary ? 'open' : ''}" data-accid="primary">
                <button class="acc-head" data-action="toggleAcc" data-id="primary"><div class="acc-title">Núcleo</div><div class="acc-arrow">⌄</div></button>
                <div class="acc-body"><div class="acc-inner">
                    ${renderMissionCard(key, day, caps, "gym", "Gimnasio", "Entrenamiento de fuerza", day.gymDone, "Check-in", toggleGym)}
                    ${renderMissionCard(key, day, caps, "knowledge", "Intelecto", "Estudio & Lectura", (day.studyDone && day.readDone), "Detalles", null, true)}
                    ${renderMissionCard(key, day, caps, "nutrition", "Nutrición", "Dieta Limpia (Sin procesados)", day.nutritionOk, "Confirmar", toggleNutrition)}
                    ${renderSleepCard(key, day, caps)}
                </div></div>
            </div>
        </section>
        <section class="section">
            <div class="acc ${accOpen.secondary ? 'open' : ''}" data-accid="secondary">
                <button class="acc-head" data-action="toggleAcc" data-id="secondary"><div class="acc-title">Extra</div><div class="acc-arrow">⌄</div></button>
                <div class="acc-body"><div class="acc-inner">
                    <div class="card" data-card="physical">
                        <div class="row"><div><div class="title" style="color:var(--accent); font-weight:bold;">DESAFÍO DIARIO</div><div class="sub">Objetivos Físicos (Todo o Nada)</div></div><div class="pill"><span class="value mono">${Math.round((day.xp.physical / (caps.physical || 1))*100)}%</span></div></div>
                        <div class="sep"></div>
                        <div class="mission"><div class="mission-name">Flexiones (${t.pushups})</div><button class="icon-btn" id="btn_phys_push"><span class="check ${day.physEx?.push ? "on" : ""}"></span></button></div><div style="height:8px"></div>
                        <div class="mission"><div class="mission-name">Abdominales (${t.abs})</div><button class="icon-btn" id="btn_phys_abs"><span class="check ${day.physEx?.abs ? "on" : ""}"></span></button></div><div style="height:8px"></div>
                        <div class="mission"><div class="mission-name">Sentadillas (${t.squats})</div><button class="icon-btn" id="btn_phys_squat"><span class="check ${day.physEx?.squat ? "on" : ""}"></span></button></div><div style="height:8px"></div>
                        <div class="mission"><div class="mission-name">Cardio (${t.cardioMin} min)</div><button class="icon-btn" id="btn_phys_cardio"><span class="check ${day.physEx?.cardio ? "on" : ""}"></span></button></div>
                    </div>
                    <div class="sep"></div><div class="title" style="margin-bottom:10px">Hábitos Personales</div>
                    ${renderCustomHabits(key, day)}
                    <button class="btn btn-primary mini" id="addHabitBtn" style="margin-top:10px; width:100%">+ Crear Hábito</button>
                </div></div>
            </div>
        </section>`;
    }

    function renderMissionCard(key, day, caps, type, title, sub, isDone, btnText, actionFn, complex = false) {
        if(complex) {
            return `<div class="card" data-card="${type}">
                <div class="row"><div><div class="title">${title}</div><div class="sub">${sub}</div></div>${isDone ? '<div class="state done">✓</div>' : '<div class="state pending">•</div>'}</div>
                <div class="sep"></div>
                <div class="mission"><div class="mission-name">Estudio (2h)</div><button class="icon-btn" id="studyToggle"><span class="check ${day.studyDone ? "on" : ""}"></span></button></div><div style="height:8px"></div>
                <div class="mission"><div class="mission-name">Lectura (30m)</div><button class="icon-btn" id="readToggle"><span class="check ${day.readDone ? "on" : ""}"></span></button></div>
            </div>`;
        }
        return `<div class="card" data-card="${type}">
            <div class="row"><div><div class="title">${title}</div><div class="sub">${sub}</div></div>${isDone ? '<div class="state done">✓</div>' : '<div class="state pending">•</div>'}</div>
            <div class="sep"></div><button class="btn ${isDone ? '' : 'btn-primary'}" id="btn_${type}" style="width:100%">${isDone ? 'Completado' : btnText}</button>
        </div>`;
    }
    function renderSleepCard(key, day, caps) {
        const sleepOk = Number.isFinite(day.sleepScore);
        return `<div class="card" data-card="sleep">
            <div class="row"><div><div class="title">Recuperación</div><div class="sub">Calidad de Sueño (0-100)</div></div>${sleepOk ? `<div class="badge ok">${day.sleepScore}</div>` : '<div class="badge warn">-</div>'}</div>
            <div class="sep"></div><div class="grid2"><input class="input mono" id="sleepInput" type="number" placeholder="%" value="${sleepOk ? day.sleepScore : ''}"><button class="btn btn-primary" id="sleepSaveBtn">Guardar</button></div>
        </div>`;
    }
    
    function renderCustomHabits(key, day) {
        return State.habits.custom.map(h => {
            const done = day.custom[h.id]?.done;
            return `
            <div class="card" data-card="habit-${h.id}">
                <div class="row">
                    <div><div class="title">${h.name}</div><div class="sub">${h.category}</div></div>
                    <button class="icon-btn" data-habit-toggle="${h.id}"><span class="check ${done ? "on" : ""}"></span></button>
                </div>
            </div>`;
        }).join("");
    }

    let radarChartInstance = null;
    function renderStats() {
        return `<section class="section"><div class="section-title"><span>Pentágono de Poder</span></div><div class="card"><div class="chart-wrapper"><canvas id="radarChart"></canvas></div><div class="sep"></div><div class="note" style="text-align:center">Atributos Totales (Acumulados)</div></div></section>
        <section class="section"><div class="section-title"><span>Racha (Heatmap)</span></div><div class="card"><div class="heatmap" id="heatmapContainer"></div></div></section>`;
    }
    function drawRadarChart() {
        const ctx = document.getElementById('radarChart'); 
        if(!ctx) return; 
        
        if(radarChartInstance) {
            try { radarChartInstance.destroy(); } catch(e) {}
            radarChartInstance = null;
        }

        const stats = State.player.stats;
        const data = [stats.physical, stats.knowledge, stats.nutrition, stats.sleep, stats.discipline].map(v => Math.min(100, (v / MAX_STAT_XP) * 100));
        
        try {
            radarChartInstance = new Chart(ctx, { type: 'radar', data: { labels: ['Físico', 'Mente', 'Nutrición', 'Sueño', 'Disciplina'], datasets: [{ label: 'Potencial', data: data, backgroundColor: 'rgba(45, 125, 255, 0.3)', borderColor: '#2d7dff', borderWidth: 2, pointBackgroundColor: '#fff', pointBorderColor: '#2d7dff' }] }, options: { responsive: true, maintainAspectRatio: false, scales: { r: { angleLines: { color: 'rgba(255, 255, 255, 0.08)' }, grid: { color: 'rgba(255, 255, 255, 0.08)' }, pointLabels: { color: '#aab4d6', font: { size: 11 } }, ticks: { display: false, backdropColor: 'transparent' }, suggestedMin: 0, suggestedMax: 100 } }, plugins: { legend: { display: false } } } });
        } catch(e) { console.error("Chart error", e); }
    }
    
    function drawHeatmap() {
        const container = $("#heatmapContainer"); if(!container) return;
        
        let html = ''; let colHtml = ''; let dayCount = 0;
        let curr = new Date(keyToDate(HEAT_START));
        const end = keyToDate(HEAT_END); 
        let safeGuard = 0;

        while(curr <= end && safeGuard < 370) {
            const k = dateToKey(curr); 
            const d = State.history.days[k];
            let intensity = 0; if(d && d.totals.xp > 0) intensity = d.totals.complete ? 5 : (d.totals.xp > 50 ? 3 : 1);
            
            colHtml += `<div class="hm-day ${intensity === 5 ? 'l5' : (intensity >= 3 ? 'l5' : (intensity === 1 ? 'l1' : ''))}" data-date="${k}" title="${k}"></div>`;
            dayCount++; 
            if(dayCount === 7) { 
                html += `<div class="hm-col">${colHtml}</div>`; 
                colHtml = ''; dayCount = 0; 
            }
            curr.setDate(curr.getDate() + 1);
            safeGuard++;
        } 
        if(colHtml) html += `<div class="hm-col">${colHtml}</div>`;
        container.innerHTML = html;
        
        container.onclick = (e) => {
            if(e.target.classList.contains('hm-day')) {
                if(navigator.vibrate) navigator.vibrate(50);
                showDailyStatus(e.target.dataset.date);
            }
        };
    }

    function exportSave() {
        try {
            const data = btoa(JSON.stringify(State));
            openSheet("Copia de Seguridad", `
                <div class="card">
                    <div class="title">Tu Código de Sistema</div>
                    <div class="sub">Copia esto y guárdalo seguro.</div>
                    <div class="sep"></div>
                    <textarea class="input mono" style="height:100px; font-size:10px; word-break:break-all;" readonly>${data}</textarea>
                    <div style="height:10px"></div>
                    <button class="btn btn-primary" style="width:100%" id="btnCopyExport">Copiar al Portapapeles</button>
                </div>
            `);
            $("#btnCopyExport").addEventListener("click", () => {
                navigator.clipboard.writeText(data).then(() => {
                    AudioSys.play('success');
                    $("#btnCopyExport").textContent = "¡Copiado!";
                });
            });
        } catch(e) { alert("Error generando backup"); }
    }

    function importSave() {
        openSheet("Restaurar Sistema", `
            <div class="card">
                <div class="title">Importar Datos</div>
                <div class="sub">Pega aquí tu código de seguridad.</div>
                <div class="sep"></div>
                <textarea class="input mono" id="importInput" style="height:100px; font-size:10px; word-break:break-all;" placeholder="Pegar código aquí..."></textarea>
                <div style="height:10px"></div>
                <button class="btn btn-primary" style="width:100%" id="btnRunImport">Restaurar</button>
            </div>
        `);
        $("#btnRunImport").addEventListener("click", () => {
            try {
                const raw = $("#importInput").value;
                if(!raw) return;
                const parsed = JSON.parse(atob(raw));
                if(parsed && parsed.meta) {
                    if(confirm("⚠ ADVERTENCIA: Esto sobrescribirá tus datos actuales. ¿Continuar?")) {
                        State = migrate(parsed);
                        saveState();
                        location.reload();
                    }
                } else { alert("Código inválido"); }
            } catch(e) { alert("Error: Código corrupto"); }
        });
    }

    function renderSettings() {
        let habitsList = '';
        if (State.habits.custom.length === 0) {
            habitsList = '<div class="sub" style="text-align:center; padding:10px;">No hay hábitos personalizados</div>';
        } else {
            habitsList = State.habits.custom.map(h => `
                <div class="row" style="margin-bottom:8px; padding-bottom:8px; border-bottom:1px solid rgba(255,255,255,0.05);">
                    <div><div class="title" style="font-size:12px;">${h.name}</div><div class="sub" style="font-size:10px;">${h.category}</div></div>
                    <button class="btn btn-danger mini" data-settings-delete="${h.id}" style="padding: 6px 12px; font-size:11px;">Eliminar</button>
                </div>
            `).join("");
        }

        return `
        <section class="section"><div class="section-title">Configuración</div>
        <div class="card">
            <div class="title" style="margin-bottom:10px;">Copia de Seguridad</div>
            <div class="grid2">
                <button class="btn" id="btnExport">Exportar</button>
                <button class="btn" id="btnImport">Importar</button>
            </div>
        </div>

        <div class="card">
            <div class="title" style="margin-bottom:10px;">Gestionar Hábitos</div>
            <div class="sep"></div>
            ${habitsList}
        </div>

        <div class="card"><div class="row"><div class="title">Sonidos SFX</div><button class="icon-btn" id="toggleSound"><span class="check ${CONFIG.soundEnabled ? 'on' : ''}"></span></button></div></div>
        <div class="card"><div class="row"><div class="title">Zona de Peligro</div><button class="btn btn-danger" id="resetAll">REINICIAR TODO</button></div></div>
        </section>`;
    }
    
    function bindGlobalEvents() {
        $$(".tab").forEach(b => {
            if(b.id === 'btnShowStatus') return;
            b.addEventListener("click", () => { AudioSys.play('click'); State.ui.activeTab = b.dataset.tab; saveState(); render(); });
        });
        const btnStatus = document.getElementById("btnShowStatus");
        if(btnStatus) { btnStatus.addEventListener("click", () => { if(navigator.vibrate) navigator.vibrate(50); showDailyStatus(); }); }
        
        $("#hudDateBtn").addEventListener("click", () => {
            openSheet("Viaje en el Tiempo", `<div class="card"><div class="title">Seleccionar Fecha</div><div class="sep"></div><div class="grid2"><input class="input" type="date" id="datePickerVal"><button class="btn btn-primary" id="dateApply">Ir</button></div><div class="sep"></div><button class="btn" style="width:100%" id="dateToday">Volver a Hoy</button></div>`);
            $("#dateApply").addEventListener("click", () => { const v = $("#datePickerVal").value; if(v) { State.ui.selectedDate = v; saveState(); render(); closeSheet(); } });
            $("#dateToday").addEventListener("click", () => { State.ui.selectedDate = null; saveState(); render(); closeSheet(); });
        });
    }

    function bindDailyEvents() {
        // --- 1. LÓGICA DE CASTIGO (Desbloqueo Directo) ---
        if(State.penalty.active) {
            $("#btnResolvePenalty")?.addEventListener("click", resolvePenalty);
            return; 
        }

        const key = currentDateKey();
        $$("[data-action='toggleAcc']").forEach(b => { b.addEventListener("click", () => { AudioSys.play('click'); const id = b.dataset.id; State.ui.accOpen[id] = !State.ui.accOpen[id]; saveState(); render(); }); });
        
        const wrapToggle = (fn, el) => { if(!el) return; el.addEventListener("click", () => { AudioSys.play('click'); fn(); }); };
        wrapToggle(() => togglePhysEx(key, 'push'), $("#btn_phys_push"));
        wrapToggle(() => togglePhysEx(key, 'abs'), $("#btn_phys_abs"));
        wrapToggle(() => togglePhysEx(key, 'squat'), $("#btn_phys_squat"));
        wrapToggle(() => togglePhysEx(key, 'cardio'), $("#btn_phys_cardio"));
        wrapToggle(() => toggleGym(key), $("#btn_gym")); 
        wrapToggle(() => toggleNutrition(key), $("#btn_nutrition"));
        wrapToggle(() => toggleKnowledge(key, 'study'), $("#studyToggle"));
        wrapToggle(() => toggleKnowledge(key, 'read'), $("#readToggle"));
        $$("[data-habit-toggle]").forEach(b => { wrapToggle(() => toggleCustomHabit(key, b.dataset.habitToggle), b); });
        
        $("#sleepSaveBtn")?.addEventListener("click", () => { AudioSys.play('success'); const v = parseInt($("#sleepInput").value); if(!isNaN(v)) applySleep(key, v); });
        $("#addHabitBtn")?.addEventListener("click", () => {
            openSheet("Nuevo Hábito", `<div class="card"><input class="input" id="newHabitName" placeholder="Nombre (ej. Meditación)"><div style="height:10px"></div><button class="btn btn-primary" style="width:100%" id="saveNewHabit">Crear</button></div>`);
            $("#saveNewHabit").addEventListener("click", () => { const name = $("#newHabitName").value; if(name) { State.habits.custom.push({ id: uid(), name: name, category: "Personal", xpPct: 0.01, enabled: true }); saveState(); render(); closeSheet(); } });
        });
    }

    function bindSettingsEvents() {
        $("#toggleSound")?.addEventListener("click", () => { State.settings.sound = !State.settings.sound; CONFIG.soundEnabled = State.settings.sound; saveState(); render(); });
        $("#resetAll")?.addEventListener("click", () => { if(confirm("⚠ PRECAUCIÓN: Esto borrará todo el progreso permanentemente.")) { localStorage.removeItem(LS_KEY); location.reload(); } });
        
        $$("[data-settings-delete]").forEach(b => {
            b.addEventListener("click", () => {
                if(confirm("¿Eliminar este hábito permanentemente?")) {
                    deleteCustomHabit(b.dataset.settingsDelete);
                }
            });
        });

        $("#btnExport")?.addEventListener("click", exportSave);
        $("#btnImport")?.addEventListener("click", importSave);
    }

    function togglePhysEx(k, type) {
        const d = getDay(k); if(!d.physEx) d.physEx = { push: false, abs: false, squat: false, cardio: false };
        if(d.physEx[type]) return; d.physEx[type] = true;
        addXP(capsForLevel(d.levelAtDay).physical / 4, 'physical_split'); 
        if(d.physEx.push && d.physEx.abs && d.physEx.squat && d.physEx.cardio) AudioSys.play('success');
        recomputeDay(d); saveState(); render();
    }
    function toggleGym(k) { const d = getDay(k); if(d.gymDone) return; d.gymDone = true; addXP(capsForLevel(d.levelAtDay).gym, 'physical'); recomputeDay(d); saveState(); render(); }
    function toggleNutrition(k) { const d = getDay(k); if(d.nutritionOk) return; d.nutritionOk = true; addXP(capsForLevel(d.levelAtDay).nutrition, 'nutrition'); recomputeDay(d); saveState(); render(); }
    function toggleKnowledge(k, type) { const d = getDay(k); if(type === 'study' && !d.studyDone) { d.studyDone = true; addXP(capsForLevel(d.levelAtDay).knowledge / 2, 'knowledge'); } if(type === 'read' && !d.readDone) { d.readDone = true; addXP(capsForLevel(d.levelAtDay).knowledge / 2, 'knowledge'); } recomputeDay(d); saveState(); render(); }
    function applySleep(k, val) { const d = getDay(k); d.sleepScore = val; d.xp.sleep = (val/100) * capsForLevel(d.levelAtDay).sleep; addXP(10, 'sleep'); recomputeDay(d); saveState(); render(); }
    function toggleCustomHabit(k, id) { const d = getDay(k); if(!d.custom[id]) d.custom[id] = { done: false, xp: 0 }; if(d.custom[id].done) return; d.custom[id].done = true; d.custom[id].xp = 50; addXP(50, 'discipline'); recomputeDay(d); saveState(); render(); }
    
    function deleteCustomHabit(id) {
        State.habits.custom = State.habits.custom.filter(h => h.id !== id);
        saveState();
        render();
    }

    AudioSys.init(); render(); checkPenaltyLogic(); setTimeout(maybeShowDailyBriefing, 600);
  });
})();// ==========================================
// 1. SISTEMA DE PIN (GLOBAL)
// ==========================================
var PIN_SECRETO = "1700";
var pinActual = "";

if (localStorage.getItem('app_unlocked') === 'true') {
    var estilo = document.createElement('style');
    estilo.innerHTML = '#lockScreen { display: none !important; }';
    document.head.appendChild(estilo);
}

function pressPin(num) {
    if (localStorage.getItem('app_unlocked') === 'true') return;
    pinActual += num.toString();
    actualizarPuntos();
    if (pinActual.length === 4) setTimeout(verificarPin, 100);
}

function clearPin() {
    pinActual = "";
    actualizarPuntos();
}

function actualizarPuntos() {
    var dots = document.querySelectorAll('.pin-dot');
    for (var i = 0; i < dots.length; i++) {
        if (i < pinActual.length) dots[i].classList.add('filled');
        else dots[i].classList.remove('filled');
        dots[i].classList.remove('error');
    }
}

function verificarPin() {
    var pantalla = document.getElementById('lockScreen');
    var dots = document.querySelectorAll('.pin-dot');
    if (pinActual === PIN_SECRETO) {
        localStorage.setItem('app_unlocked', 'true');
        if (pantalla) {
            pantalla.classList.add('unlocking');
            setTimeout(function() { pantalla.style.display = 'none'; }, 500);
        }
    } else {
        for (var i = 0; i < dots.length; i++) dots[i].classList.add('error');
        if (navigator.vibrate) navigator.vibrate(200);
        setTimeout(function() { pinActual = ""; actualizarPuntos(); }, 400);
    }
}

// ==========================================
// 2. LÓGICA PRINCIPAL (V45 HUD FIX)
// ==========================================
(() => {
  "use strict";

  document.addEventListener('DOMContentLoaded', function() {
    
    /* CONFIGURATION */
    const CONFIG = { ver: "arc_v45_design", soundEnabled: true, haptics: true };
    const MAX_STAT_XP = 10000; 
    const USER_NAME = "Iván"; 

    /* AUDIO ENGINE */
    const AudioSys = {
        ctx: null,
        systemSound: null,
        init: () => {
            if (!CONFIG.soundEnabled) return;
            try {
                AudioSys.systemSound = new Audio('system.mp3');
                AudioSys.systemSound.volume = 0.6;
                AudioSys.systemSound.onerror = () => {}; 
            } catch (e) {}
            try {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                if (AudioContext) AudioSys.ctx = new AudioContext();
            } catch (e) {}
        },
        play: (type) => {
            if (!CONFIG.soundEnabled) return;
            if (AudioSys.ctx && AudioSys.ctx.state === 'suspended') AudioSys.ctx.resume();
            const now = AudioSys.ctx ? AudioSys.ctx.currentTime : 0;

            if (type === 'system' || type === 'open' || type === 'error') {
                if (AudioSys.systemSound && AudioSys.systemSound.readyState >= 2) {
                    AudioSys.systemSound.currentTime = 0;
                    AudioSys.systemSound.play().catch(e => {});
                } else if (AudioSys.ctx) {
                    playTone(1200, 'sine', now, 0.5, 0.1);
                }
            }
            else if (type === 'click') {
                if(AudioSys.ctx) playTone(1200, 'sine', now, 0.05, 0.02);
            } 
            else if (type === 'success') {
                if(AudioSys.ctx) {
                    playTone(880, 'sine', now, 0.1, 0.1);
                    setTimeout(() => playTone(1760, 'sine', now + 0.1, 0.2, 0.1), 100);
                }
            } 
            else if (type === 'levelup') {
                if(AudioSys.ctx) {
                    const osc = (f, t) => playTone(f, 'triangle', now + t, 1.5, 0.1);
                    osc(261.63, 0); osc(329.63, 0.1); osc(392.00, 0.2); osc(523.25, 0.3);
                }
            } 
        }
    };

    const playTone = (freq, type, startTime, dur, vol) => {
        const osc = AudioSys.ctx.createOscillator();
        const gain = AudioSys.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(vol, startTime + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
        osc.connect(gain);
        gain.connect(AudioSys.ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + dur + 0.1);
    };

    /* HELPERS */
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
    const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
    const pad2 = (n) => String(n).padStart(2, "0");
    function dateToKey(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
    function keyToDate(k) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); }
    function todayKey() { return dateToKey(new Date()); }
    
    // Mejor formato de fecha (Ej: "Jueves, 18 Dic")
    function niceDate(key) {
        const dt = keyToDate(key);
        const wd = dt.toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "");
        const mo = dt.toLocaleDateString("es-ES", { month: "short" }).replace(".", "");
        const day = dt.getDate();
        // Capitalizar primera letra
        const wdCap = wd.charAt(0).toUpperCase() + wd.slice(1);
        const moCap = mo.charAt(0).toUpperCase() + mo.slice(1);
        return `${wdCap} ${day} ${moCap}`;
    }
    
    function safeParse(text) { try { return { ok: true, v: JSON.parse(text) }; } catch { return { ok: false, v: null }; } }
    function uid() { return Math.random().toString(36).substr(2, 9); }
    function escapeHTML(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c])); }

    /* STORAGE & CONFIG */
    const LS_KEY = "arc_system_v10_data"; 
    const HEAT_START = "2025-01-01";
    const HEAT_END   = "2025-12-31";

    function xpForLevel(level) {
        const L = Math.max(1, level);
        return Math.round(2000 + (Math.pow(L, 1.2) * 100));
    }
    
    function getRank(level) {
        if (level >= 100) return "S";
        if (level >= 80) return "A";
        if (level >= 60) return "B";
        if (level >= 40) return "C";
        if (level >= 20) return "D";
        return "E";
    }

    function capsForLevel(levelAtDay) {
        const lvlXP = xpForLevel(levelAtDay); 
        let speedFactor = 0.65 - ((levelAtDay / 150) * 0.35);
        speedFactor = Math.max(0.30, speedFactor); 
        const dailyPotential = lvlXP * speedFactor;
        return {
            levelXP: lvlXP,
            physical: Math.round(dailyPotential * PARTS.physical),
            knowledge: Math.round(dailyPotential * PARTS.knowledge),
            nutrition: Math.round(dailyPotential * PARTS.nutrition),
            sleep: Math.round(dailyPotential * PARTS.sleep),
            discipline: Math.round(dailyPotential * PARTS.discipline),
            customPool: Math.round(dailyPotential * CUSTOM_POOL),
            gym: Math.max(50, Math.round(dailyPotential * 0.08))
        };
    }
    function physicalTargetsForLevel(level) {
        const L = Math.max(1, level);
        const squats = clamp(Math.round(20 + (L * 1.2)), 20, 200);
        const abs    = clamp(Math.round(20 + (L * 1.0)), 20, 150);
        const push   = clamp(Math.round(10 + (L * 0.6)), 10, 100);
        const cardio = clamp(Math.round(10 + (L * 0.34)), 10, 60);
        return { squats, abs, pushups: push, cardioMin: cardio };
    }
    const PARTS = { physical: 0.30, knowledge: 0.25, nutrition: 0.15, sleep: 0.10, discipline: 0.10 };
    const CUSTOM_POOL = 1.0 - (PARTS.physical + PARTS.knowledge + PARTS.nutrition + PARTS.sleep + PARTS.discipline);

    /* STATE MANAGEMENT */
    const DEFAULT_STATE = {
        meta: { schema: 12, createdAt: Date.now(), lastWeeklyCheck: null },
        player: { level: 1, xpInLevel: 0, stats: { physical: 0, knowledge: 0, nutrition: 0, sleep: 0, discipline: 0 } },
        settings: { playerName: "Usuario", haptics: true, sound: true },
        ui: { activeTab: "daily", selectedDate: null, accOpen: { primary: true, secondary: true } },
        briefings: { byDate: {} },
        habits: { custom: [{ id: uid(), name: "Hidratación", category: "Salud", enabled: true }, { id: uid(), name: "Finanzas", category: "Gestión", enabled: true }] },
        history: { days: {} },
        penalty: { active: false, task: "", date: null }
    };

    function migrate(s) {
        if (!s || typeof s !== "object") return structuredClone(DEFAULT_STATE);
        if (!s.player) s.player = structuredClone(DEFAULT_STATE.player);
        if (!s.player.stats) s.player.stats = { physical: 0, knowledge: 0, nutrition: 0, sleep: 0, discipline: 0 };
        if (!s.habits) s.habits = structuredClone(DEFAULT_STATE.habits);
        if (!s.history) s.history = { days: {} };
        if (!s.settings) s.settings = structuredClone(DEFAULT_STATE.settings);
        if (!s.penalty) s.penalty = { active: false, task: "", date: null };
        return s;
    }
    
    function loadState() {
        const raw = localStorage.getItem(LS_KEY);
        if (!raw) return structuredClone(DEFAULT_STATE);
        const p = safeParse(raw);
        return p.ok ? migrate(p.v) : structuredClone(DEFAULT_STATE);
    }
    let State = loadState();
    const saveState = () => localStorage.setItem(LS_KEY, JSON.stringify(State));
    CONFIG.soundEnabled = State.settings.sound !== false;

    /* LOGIC CORE */
    function blankDay(key, levelAtDay) {
        return {
            v: 9, date: key, levelAtDay,
            physDone: false, gymDone: false, studyDone: false, readDone: false, nutritionOk: false, sleepScore: null,
            physEx: { push: false, abs: false, squat: false, cardio: false },
            custom: {},
            xp: { physical: 0, gym: 0, knowledge: 0, nutrition: 0, sleep: 0, custom: 0, discipline: 0 },
            totals: { xp: 0, complete: false }, updatedAt: Date.now()
        };
    }
    function getDay(key) {
        if (!State.history.days[key]) { State.history.days[key] = blankDay(key, State.player.level); saveState(); }
        if (!State.history.days[key].physEx) State.history.days[key].physEx = { push: false, abs: false, squat: false, cardio: false };
        return State.history.days[key];
    }
    function sumCustomXP(map) { let t = 0; if (!map) return 0; for (const id of Object.keys(map)) t += Number(map[id]?.xp || 0); return t; }
    
    function recomputeDay(day) {
        const caps = capsForLevel(day.levelAtDay);
        day.xp.gym = clamp(day.xp.gym || 0, 0, caps.gym);
        day.xp.knowledge = clamp(day.xp.knowledge || 0, 0, caps.knowledge);
        day.xp.nutrition = clamp(day.xp.nutrition || 0, 0, caps.nutrition);
        day.xp.sleep = clamp(day.xp.sleep || 0, 0, caps.sleep);
        day.xp.custom = clamp(sumCustomXP(day.custom), 0, caps.customPool);
        day.xp.discipline = clamp(day.xp.discipline || 0, 0, caps.discipline);
        let pCount = 0;
        if(day.physEx.push) pCount++; if(day.physEx.abs) pCount++; if(day.physEx.squat) pCount++; if(day.physEx.cardio) pCount++;
        day.xp.physical = Math.round(pCount * (caps.physical / 4));
        day.physDone = (pCount === 4);
        const eligible = day.physDone && (day.studyDone && day.readDone) && day.nutritionOk && (Number.isFinite(day.sleepScore));
        day.xp.discipline = eligible ? caps.discipline : 0;
        day.totals.complete = eligible;
        day.totals.xp = day.xp.physical + day.xp.gym + day.xp.knowledge + day.xp.nutrition + day.xp.sleep + day.xp.custom + day.xp.discipline;
        day.updatedAt = Date.now();
    }
    function currentLevelXP() { return xpForLevel(State.player.level); }
    function xpPercent() { return clamp(State.player.xpInLevel / Math.max(1, currentLevelXP()), 0, 1); }
    
    function addXP(amount, statCategory = null) {
        if(State.penalty.active) return; 

        if (!Number.isFinite(amount) || amount <= 0) return;
        let xp = Math.round(amount);
        const oldLevel = State.player.level;

        if(statCategory && State.player.stats[statCategory] !== undefined) State.player.stats[statCategory] += xp;
        else if (statCategory === 'physical_split') State.player.stats.physical += xp;
        
        let levelUp = false;
        while (xp > 0) {
            const need = currentLevelXP();
            const remain = need - State.player.xpInLevel;
            if (xp < remain) { State.player.xpInLevel += xp; xp = 0; }
            else {
                State.player.xpInLevel += remain; xp -= remain;
                if (State.player.level < 150) { State.player.level += 1; State.player.xpInLevel = 0; levelUp = true; }
                else { State.player.xpInLevel = need; xp = 0; }
            }
        }
        pulseHUD(levelUp); 
        saveState();
        if (State.player.level > oldLevel) setTimeout(() => { showLevelUpScreen(State.player.level); }, 300);
    }

    // --- LÓGICA DE CASTIGO ---
    function checkPenaltyLogic() {
        if (State.penalty.active) return;

        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const k = dateToKey(yesterday);

        if (State.history.days[k]) {
            const yesterdayData = State.history.days[k];
            const earnedXP = yesterdayData.totals.xp;
            
            const caps = capsForLevel(yesterdayData.levelAtDay);
            const maxPossibleXP = caps.physical + caps.knowledge + caps.nutrition + caps.sleep + caps.discipline + caps.customPool;
            
            if (earnedXP < (maxPossibleXP * 0.8)) {
                triggerPenalty("Rendimiento Inferior al 80%");
            }
        }
    }

    function triggerPenalty(reason) {
        const tasks = [
            "50 Flexiones", 
            "Plancha 3 min", 
            "2 Ejercicios Matemáticos",
            "Ayuno de Dopamina 4h", 
            "Leer 50 Páginas", 
            "Sprint 1km"
        ];
        const randomTask = tasks[Math.floor(Math.random() * tasks.length)];
        
        State.penalty = { active: true, task: randomTask, date: todayKey() };
        saveState();
        render(); 
        AudioSys.play('error');
        
        openBriefing({ 
            headline: "ALERTA · SISTEMA", 
            subtitle: "CASTIGO ACTIVADO", 
            htmlBody: `
            <div style="text-align:center; color: var(--danger);">
                <div style="font-size:40px;">☠️</div>
                <div style="font-weight:bold; margin:10px 0;">${reason}</div>
                <div class="card" style="border-color:var(--danger); background:rgba(255,75,107,0.1);">
                    <div class="sub" style="color:var(--danger)">MISIÓN DE PENITENCIA</div>
                    <div class="title" style="font-size:18px;">${randomTask}</div>
                </div>
                <div class="note" style="color:var(--danger); border-color:var(--danger);">XP Bloqueada hasta completar.</div>
            </div>` 
        });
    }

    function resolvePenalty() {
        State.penalty.active = false;
        saveState();
        render();
        AudioSys.play('success'); 
    }

    /* UI HELPERS */
    const rootElement = $("#appRoot");
    function pulseHUD(isLevelUp) {
        // En el nuevo diseño, "pulse" podría afectar a la barra inferior o al texto
        const fill = $(".hud-progress-fill"); if (fill) {
            fill.style.boxShadow = "0 0 20px #fff";
            setTimeout(() => { fill.style.boxShadow = ""; }, 500);
        }
        if(isLevelUp) { setTimeout(() => AudioSys.play('success'), 100); setTimeout(() => AudioSys.play('success'), 300); }
    }

    function showLevelUpScreen(newLevel) {
        AudioSys.play('levelup');
        const html = `
            <div style="text-align:center; padding: 20px 0;">
                <div style="font-size: 48px; color: var(--accent); margin-bottom: 10px;">▲</div>
                <div style="font-size: 24px; font-weight: bold; color: #fff; margin-bottom: 5px;">LEVEL UP!</div>
                <div style="font-size: 14px; color: var(--muted); margin-bottom: 20px;">CAPACIDAD AUMENTADA</div>
                <div class="card" style="border-color: var(--accent);">
                    <div style="font-size: 12px; color: var(--muted);">NIVEL ACTUAL</div>
                    <div style="font-size: 32px; font-weight: bold; font-family: var(--font-mono); color: var(--accent);">${newLevel}</div>
                </div>
            </div>
        `;
        openBriefing({ headline: "SISTEMA · EVOLUCIÓN", subtitle: "ACTUALIZACIÓN DE ESTADO", htmlBody: html });
    }

    // --- FUNCIÓN ESTADO ---
    function showDailyStatus(forceDate = null) {
        const key = forceDate || currentDateKey(); 
        const day = getDay(key);
        const t = physicalTargetsForLevel(day.levelAtDay); 
        
        const pushStat = day.physEx.push ? `${t.pushups}/${t.pushups}` : `0/${t.pushups}`;
        const absStat  = day.physEx.abs  ? `${t.abs}/${t.abs}`       : `0/${t.abs}`;
        const squatStat= day.physEx.squat? `${t.squats}/${t.squats}` : `0/${t.squats}`;
        const cardioStat=day.physEx.cardio?`${t.cardioMin}/${t.cardioMin}m` : `0/${t.cardioMin}m`;

        const gymStat = day.gymDone ? "COMPLETO" : "PENDIENTE";
        const studyStat = day.studyDone ? "2h/2h" : "0h/2h";
        const readStat = day.readDone ? "30m/30m" : "0m/30m";
        const dietStat = day.nutritionOk ? "LIMPIA" : "PENDIENTE";
        const sleepStat = day.sleepScore ? `${day.sleepScore}%` : "-";

        let customRows = "";
        if (State.habits.custom && State.habits.custom.length > 0) {
            const rows = State.habits.custom.map(h => {
                const isDone = day.custom[h.id]?.done;
                return `<div class="row" style="margin-bottom:4px"><div class="sub">${h.name}</div><div class="badge ${isDone ? 'ok' : 'warn'}">${isDone ? 'HECHO' : 'PENDIENTE'}</div></div>`;
            }).join("");
            customRows = `<div class="card"><div class="title" style="margin-bottom:8px; color:var(--muted)">PERSONAL</div>${rows}</div>`;
        }

        const html = `
            <div style="max-height: 50vh; overflow-y: auto; padding-right: 5px; padding-bottom: 20px;">
                <div class="card">
                    <div class="title" style="margin-bottom:8px; color:var(--muted)">ENTRENAMIENTO</div>
                    <div class="row" style="margin-bottom:4px"><div class="sub">Flexiones</div> <div class="mono" style="color:${day.physEx.push ? 'var(--ok)' : 'var(--text)'}">${pushStat}</div></div>
                    <div class="row" style="margin-bottom:4px"><div class="sub">Abdominales</div> <div class="mono" style="color:${day.physEx.abs ? 'var(--ok)' : 'var(--text)'}">${absStat}</div></div>
                    <div class="row" style="margin-bottom:4px"><div class="sub">Sentadillas</div> <div class="mono" style="color:${day.physEx.squat ? 'var(--ok)' : 'var(--text)'}">${squatStat}</div></div>
                    <div class="row"><div class="sub">Cardio</div> <div class="mono" style="color:${day.physEx.cardio ? 'var(--ok)' : 'var(--text)'}">${cardioStat}</div></div>
                    <div class="sep"></div>
                    <div class="row"><div class="sub">Gimnasio</div> <div class="badge ${day.gymDone ? 'ok' : 'warn'}">${gymStat}</div></div>
                </div>
                ${customRows}
            </div>
        `;
        openBriefing({ headline: `REPORTE · ${niceDate(key)}`, subtitle: "HISTORIAL DE ACTIVIDAD", htmlBody: html });
    }

    /* SYSTEM OVERLAY */
    const overlay = $("#systemOverlay");
    const sysScrim = $(".sysScrim", overlay);
    const okBtn = $("#briefingOkBtn");
    const hEl = $("#briefingHeadline");
    const dEl = $("#briefingDate");
    const bEl = $("#briefingBody");
    let briefingTick = 0;

    function msUntilMidnight() {
        const now = new Date();
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 24, 0, 0, 0);
        return Math.max(0, end - now);
    }
    function formatHHMMSS(ms) {
        const s = Math.floor(ms / 1000);
        const hh = Math.floor(s / 3600);
        const mm = Math.floor((s % 3600) / 60);
        const ss = s % 60;
        return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`;
    }
    
    function openBriefing(data) {
        AudioSys.play('system'); 
        hEl.textContent = data.headline;
        dEl.textContent = data.subtitle;
        bEl.innerHTML = data.htmlBody;
        overlay.setAttribute("aria-hidden", "false");
        document.body.classList.add("lock-scroll");
        overlay.classList.remove("hidden");
        overlay.classList.add("sys-dim");
        setTimeout(() => {
            overlay.classList.add("sys-stage-line");
            setTimeout(() => {
                overlay.classList.add("sys-stage-panel");
                startBriefingTimer();
            }, 100); 
        }, 50); 
    }

    function closeBriefing() {
        AudioSys.play('click');
        clearInterval(briefingTick);
        overlay.classList.remove("sys-stage-panel");
        setTimeout(() => {
            overlay.classList.remove("sys-stage-line");
            setTimeout(() => {
                overlay.classList.remove("sys-dim");
                setTimeout(() => {
                    overlay.setAttribute("aria-hidden", "true");
                    overlay.classList.add("hidden");
                    document.body.classList.remove("lock-scroll");
                }, 200);
            }, 100);
        }, 100);
    }
    function startBriefingTimer() {
        clearInterval(briefingTick);
        const t = $("#briefingTimer");
        if (!t) return;
        const paint = () => (t.textContent = formatHHMMSS(msUntilMidnight()));
        paint();
        briefingTick = setInterval(paint, 1000);
    }
    okBtn.addEventListener("click", closeBriefing);
    sysScrim.addEventListener("click", closeBriefing);

    function maybeShowDailyBriefing() {
        if(State.penalty.active) return; 
        const key = todayKey();
        if (State.briefings.byDate[key]) return;
        State.briefings.byDate[key] = true;
        saveState();
        const day = getDay(key);
        const t = physicalTargetsForLevel(day.levelAtDay);
        const name = USER_NAME;
        const html = `
        <div class="note" style="margin-bottom:12px;">Bienvenido, <b>${escapeHTML(name)}</b>. Protocolos iniciados.</div>
        <div class="briefTimer"><div class="ic">⏱</div><div class="tt mono" id="briefingTimer">00:00:00</div></div>
        <div class="sep"></div>
        <div class="note"><b>Misiones Prioritarias:</b><br>• Entrenamiento Físico<br>• Estudio (2h)<br>• Lectura (30m)<br>• Nutrición Limpia</div>
        <details class="brief-details">
            <summary class="brief-summary">Objetivos Físicos</summary>
            <div class="note" style="margin-top:10px;">• Flexiones: <b>${t.pushups}</b><br>• Abs: <b>${t.abs}</b><br>• Squats: <b>${t.squats}</b><br>• Cardio: <b>${t.cardioMin}</b> min</div>
        </details>`;
        openBriefing({ headline: "SISTEMA · INICIO", subtitle: niceDate(key), htmlBody: html });
    }

    /* SHEET UI */
    const sheet = $("#sheet");
    const sheetScrim = $("#sheetScrim");
    const sheetCloseBtn = $("#sheetCloseBtn");
    const sheetTitle = $("#sheetTitle");
    const sheetContent = $("#sheetContent");
    function openSheet(title, html) {
        AudioSys.play('open');
        sheetTitle.textContent = title; sheetContent.innerHTML = html;
        sheet.classList.add("open"); sheet.setAttribute("aria-hidden", "false");
    }
    function closeSheet() {
        AudioSys.play('click');
        sheet.classList.remove("open"); sheet.setAttribute("aria-hidden", "true");
    }
    sheetScrim.addEventListener("click", closeSheet);
    sheetCloseBtn.addEventListener("click", closeSheet);

    /* RENDER */
    function currentDateKey() { return State.ui.selectedDate || todayKey(); }
    
    function render() {
        const root = rootElement; 
        const oldMain = $("#mainArea", root); 
        let scrollPos = 0; 
        if (oldMain) scrollPos = oldMain.scrollTop;
        
        root.innerHTML = renderLayout(); 
        const mainArea = $("#mainArea", root); 
        const tab = State.ui.activeTab;
        
        if(tab === 'daily') { 
            mainArea.innerHTML = renderDaily(); 
            bindDailyEvents(); 
        }
        else if (tab === 'stats') { 
            mainArea.innerHTML = renderStats(); 
            // Esperamos a que el DOM esté listo para pintar las gráficas
            setTimeout(() => { 
                if(State.ui.activeTab === 'stats') { 
                    try {
                        drawRadarChart(); 
                        drawHeatmap(); 
                    } catch(e) { console.error(e); }
                } 
            }, 300);
        }
        else { 
            mainArea.innerHTML = renderSettings(); 
            bindSettingsEvents(); 
        }
        bindGlobalEvents(); 
        if (mainArea) mainArea.scrollTop = scrollPos;
    }

    // ==========================================
    // NUEVA FUNCIÓN RENDER LAYOUT (FIX DISEÑO)
    // ==========================================
    function renderLayout() {
        const key = currentDateKey(); 
        const curXP = Math.round(State.player.xpInLevel);
        const maxXP = xpForLevel(State.player.level);
        const pct = clamp((curXP / Math.max(1, maxXP)) * 100, 0, 100);
        const rank = getRank(State.player.level);

        // Nuevo diseño HUD minimalista con barra inferior
        return `
        <header class="hud">
            <div class="hud-content">
                <div class="brand-group">
                    <div class="brand-name">ARC SYSTEM</div>
                    <button class="datebtn brand-date" id="hudDateBtn">${niceDate(key)}</button>
                </div>
                <div class="level-group">
                    <div class="rank-display">
                        <span>RANGO</span>${rank} <span style="font-size:16px; margin-left:2px; font-weight:700;">LVL.${State.player.level}</span>
                    </div>
                    <div class="xp-text-mini">${curXP} / ${maxXP} XP</div>
                </div>
            </div>
            
            <div class="hud-progress-container">
                <div class="hud-progress-fill" style="width: ${pct}%"></div>
            </div>
        </header>

        <main class="main main-anim-enter" id="mainArea"></main>
        
        <footer class="tabs">
            <div class="tabbar" style="grid-template-columns: 1fr 1fr 1fr 1fr;">
                <button class="tab" id="btnShowStatus"><span>⚡</span> Estado</button>
                <button class="tab ${State.ui.activeTab === 'daily' ? 'active' : ''}" data-tab="daily"><span class="${State.ui.activeTab === 'daily' ? 'dot' : ''}"></span>Diario</button>
                <button class="tab ${State.ui.activeTab === 'stats' ? 'active' : ''}" data-tab="stats"><span class="${State.ui.activeTab === 'stats' ? 'dot' : ''}"></span>Stats</button>
                <button class="tab ${State.ui.activeTab === 'settings' ? 'active' : ''}" data-tab="settings"><span class="${State.ui.activeTab === 'settings' ? 'dot' : ''}"></span>Ajustes</button>
            </div>
        </footer>`;
    }

    function renderDaily() {
        // --- 1. PANTALLA DE CASTIGO (Si está activa) ---
        if (State.penalty.active) {
            return `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; text-align:center; padding:20px; border: 2px solid var(--danger); background: rgba(255,75,107,0.05); border-radius:12px;">
                <div style="font-size:60px; margin-bottom:20px;">☠️</div>
                <div style="color:var(--danger); font-weight:bold; font-size:24px; margin-bottom:10px;">PENALIZACIÓN</div>
                <div style="color:var(--text); margin-bottom:20px;">Falla detectada (< 80%).</div>
                
                <div class="card" style="width:100%; border-color:var(--danger); margin-bottom:30px;">
                    <div class="sub" style="color:var(--danger)">MISIÓN</div>
                    <div class="title" style="font-size:20px;">${State.penalty.task}</div>
                </div>
                
                <button class="btn btn-danger" id="btnResolvePenalty" style="width:100%; padding:15px; font-weight:bold;">HE CUMPLIDO</button>
            </div>`;
        }

        const key = currentDateKey(); const day = getDay(key); recomputeDay(day); saveState();
        const t = physicalTargetsForLevel(day.levelAtDay); const caps = capsForLevel(day.levelAtDay); const complete = day.totals.complete; const accOpen = State.ui.accOpen;
        
        return `
        <section class="section">
            <div class="section-title"><span>Estado Diario</span><span class="hint">${complete ? "COMPLETO" : "EN CURSO"}</span></div>
            <div class="card" style="border-left: 2px solid ${complete ? 'var(--ok)' : 'var(--accent)'}">
                <div class="row"><div><div class="title">Resumen</div><div class="sub">XP Obtenida: <span class="mono">${day.totals.xp}</span></div></div><div class="badge ${complete ? "ok" : "warn"}">${complete ? "Sincronizado" : "Pendiente"}</div></div>
            </div>
        </section>

        <section class="section">
            <div class="acc ${accOpen.primary ? 'open' : ''}" data-accid="primary">
                <button class="acc-head" data-action="toggleAcc" data-id="primary"><div class="acc-title">Núcleo</div><div class="acc-arrow">⌄</div></button>
                <div class="acc-body"><div class="acc-inner">
                    ${renderMissionCard(key, day, caps, "gym", "Gimnasio", "Entrenamiento de fuerza", day.gymDone, "Check-in", toggleGym)}
                    ${renderMissionCard(key, day, caps, "knowledge", "Intelecto", "Estudio & Lectura", (day.studyDone && day.readDone), "Detalles", null, true)}
                    ${renderMissionCard(key, day, caps, "nutrition", "Nutrición", "Dieta Limpia (Sin procesados)", day.nutritionOk, "Confirmar", toggleNutrition)}
                    ${renderSleepCard(key, day, caps)}
                </div></div>
            </div>
        </section>
        <section class="section">
            <div class="acc ${accOpen.secondary ? 'open' : ''}" data-accid="secondary">
                <button class="acc-head" data-action="toggleAcc" data-id="secondary"><div class="acc-title">Extra</div><div class="acc-arrow">⌄</div></button>
                <div class="acc-body"><div class="acc-inner">
                    <div class="card" data-card="physical">
                        <div class="row"><div><div class="title" style="color:var(--accent); font-weight:bold;">DESAFÍO DIARIO</div><div class="sub">Objetivos Físicos (Todo o Nada)</div></div><div class="pill"><span class="value mono">${Math.round((day.xp.physical / (caps.physical || 1))*100)}%</span></div></div>
                        <div class="sep"></div>
                        <div class="mission"><div class="mission-name">Flexiones (${t.pushups})</div><button class="icon-btn" id="btn_phys_push"><span class="check ${day.physEx?.push ? "on" : ""}"></span></button></div><div style="height:8px"></div>
                        <div class="mission"><div class="mission-name">Abdominales (${t.abs})</div><button class="icon-btn" id="btn_phys_abs"><span class="check ${day.physEx?.abs ? "on" : ""}"></span></button></div><div style="height:8px"></div>
                        <div class="mission"><div class="mission-name">Sentadillas (${t.squats})</div><button class="icon-btn" id="btn_phys_squat"><span class="check ${day.physEx?.squat ? "on" : ""}"></span></button></div><div style="height:8px"></div>
                        <div class="mission"><div class="mission-name">Cardio (${t.cardioMin} min)</div><button class="icon-btn" id="btn_phys_cardio"><span class="check ${day.physEx?.cardio ? "on" : ""}"></span></button></div>
                    </div>
                    <div class="sep"></div><div class="title" style="margin-bottom:10px">Hábitos Personales</div>
                    ${renderCustomHabits(key, day)}
                    <button class="btn btn-primary mini" id="addHabitBtn" style="margin-top:10px; width:100%">+ Crear Hábito</button>
                </div></div>
            </div>
        </section>`;
    }

    function renderMissionCard(key, day, caps, type, title, sub, isDone, btnText, actionFn, complex = false) {
        if(complex) {
            return `<div class="card" data-card="${type}">
                <div class="row"><div><div class="title">${title}</div><div class="sub">${sub}</div></div>${isDone ? '<div class="state done">✓</div>' : '<div class="state pending">•</div>'}</div>
                <div class="sep"></div>
                <div class="mission"><div class="mission-name">Estudio (2h)</div><button class="icon-btn" id="studyToggle"><span class="check ${day.studyDone ? "on" : ""}"></span></button></div><div style="height:8px"></div>
                <div class="mission"><div class="mission-name">Lectura (30m)</div><button class="icon-btn" id="readToggle"><span class="check ${day.readDone ? "on" : ""}"></span></button></div>
            </div>`;
        }
        return `<div class="card" data-card="${type}">
            <div class="row"><div><div class="title">${title}</div><div class="sub">${sub}</div></div>${isDone ? '<div class="state done">✓</div>' : '<div class="state pending">•</div>'}</div>
            <div class="sep"></div><button class="btn ${isDone ? '' : 'btn-primary'}" id="btn_${type}" style="width:100%">${isDone ? 'Completado' : btnText}</button>
        </div>`;
    }
    function renderSleepCard(key, day, caps) {
        const sleepOk = Number.isFinite(day.sleepScore);
        return `<div class="card" data-card="sleep">
            <div class="row"><div><div class="title">Recuperación</div><div class="sub">Calidad de Sueño (0-100)</div></div>${sleepOk ? `<div class="badge ok">${day.sleepScore}</div>` : '<div class="badge warn">-</div>'}</div>
            <div class="sep"></div><div class="grid2"><input class="input mono" id="sleepInput" type="number" placeholder="%" value="${sleepOk ? day.sleepScore : ''}"><button class="btn btn-primary" id="sleepSaveBtn">Guardar</button></div>
        </div>`;
    }
    
    function renderCustomHabits(key, day) {
        return State.habits.custom.map(h => {
            const done = day.custom[h.id]?.done;
            return `
            <div class="card" data-card="habit-${h.id}">
                <div class="row">
                    <div><div class="title">${h.name}</div><div class="sub">${h.category}</div></div>
                    <button class="icon-btn" data-habit-toggle="${h.id}"><span class="check ${done ? "on" : ""}"></span></button>
                </div>
            </div>`;
        }).join("");
    }

    let radarChartInstance = null;
    function renderStats() {
        return `<section class="section"><div class="section-title"><span>Pentágono de Poder</span></div><div class="card"><div class="chart-wrapper"><canvas id="radarChart"></canvas></div><div class="sep"></div><div class="note" style="text-align:center">Atributos Totales (Acumulados)</div></div></section>
        <section class="section"><div class="section-title"><span>Racha (Heatmap)</span></div><div class="card"><div class="heatmap" id="heatmapContainer"></div></div></section>`;
    }
    function drawRadarChart() {
        const ctx = document.getElementById('radarChart'); 
        if(!ctx) return; 
        
        if(radarChartInstance) {
            try { radarChartInstance.destroy(); } catch(e) {}
            radarChartInstance = null;
        }

        const stats = State.player.stats;
        const data = [stats.physical, stats.knowledge, stats.nutrition, stats.sleep, stats.discipline].map(v => Math.min(100, (v / MAX_STAT_XP) * 100));
        
        try {
            radarChartInstance = new Chart(ctx, { type: 'radar', data: { labels: ['Físico', 'Mente', 'Nutrición', 'Sueño', 'Disciplina'], datasets: [{ label: 'Potencial', data: data, backgroundColor: 'rgba(45, 125, 255, 0.3)', borderColor: '#2d7dff', borderWidth: 2, pointBackgroundColor: '#fff', pointBorderColor: '#2d7dff' }] }, options: { responsive: true, maintainAspectRatio: false, scales: { r: { angleLines: { color: 'rgba(255, 255, 255, 0.08)' }, grid: { color: 'rgba(255, 255, 255, 0.08)' }, pointLabels: { color: '#aab4d6', font: { size: 11 } }, ticks: { display: false, backdropColor: 'transparent' }, suggestedMin: 0, suggestedMax: 100 } }, plugins: { legend: { display: false } } } });
        } catch(e) { console.error("Chart error", e); }
    }
    
    function drawHeatmap() {
        const container = $("#heatmapContainer"); if(!container) return;
        
        let html = ''; let colHtml = ''; let dayCount = 0;
        let curr = new Date(keyToDate(HEAT_START));
        const end = keyToDate(HEAT_END); 
        let safeGuard = 0;

        while(curr <= end && safeGuard < 370) {
            const k = dateToKey(curr); 
            const d = State.history.days[k];
            let intensity = 0; if(d && d.totals.xp > 0) intensity = d.totals.complete ? 5 : (d.totals.xp > 50 ? 3 : 1);
            
            colHtml += `<div class="hm-day ${intensity === 5 ? 'l5' : (intensity >= 3 ? 'l3' : (intensity === 1 ? 'l1' : ''))}" data-date="${k}" title="${k}"></div>`;
            dayCount++; 
            if(dayCount === 7) { 
                html += `<div class="hm-col">${colHtml}</div>`; 
                colHtml = ''; dayCount = 0; 
            }
            curr.setDate(curr.getDate() + 1);
            safeGuard++;
        } 
        if(colHtml) html += `<div class="hm-col">${colHtml}</div>`;
        container.innerHTML = html;
        
        container.onclick = (e) => {
            if(e.target.classList.contains('hm-day')) {
                if(navigator.vibrate) navigator.vibrate(50);
                showDailyStatus(e.target.dataset.date);
            }
        };
    }

    function exportSave() {
        try {
            const data = btoa(JSON.stringify(State));
            openSheet("Copia de Seguridad", `
                <div class="card">
                    <div class="title">Tu Código de Sistema</div>
                    <div class="sub">Copia esto y guárdalo seguro.</div>
                    <div class="sep"></div>
                    <textarea class="input mono" style="height:100px; font-size:10px; word-break:break-all;" readonly>${data}</textarea>
                    <div style="height:10px"></div>
                    <button class="btn btn-primary" style="width:100%" id="btnCopyExport">Copiar al Portapapeles</button>
                </div>
            `);
            $("#btnCopyExport").addEventListener("click", () => {
                navigator.clipboard.writeText(data).then(() => {
                    AudioSys.play('success');
                    $("#btnCopyExport").textContent = "¡Copiado!";
                });
            });
        } catch(e) { alert("Error generando backup"); }
    }

    function importSave() {
        openSheet("Restaurar Sistema", `
            <div class="card">
                <div class="title">Importar Datos</div>
                <div class="sub">Pega aquí tu código de seguridad.</div>
                <div class="sep"></div>
                <textarea class="input mono" id="importInput" style="height:100px; font-size:10px; word-break:break-all;" placeholder="Pegar código aquí..."></textarea>
                <div style="height:10px"></div>
                <button class="btn btn-primary" style="width:100%" id="btnRunImport">Restaurar</button>
            </div>
        `);
        $("#btnRunImport").addEventListener("click", () => {
            try {
                const raw = $("#importInput").value;
                if(!raw) return;
                const parsed = JSON.parse(atob(raw));
                if(parsed && parsed.meta) {
                    if(confirm("⚠ ADVERTENCIA: Esto sobrescribirá tus datos actuales. ¿Continuar?")) {
                        State = migrate(parsed);
                        saveState();
                        location.reload();
                    }
                } else { alert("Código inválido"); }
            } catch(e) { alert("Error: Código corrupto"); }
        });
    }

    function renderSettings() {
        let habitsList = '';
        if (State.habits.custom.length === 0) {
            habitsList = '<div class="sub" style="text-align:center; padding:10px;">No hay hábitos personalizados</div>';
        } else {
            habitsList = State.habits.custom.map(h => `
                <div class="row" style="margin-bottom:8px; padding-bottom:8px; border-bottom:1px solid rgba(255,255,255,0.05);">
                    <div><div class="title" style="font-size:12px;">${h.name}</div><div class="sub" style="font-size:10px;">${h.category}</div></div>
                    <button class="btn btn-danger mini" data-settings-delete="${h.id}" style="padding: 6px 12px; font-size:11px;">Eliminar</button>
                </div>
            `).join("");
        }

        return `
        <section class="section"><div class="section-title">Configuración</div>
        <div class="card">
            <div class="title" style="margin-bottom:10px;">Copia de Seguridad</div>
            <div class="grid2">
                <button class="btn" id="btnExport">Exportar</button>
                <button class="btn" id="btnImport">Importar</button>
            </div>
        </div>

        <div class="card">
            <div class="title" style="margin-bottom:10px;">Gestionar Hábitos</div>
            <div class="sep"></div>
            ${habitsList}
        </div>

        <div class="card"><div class="row"><div class="title">Sonidos SFX</div><button class="icon-btn" id="toggleSound"><span class="check ${CONFIG.soundEnabled ? 'on' : ''}"></span></button></div></div>
        <div class="card"><div class="row"><div class="title">Zona de Peligro</div><button class="btn btn-danger" id="resetAll">REINICIAR TODO</button></div></div>
        </section>`;
    }
    
    function bindGlobalEvents() {
        $$(".tab").forEach(b => {
            if(b.id === 'btnShowStatus') return;
            b.addEventListener("click", () => { AudioSys.play('click'); State.ui.activeTab = b.dataset.tab; saveState(); render(); });
        });
        const btnStatus = document.getElementById("btnShowStatus");
        if(btnStatus) { btnStatus.addEventListener("click", () => { if(navigator.vibrate) navigator.vibrate(50); showDailyStatus(); }); }
        
        $("#hudDateBtn").addEventListener("click", () => {
            openSheet("Viaje en el Tiempo", `<div class="card"><div class="title">Seleccionar Fecha</div><div class="sep"></div><div class="grid2"><input class="input" type="date" id="datePickerVal"><button class="btn btn-primary" id="dateApply">Ir</button></div><div class="sep"></div><button class="btn" style="width:100%" id="dateToday">Volver a Hoy</button></div>`);
            $("#dateApply").addEventListener("click", () => { const v = $("#datePickerVal").value; if(v) { State.ui.selectedDate = v; saveState(); render(); closeSheet(); } });
            $("#dateToday").addEventListener("click", () => { State.ui.selectedDate = null; saveState(); render(); closeSheet(); });
        });
    }

    function bindDailyEvents() {
        // --- 1. LÓGICA DE CASTIGO (Desbloqueo Directo) ---
        if(State.penalty.active) {
            $("#btnResolvePenalty")?.addEventListener("click", resolvePenalty);
            return; 
        }

        const key = currentDateKey();
        $$("[data-action='toggleAcc']").forEach(b => { b.addEventListener("click", () => { AudioSys.play('click'); const id = b.dataset.id; State.ui.accOpen[id] = !State.ui.accOpen[id]; saveState(); render(); }); });
        
        const wrapToggle = (fn, el) => { if(!el) return; el.addEventListener("click", () => { AudioSys.play('click'); fn(); }); };
        wrapToggle(() => togglePhysEx(key, 'push'), $("#btn_phys_push"));
        wrapToggle(() => togglePhysEx(key, 'abs'), $("#btn_phys_abs"));
        wrapToggle(() => togglePhysEx(key, 'squat'), $("#btn_phys_squat"));
        wrapToggle(() => togglePhysEx(key, 'cardio'), $("#btn_phys_cardio"));
        wrapToggle(() => toggleGym(key), $("#btn_gym")); 
        wrapToggle(() => toggleNutrition(key), $("#btn_nutrition"));
        wrapToggle(() => toggleKnowledge(key, 'study'), $("#studyToggle"));
        wrapToggle(() => toggleKnowledge(key, 'read'), $("#readToggle"));
        $$("[data-habit-toggle]").forEach(b => { wrapToggle(() => toggleCustomHabit(key, b.dataset.habitToggle), b); });
        
        $("#sleepSaveBtn")?.addEventListener("click", () => { AudioSys.play('success'); const v = parseInt($("#sleepInput").value); if(!isNaN(v)) applySleep(key, v); });
        $("#addHabitBtn")?.addEventListener("click", () => {
            openSheet("Nuevo Hábito", `<div class="card"><input class="input" id="newHabitName" placeholder="Nombre (ej. Meditación)"><div style="height:10px"></div><button class="btn btn-primary" style="width:100%" id="saveNewHabit">Crear</button></div>`);
            $("#saveNewHabit").addEventListener("click", () => { const name = $("#newHabitName").value; if(name) { State.habits.custom.push({ id: uid(), name: name, category: "Personal", xpPct: 0.01, enabled: true }); saveState(); render(); closeSheet(); } });
        });
    }

    function bindSettingsEvents() {
        $("#toggleSound")?.addEventListener("click", () => { State.settings.sound = !State.settings.sound; CONFIG.soundEnabled = State.settings.sound; saveState(); render(); });
        $("#resetAll")?.addEventListener("click", () => { if(confirm("⚠ PRECAUCIÓN: Esto borrará todo el progreso permanentemente.")) { localStorage.removeItem(LS_KEY); location.reload(); } });
        
        $$("[data-settings-delete]").forEach(b => {
            b.addEventListener("click", () => {
                if(confirm("¿Eliminar este hábito permanentemente?")) {
                    deleteCustomHabit(b.dataset.settingsDelete);
                }
            });
        });

        $("#btnExport")?.addEventListener("click", exportSave);
        $("#btnImport")?.addEventListener("click", importSave);
    }

    function togglePhysEx(k, type) {
        const d = getDay(k); if(!d.physEx) d.physEx = { push: false, abs: false, squat: false, cardio: false };
        if(d.physEx[type]) return; d.physEx[type] = true;
        addXP(capsForLevel(d.levelAtDay).physical / 4, 'physical_split'); 
        if(d.physEx.push && d.physEx.abs && d.physEx.squat && d.physEx.cardio) AudioSys.play('success');
        recomputeDay(d); saveState(); render();
    }
    function toggleGym(k) { const d = getDay(k); if(d.gymDone) return; d.gymDone = true; addXP(capsForLevel(d.levelAtDay).gym, 'physical'); recomputeDay(d); saveState(); render(); }
    function toggleNutrition(k) { const d = getDay(k); if(d.nutritionOk) return; d.nutritionOk = true; addXP(capsForLevel(d.levelAtDay).nutrition, 'nutrition'); recomputeDay(d); saveState(); render(); }
    function toggleKnowledge(k, type) { const d = getDay(k); if(type === 'study' && !d.studyDone) { d.studyDone = true; addXP(capsForLevel(d.levelAtDay).knowledge / 2, 'knowledge'); } if(type === 'read' && !d.readDone) { d.readDone = true; addXP(capsForLevel(d.levelAtDay).knowledge / 2, 'knowledge'); } recomputeDay(d); saveState(); render(); }
    function applySleep(k, val) { const d = getDay(k); d.sleepScore = val; d.xp.sleep = (val/100) * capsForLevel(d.levelAtDay).sleep; addXP(10, 'sleep'); recomputeDay(d); saveState(); render(); }
    function toggleCustomHabit(k, id) { const d = getDay(k); if(!d.custom[id]) d.custom[id] = { done: false, xp: 0 }; if(d.custom[id].done) return; d.custom[id].done = true; d.custom[id].xp = 50; addXP(50, 'discipline'); recomputeDay(d); saveState(); render(); }
    
    function deleteCustomHabit(id) {
        State.habits.custom = State.habits.custom.filter(h => h.id !== id);
        saveState();
        render();
    }
    
    // --- FUNCIÓN EXTRA: PERMITIR ARRASTRAR CON EL MOUSE (SOLO PC) ---
    function enableDragScroll() {
        const slider = document.querySelector('.heatmap');
        if(!slider) return;
        
        let isDown = false;
        let startX;
        let scrollLeft;

        slider.addEventListener('mousedown', (e) => {
            isDown = true;
            slider.style.cursor = 'grabbing';
            startX = e.pageX - slider.offsetLeft;
            scrollLeft = slider.scrollLeft;
        });
        
        slider.addEventListener('mouseleave', () => {
            isDown = false;
            slider.style.cursor = 'grab';
        });
        
        slider.addEventListener('mouseup', () => {
            isDown = false;
            slider.style.cursor = 'grab';
        });
        
        slider.addEventListener('mousemove', (e) => {
            if(!isDown) return;
            e.preventDefault();
            const x = e.pageX - slider.offsetLeft;
            const walk = (x - startX) * 2; // Velocidad del scroll
            slider.scrollLeft = scrollLeft - walk;
        });
        
        slider.style.cursor = 'grab';
    }
    setTimeout(enableDragScroll, 1000);

    AudioSys.init(); render(); checkPenaltyLogic(); setTimeout(maybeShowDailyBriefing, 600);
  });
})();