
"use strict";

const $ = id => document.getElementById(id);

const STORAGE_KEY = "fitstreak_activities_v1";
const GOAL_KEY = "fitstreak_weekly_goal_v1";

let activities = [];
let weeklyGoal = 300;
let editingId = null;
let chart = null;

const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};

const dateObj = value => {
    const [y,m,d] = value.split("-").map(Number);
    return new Date(y,m-1,d);
};

const daysBetween = (a,b) =>
    Math.round((dateObj(b)-dateObj(a))/86400000);

const formatDate = value =>
    dateObj(value).toLocaleDateString("en-IN", {
        day:"2-digit",month:"short",year:"numeric"
    });

function loadData() {
    try {
        activities = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        if (!Array.isArray(activities)) activities = [];
        activities = activities.filter(a =>
            a && typeof a.id === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(a.date) &&
            typeof a.activity === "string" &&
            Number.isInteger(a.minutes) && a.minutes > 0 &&
            Number.isInteger(a.energy) && a.energy >= 1 && a.energy <= 5
        );
        weeklyGoal = Number(localStorage.getItem(GOAL_KEY)) || 300;
        if (weeklyGoal < 1 || weeklyGoal > 10000) weeklyGoal = 300;
    } catch (e) {
        activities = [];
        weeklyGoal = 300;
    }
}

function saveActivities() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(activities));
        return true;
    } catch (e) {
        showMessage("Unable to save data. Check browser storage.", "error");
        return false;
    }
}

function showMessage(message, type="success") {
    $("formMessage").textContent = message;
    $("formMessage").style.color =
        type === "error" ? "#dc3545" : "#19a879";
}

function getWeeklyActivities() {
    const start = new Date();
    start.setHours(0,0,0,0);
    start.setDate(start.getDate()-6);
    const startDate = todayFromDate(start);
    return activities.filter(a => a.date >= startDate && a.date <= today());
}

function todayFromDate(d) {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function calculateStreak() {
    const dates = new Set(activities.map(a => a.date));
    const d = dateObj(today());
    if (!dates.has(today())) d.setDate(d.getDate()-1);
    let streak = 0;
    while (dates.has(todayFromDate(d))) {
        streak++;
        d.setDate(d.getDate()-1);
    }
    return streak;
}

function updateDashboard() {
    const weekly = getWeeklyActivities();
    const minutes = weekly.reduce((s,a)=>s+a.minutes,0);
    const days = new Set(weekly.map(a=>a.date)).size;
    const percent = Math.min(100, minutes/weeklyGoal*100);

    $("totalMinutes").textContent = minutes;
    $("activeDays").textContent = days;
    $("currentStreak").textContent = calculateStreak();
    $("weeklyGoalDisplay").textContent = weeklyGoal;
    $("goalInput").value = weeklyGoal;
    $("goalProgressText").textContent = Math.round(percent)+"%";
    $("goalProgressBar").style.width = percent+"%";
    $("goalCompleted").textContent = minutes+" min completed";
    $("goalTarget").textContent = weeklyGoal+" min goal";

    updateChart();
    updateAlerts();
    updateFitnessCoach();
    renderMilestones();
}

function updateChart() {
    if (typeof Chart === "undefined") return;
    const types = ["Walking","Running","Cycling","Sports","Yoga","Swimming","Other"];
    const totals = types.map(type =>
        getWeeklyActivities()
            .filter(a=>a.activity===type)
            .reduce((s,a)=>s+a.minutes,0)
    );

    const canvas = $("activityChart");
    if (!canvas) return;

    if (chart) chart.destroy();

    chart = new Chart(canvas, {
        type:"doughnut",
        data:{
            labels:types,
            datasets:[{
                data:totals,
                backgroundColor:[
                    "#7057e8","#19b989","#f5a623",
                    "#3b82f6","#ec4899","#14b8a6","#8991a5"
                ],
                borderWidth:2
            }]
        },
        options:{
            responsive:true,
            maintainAspectRatio:false,
            plugins:{legend:{position:"bottom"}}
        }
    });
}

function updateAlerts() {
    const box = $("smartAlerts");
    const weekly = getWeeklyActivities();
    const minutes = weekly.reduce((s,a)=>s+a.minutes,0);
    const remaining = Math.max(0,weeklyGoal-minutes);
    let message = "";

    if (!activities.length) {
        message = "💡 Start by adding your first activity today!";
    } else if (remaining === 0) {
        message = "🏆 Great job! You have completed your weekly goal.";
    } else if (calculateStreak() >= 3) {
        message = "🔥 Amazing consistency! Keep your activity streak going.";
    } else {
        message = `🎯 You need ${remaining} more minutes to reach your weekly goal.`;
    }

    box.innerHTML = "";
    const item = document.createElement("div");
    item.className = "alert-item";
    const p = document.createElement("p");
    p.textContent = message;
    item.appendChild(p);
    box.appendChild(item);
}

function resetForm() {
    $("activityForm").reset();
    $("activityDate").value = today();
    $("activityDate").max = today();
    editingId = null;
    $("submitActivityBtn").textContent = "+ Save Activity";
    $("cancelEditBtn").hidden = true;
}

$("activityForm").addEventListener("submit", function(e) {
    e.preventDefault();

    const date = $("activityDate").value;
    const activity = $("activityType").value;
    const minutes = Number($("activityMinutes").value);
    const energy = Number($("energyLevel").value);

    if (!date || date > today() || !activity ||
        !Number.isInteger(minutes) || minutes < 1 || minutes > 1440 ||
        !Number.isInteger(energy) || energy < 1 || energy > 5) {
        showMessage("Please enter valid activity details.", "error");
        return;
    }

    if (editingId) {
        const old = activities.find(a=>a.id===editingId);
        if (old) Object.assign(old,{date,activity,minutes,energy});
    } else {
        activities.push({
            id: typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : Date.now().toString(),
            date,activity,minutes,energy
        });
    }

    if (!saveActivities()) return;

    resetForm();
    renderHistory();
    updateDashboard();
    showMessage("Activity saved successfully!");
});

function renderHistory() {
    const body = $("activityHistory");
    const search = $("searchActivity").value.toLowerCase();
    const category = $("filterCategory").value;
    const from = $("filterStartDate").value;
    const to = $("filterEndDate").value;

    const filtered = activities.filter(a =>
        a.activity.toLowerCase().includes(search) &&
        (category==="all" || a.activity===category) &&
        (!from || a.date>=from) &&
        (!to || a.date<=to)
    ).sort((a,b)=>b.date.localeCompare(a.date));

    body.innerHTML = "";

    if (!filtered.length) {
        body.innerHTML = '<tr><td colspan="5">No activities found.</td></tr>';
    }

    filtered.forEach(a=>{
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${formatDate(a.date)}</td>
            <td>${escapeHTML(a.activity)}</td>
            <td>${a.minutes} min</td>
            <td>${a.energy}/5</td>
            <td>
                <button class="edit-btn" data-action="edit" data-id="${a.id}">Edit</button>
                <button class="delete-btn" data-action="delete" data-id="${a.id}">Delete</button>
            </td>`;
        body.appendChild(tr);
    });

    $("historyCount").textContent =
        `${filtered.length} activities found`;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&":"&amp;","<":"&lt;",">":"&gt;",
        '"':"&quot;","'":"&#39;"
    })[char]);
}

$("activityHistory").addEventListener("click",function(e) {
    const button = e.target.closest("button[data-action]");
    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;

    if (action==="edit") {
        const a = activities.find(x=>x.id===id);
        if (!a) return;
        $("activityDate").value = a.date;
        $("activityType").value = a.activity;
        $("activityMinutes").value = a.minutes;
        $("energyLevel").value = a.energy;
        editingId = id;
        $("submitActivityBtn").textContent = "Update Activity";
        $("cancelEditBtn").hidden = false;
        $("add-activity").scrollIntoView({behavior:"smooth"});
    }

    if (action==="delete") {
        if (!confirm("Delete this activity?")) return;
        const previous = activities;
        activities = activities.filter(a=>a.id!==id);
        if (!saveActivities()) {
            activities = previous;
            return;
        }
        renderHistory();
        updateDashboard();
    }
});

$("cancelEditBtn").addEventListener("click",()=>{
    resetForm();
    showMessage("Edit cancelled.");
});

["searchActivity","filterCategory","filterStartDate","filterEndDate"]
.forEach(id=>$(id).addEventListener("input",renderHistory));

$("clearFiltersBtn").addEventListener("click",()=>{
    $("searchActivity").value="";
    $("filterCategory").value="all";
    $("filterStartDate").value="";
    $("filterEndDate").value="";
    renderHistory();
});

$("saveGoalBtn").addEventListener("click",()=>{
    const value = Number($("goalInput").value);
    if (!Number.isInteger(value) || value<1 || value>10000) {
        alert("Enter a goal between 1 and 10000 minutes.");
        return;
    }
    weeklyGoal = value;
    localStorage.setItem(GOAL_KEY,String(weeklyGoal));
    updateDashboard();
    showMessage("Weekly goal saved!");
});

// FITNESS COACH
function updateFitnessCoach() {
    const box = $("coachAdvice");
    if (!box) return;

    const recent = [...activities].sort((a,b)=>b.date.localeCompare(a.date));
    const weeklyMinutes = getWeeklyActivities().reduce((s,a)=>s+a.minutes,0);
    const remaining = Math.max(0,weeklyGoal-weeklyMinutes);
    let advice = [];

    if (!recent.length) {
        advice.push("Welcome! Start with a comfortable 10–15 minute walk.");
    } else {
        const gap = daysBetween(recent[0].date,today());
        if (gap>=3) advice.push("You have taken a break. Try a gentle 10-minute walk today.");
        else advice.push("Great consistency! Keep choosing activities you enjoy.");

        if (remaining>0) advice.push(`You are ${remaining} minutes away from your weekly goal.`);
        else advice.push("Weekly goal achieved! Remember to balance activity with recovery.");

        const avg = recent.slice(0,5).reduce((s,a)=>s+a.energy,0) /
            Math.min(recent.length,5);
        if (avg<2.5) advice.push("Your energy ratings are low. Consider rest, hydration and sleep.");
        else if (avg>=4) advice.push("Your energy ratings are high. Keep a balanced routine.");
    }

    box.replaceChildren();
    const ul = document.createElement("ul");
    advice.forEach(text=>{
        const li = document.createElement("li");
        li.textContent = text;
        ul.appendChild(li);
    });
    box.appendChild(ul);
}

$("refreshCoachBtn").addEventListener("click",updateFitnessCoach);

// WORKOUT TIMER
let elapsed = 0;
let startedAt = null;
let timerInterval = null;
let running = false;

function timerSeconds() {
    return elapsed + (running ? Math.floor((Date.now()-startedAt)/1000) : 0);
}

function timerFormat(seconds) {
    const h = Math.floor(seconds/3600);
    const m = Math.floor((seconds%3600)/60);
    const s = seconds%60;
    return [h,m,s].map(n=>String(n).padStart(2,"0")).join(":");
}

function updateTimer() {
    const seconds = timerSeconds();
    $("timerDisplay").textContent = timerFormat(seconds);
    $("timerPauseBtn").textContent = running ? "Pause" : "Resume";
    $("timerStartBtn").disabled = running || seconds>0;
    $("timerPauseBtn").disabled = seconds===0;
    $("timerSaveBtn").disabled = seconds<60;
}

function startTimer() {
    if (running) return;
    startedAt = Date.now();
    running = true;
    timerInterval = setInterval(updateTimer,250);
    $("timerMessage").textContent = "Workout in progress!";
    updateTimer();
}

function pauseTimer() {
    if (running) {
        elapsed = timerSeconds();
        running = false;
        startedAt = null;
        clearInterval(timerInterval);
        timerInterval = null;
        $("timerMessage").textContent = "Timer paused.";
    } else if (elapsed>0) {
        startTimer();
    }
    updateTimer();
}

function resetTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
    elapsed = 0;
    startedAt = null;
    running = false;
    $("timerMessage").textContent = "Timer reset.";
    updateTimer();
}

// UPDATED SAVE WORKOUT FUNCTION
function saveTimerSession() {

    // Timer ko pehle pause karo
    if (running) {
        elapsed = timerSeconds();
        running = false;
        startedAt = null;
        clearInterval(timerInterval);
        timerInterval = null;
    }

    updateTimer();

    // Total minutes calculate karo
    const minutes = Math.floor(elapsed / 60);

    if (minutes < 1) {
        $("timerMessage").textContent =
            "Please complete at least 1 minute before saving.";
        return;
    }

    // Energy rating pucho
    const rating = prompt(
        "Rate your energy from 1 to 5:",
        "3"
    );

    // Cancel button dabane par
    if (rating === null) {
        $("timerMessage").textContent =
            "Save cancelled. Your timer is paused.";
        return;
    }

    const energy = Number(rating);

    if (!Number.isInteger(energy) || energy < 1 || energy > 5) {
        alert("Please enter an energy rating between 1 and 5.");
        $("timerMessage").textContent =
            "Invalid rating. Your workout is paused.";
        return;
    }

    // Activity object banao
    const newActivity = {
        id: typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : Date.now().toString(),

        date: today(),

        activity: $("timerActivityType").value,

        minutes: Math.min(minutes, 1440),

        energy: energy
    };

    // Activity add karo
    activities.push(newActivity);

    // LocalStorage mein save karo
    if (!saveActivities()) {
        activities.pop();
        $("timerMessage").textContent =
            "Workout save failed. Please try again.";
        return;
    }

    // History aur dashboard refresh karo
    renderHistory();
    updateDashboard();

    // Timer reset karo
    resetTimer();

    $("timerMessage").textContent =
        "Workout saved successfully to Activity History!";

    showMessage("Workout saved successfully!");
}

$("timerStartBtn").addEventListener("click",startTimer);
$("timerPauseBtn").addEventListener("click",pauseTimer);
$("timerResetBtn").addEventListener("click",resetTimer);
$("timerSaveBtn").addEventListener("click",saveTimerSession);

// MILESTONE BADGES
const badges = [
    {icon:"🌱",title:"First Step",detail:"Log your first activity",check:()=>activities.length>=1},
    {icon:"🥉",title:"Getting Started",detail:"Reach 60 total minutes",check:()=>totalActivityMinutes()>=60},
    {icon:"🥈",title:"On the Move",detail:"Reach 150 total minutes",check:()=>totalActivityMinutes()>=150},
    {icon:"🥇",title:"Fit Champion",detail:"Reach 300 total minutes",check:()=>totalActivityMinutes()>=300},
    {icon:"🔥",title:"Consistency",detail:"Reach a 3-day streak",check:()=>calculateStreak()>=3},
    {icon:"⭐",title:"Super Consistent",detail:"Reach a 5-day streak",check:()=>calculateStreak()>=5}
];

function totalActivityMinutes() {
    return activities.reduce((s,a)=>s+a.minutes,0);
}

function renderMilestones() {
    const grid = $("badgeGrid");
    if (!grid) return;
    grid.innerHTML = "";

    badges.forEach(b=>{
        const unlocked = b.check();
        const card = document.createElement("div");
        card.className = "milestone-badge"+(unlocked?" unlocked":"");
        const icon = document.createElement("span");
        icon.className = "badge-icon";
        icon.textContent = b.icon;
        const title = document.createElement("strong");
        title.textContent = b.title;
        const detail = document.createElement("small");
        detail.textContent = unlocked ? "Unlocked!" : b.detail;
        card.append(icon,title,detail);
        grid.appendChild(card);
    });
}

// INITIALIZE
function initializeApp() {
    loadData();
    $("todayDate").textContent = new Date().toLocaleDateString("en-IN",{
        weekday:"short",day:"numeric",month:"short",year:"numeric"
    });
    $("activityDate").value = today();
    $("activityDate").max = today();
    $("filterStartDate").max = today();
    $("filterEndDate").max = today();
    updateTimer();
    renderHistory();
    updateDashboard();
}

initializeApp();
