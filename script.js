
/* ==========================================
   FITSTREAK - FITNESS & ACTIVITY TRACKER
   Ignite AI Buildathon 2026
   ========================================== */

"use strict";

// ==========================================
// 1. SELECT HTML ELEMENTS
// ==========================================

const activityForm = document.getElementById("activityForm");

const activityDate = document.getElementById("activityDate");
const activityType = document.getElementById("activityType");
const activityMinutes = document.getElementById("activityMinutes");
const energyLevel = document.getElementById("energyLevel");

const totalMinutes = document.getElementById("totalMinutes");
const activeDays = document.getElementById("activeDays");
const currentStreak = document.getElementById("currentStreak");

const weeklyGoalDisplay = document.getElementById("weeklyGoalDisplay");
const goalInput = document.getElementById("goalInput");
const saveGoalBtn = document.getElementById("saveGoalBtn");

const goalProgressText = document.getElementById("goalProgressText");
const goalProgressBar = document.getElementById("goalProgressBar");
const goalCompleted = document.getElementById("goalCompleted");
const goalTarget = document.getElementById("goalTarget");

const activityHistory = document.getElementById("activityHistory");
const historyCount = document.getElementById("historyCount");

const searchActivity = document.getElementById("searchActivity");
const filterCategory = document.getElementById("filterCategory");
const filterStartDate = document.getElementById("filterStartDate");
const filterEndDate = document.getElementById("filterEndDate");
const clearFiltersBtn = document.getElementById("clearFiltersBtn");

const smartAlerts = document.getElementById("smartAlerts");

const todayDate = document.getElementById("todayDate");
const formMessage = document.getElementById("formMessage");

const submitActivityBtn = document.getElementById("submitActivityBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");


// ==========================================
// 2. APP SETTINGS AND DATA
// ==========================================

const STORAGE_KEY = "fitstreak_activities_v1";
const GOAL_KEY = "fitstreak_weekly_goal_v1";

const DEFAULT_GOAL = 300;

let activities = [];
let weeklyGoal = DEFAULT_GOAL;
let editingId = null;
let activityChart = null;


// ==========================================
// 3. DATE UTILITIES
// ==========================================

// Get today's local date in YYYY-MM-DD format.

function getLocalDate(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// Validate a real calendar date.

function isValidDate(dateString) {

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
        return false;
    }

    const [year, month, day] = dateString.split("-").map(Number);

    const date = new Date(year, month - 1, day);

    return (
        date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
    );
}


// Convert date to local midnight.

function parseLocalDate(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day);
}


// Calculate difference in calendar days.

function daysBetween(firstDate, secondDate) {

    const first = parseLocalDate(firstDate);
    const second = parseLocalDate(secondDate);

    return Math.round(
        (second - first) / (1000 * 60 * 60 * 24)
    );
}


// Format date for display.

function formatDate(dateString) {

    if (!isValidDate(dateString)) {
        return dateString;
    }

    return parseLocalDate(dateString).toLocaleDateString(
        "en-IN",
        {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }
    );
}


// ==========================================
// 4. LOAD SAVED DATA
// ==========================================

function loadData() {

    try {

        const savedActivities = localStorage.getItem(STORAGE_KEY);

        const savedGoal = localStorage.getItem(GOAL_KEY);

        if (savedActivities !== null) {

            const parsed = JSON.parse(savedActivities);

            if (Array.isArray(parsed)) {

                activities = parsed.filter(item => {

                    return (
                        item &&
                        typeof item.id === "string" &&
                        isValidDate(item.date) &&
                        typeof item.activity === "string" &&
                        Number.isInteger(item.minutes) &&
                        item.minutes >= 1 &&
                        item.minutes <= 1440 &&
                        Number.isInteger(item.energy) &&
                        item.energy >= 1 &&
                        item.energy <= 5
                    );

                });

            }

        }

        if (savedGoal !== null) {

            const parsedGoal = Number(savedGoal);

            if (
                Number.isInteger(parsedGoal) &&
                parsedGoal >= 1 &&
                parsedGoal <= 10000
            ) {
                weeklyGoal = parsedGoal;
            }

        }

    } catch (error) {

        console.error("Could not load saved data:", error);

        activities = [];
        weeklyGoal = DEFAULT_GOAL;

    }

}


// ==========================================
// 5. SAVE DATA TO LOCAL STORAGE
// ==========================================

function saveActivities() {

    try {

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(activities)
        );

        return true;

    } catch (error) {

        console.error("Could not save activities:", error);

        showMessage(
            "Unable to save data. Check browser storage.",
            "error"
        );

        return false;

    }

}


function saveGoal() {

    try {

        localStorage.setItem(
            GOAL_KEY,
            String(weeklyGoal)
        );

        return true;

    } catch (error) {

        console.error("Could not save goal:", error);

        showMessage(
            "Unable to save your goal.",
            "error"
        );

        return false;

    }

}


// ==========================================
// 6. FORM MESSAGES
// ==========================================

function showMessage(message, type = "success") {

    formMessage.textContent = message;

    formMessage.style.color =
        type === "error" ? "#dc3545" : "#19a879";

}


// ==========================================
// 7. SET INITIAL DATE
// ==========================================

function initializeDate() {

    const today = getLocalDate();

    activityDate.value = today;
    activityDate.max = today;

    filterStartDate.max = today;
    filterEndDate.max = today;

    todayDate.textContent = new Date().toLocaleDateString(
        "en-IN",
        {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        }
    );

}


// ==========================================
// 8. GET LAST 7 DAYS ACTIVITIES
// ==========================================

function getWeeklyActivities() {

    const today = getLocalDate();

    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);
    startDate.setDate(startDate.getDate() - 6);

    const start = getLocalDate(startDate);

    return activities.filter(item => {

        return (
            item.date >= start &&
            item.date <= today
        );

    });

}


// ==========================================
// 9. CALCULATE WEEKLY STATISTICS
// ==========================================

function calculateStats() {

    const weeklyActivities = getWeeklyActivities();

    const minutes = weeklyActivities.reduce(
        (total, item) => total + item.minutes,
        0
    );

    const uniqueDays = new Set(
        weeklyActivities.map(item => item.date)
    );

    return {
        minutes,
        activeDays: uniqueDays.size,
        activities: weeklyActivities
    };

}


// ==========================================
// 10. CURRENT ACTIVITY STREAK
// ==========================================

function calculateStreak() {

    const activeDates = new Set(
        activities.map(item => item.date)
    );

    const today = getLocalDate();

    let checkDate = new Date();
    checkDate.setHours(0, 0, 0, 0);

    // Allow a streak to continue if today
    // has not yet been active.

    if (!activeDates.has(today)) {

        checkDate.setDate(checkDate.getDate() - 1);

    }

    let streak = 0;

    while (true) {

        const dateString = getLocalDate(checkDate);

        if (!activeDates.has(dateString)) {
            break;
        }

        streak++;

        checkDate.setDate(checkDate.getDate() - 1);

    }

    return streak;

}


// ==========================================
// 11. UPDATE DASHBOARD
// ==========================================

function updateDashboard() {

    const stats = calculateStats();

    const percentage = Math.min(
        (stats.minutes / weeklyGoal) * 100,
        100
    );

    totalMinutes.textContent = stats.minutes;

    activeDays.textContent = stats.activeDays;

    currentStreak.textContent = calculateStreak();

    weeklyGoalDisplay.textContent = weeklyGoal;

    goalInput.value = weeklyGoal;

    goalProgressText.textContent =
        Math.round(percentage) + "%";

    goalProgressBar.style.width =
        percentage + "%";

    goalCompleted.textContent =
        stats.minutes + " min completed";

    goalTarget.textContent =
        weeklyGoal + " min goal";

    updateChart(stats.activities);

    updateSmartAlerts(stats.minutes);

}


// ==========================================
// 12. ACTIVITY CHART
// ==========================================

function updateChart(weeklyActivities) {

    if (typeof Chart === "undefined") {

        console.warn("Chart.js could not be loaded.");

        return;

    }

    const canvas = document.getElementById("activityChart");

    if (!canvas) return;

    const activityTotals = {};

    weeklyActivities.forEach(item => {

        activityTotals[item.activity] =
            (activityTotals[item.activity] || 0) + item.minutes;

    });

    const labels = Object.keys(activityTotals);

    const values = Object.values(activityTotals);

    if (activityChart) {

        activityChart.destroy();

    }

    activityChart = new Chart(canvas, {

        type: "doughnut",

        data: {

            labels: labels.length ? labels : ["No Activity"],

            datasets: [{

                data: values.length ? values : [1],

                backgroundColor: labels.length
                    ? [
                        "#7057e8",
                        "#19b989",
                        "#ffab55",
                        "#4098e8",
                        "#ef729b",
                        "#54b8c9",
                        "#9a8de8"
                    ]
                    : ["#e9ebf2"],

                borderWidth: 3,
                borderColor: "#ffffff",
                hoverOffset: 8

            }]

        },

        options: {

            responsive: true,
            maintainAspectRatio: false,

            plugins: {

                legend: {

                    position: "bottom",

                    labels: {

                        padding: 18,
                        usePointStyle: true,
                        font: {
                            family: "Inter",
                            size: 11
                        }

                    }

                },

                tooltip: {

                    callbacks: {

                        label: function(context) {

                            if (!labels.length) {
                                return "No activity recorded";
                            }

                            return (
                                context.label +
                                ": " +
                                context.raw +
                                " minutes"
                            );

                        }

                    }

                }

            }

        }

    });

}


// ==========================================
// 13. SMART ALERTS
// ==========================================

function updateSmartAlerts(weeklyMinutes) {

    smartAlerts.innerHTML = "";

    const alerts = [];

    const remaining = Math.max(
        weeklyGoal - weeklyMinutes,
        0
    );


    // ALERT 1: Weekly goal reminder.

    if (remaining > 0) {

        alerts.push({

            icon: "🎯",

            message:
                `You're ${remaining} minutes short of this week's goal.`

        });

    } else {

        alerts.push({

            icon: "🏆",

            message:
                "Amazing! You've achieved your weekly activity goal!"

        });

    }


    // ALERT 2: Three-day inactivity detection.

    const today = getLocalDate();

    const lastActivityDate = activities.length
        ? activities
            .map(item => item.date)
            .sort()
            .pop()
        : null;

    if (
        !lastActivityDate ||
        daysBetween(lastActivityDate, today) >= 3
    ) {

        alerts.push({

            icon: "⚠️",

            message:
                "No activity logged for 3 days. Time to move!"

        });

    } else {

        alerts.push({

            icon: "🔥",

            message:
                "Great consistency! Keep your activity streak going."

        });

    }


    // Display alerts.

    alerts.forEach(alert => {

        const item = document.createElement("div");

        item.className = "alert-item";

        const icon = document.createElement("span");

        icon.textContent = alert.icon;

        const message = document.createElement("p");

        message.textContent = alert.message;

        item.append(icon, message);

        smartAlerts.appendChild(item);

    });

}


// ==========================================
// 14. ADD OR UPDATE ACTIVITY (F1 + F3)
// ==========================================

activityForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const date = activityDate.value;

    const activity = activityType.value;

    const minutes = Number(activityMinutes.value);

    const energy = Number(energyLevel.value);

    const today = getLocalDate();


    // Required field validation.

    if (!date || !activity || !activityMinutes.value || !energyLevel.value) {

        showMessage("Please fill in all required fields.", "error");

        return;

    }


    // Real date validation.

    if (!isValidDate(date)) {

        showMessage("Please enter a valid date.", "error");

        return;

    }


    // Future date validation.

    if (date > today) {

        showMessage("Future activity dates are not allowed.", "error");

        return;

    }


    // Minutes validation.

    if (
        !Number.isInteger(minutes) ||
        minutes < 1 ||
        minutes > 1440
    ) {

        showMessage(
            "Minutes must be a whole number between 1 and 1440.",
            "error"
        );

        return;

    }


    // Energy validation.

    if (
        !Number.isInteger(energy) ||
        energy < 1 ||
        energy > 5
    ) {

        showMessage("Energy must be between 1 and 5.", "error");

        return;

    }


    // Prepare activity record.

    const record = {

        id: editingId || (
            typeof crypto !== "undefined" &&
            typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : Date.now().toString() + Math.random().toString(36).slice(2)
        ),

        date,
        activity,
        minutes,
        energy

    };


    if (editingId !== null) {

        // Update existing activity.

        const index = activities.findIndex(
            item => item.id === editingId
        );

        if (index === -1) {

            showMessage("Activity record not found.", "error");

            resetForm();

            return;

        }

        activities[index] = record;

    } else {

        // Add new activity.

        activities.push(record);

    }


    if (!saveActivities()) {
        return;
    }


    const wasEditing = editingId !== null;

    resetForm();

    refreshApp();

    showMessage(
        wasEditing
            ? "Activity updated successfully!"
            : "Activity saved successfully!"
    );

});


// ==========================================
// 15. RESET ACTIVITY FORM
// ==========================================

function resetForm() {

    activityForm.reset();

    editingId = null;

    activityDate.value = getLocalDate();

    submitActivityBtn.textContent = "+ Save Activity";

    cancelEditBtn.hidden = true;

}


// ==========================================
// 16. EDIT ACTIVITY (F3)
// ==========================================

function editActivity(id) {

    const record = activities.find(
        item => item.id === id
    );

    if (!record) return;

    editingId = id;

    activityDate.value = record.date;

    activityType.value = record.activity;

    activityMinutes.value = record.minutes;

    energyLevel.value = String(record.energy);

    submitActivityBtn.textContent = "Update Activity";

    cancelEditBtn.hidden = false;

    showMessage("Editing selected activity.");

    document.getElementById("add-activity").scrollIntoView({
        behavior: "smooth"
    });

}


// ==========================================
// 17. DELETE ACTIVITY (F3)
// ==========================================

function deleteActivity(id) {

    const record = activities.find(
        item => item.id === id
    );

    if (!record) return;

    const confirmed = window.confirm(
        "Are you sure you want to delete this activity?"
    );

    if (!confirmed) return;

    const previousActivities = [...activities];

    activities = activities.filter(
        item => item.id !== id
    );

    if (!saveActivities()) {

        activities = previousActivities;

        return;

    }

    if (editingId === id) {
        resetForm();
    }

    refreshApp();

}


// ==========================================
// 18. DISPLAY ACTIVITY HISTORY (F2)
// ==========================================

function renderHistory() {

    const search = searchActivity.value
        .trim()
        .toLowerCase();

    const category = filterCategory.value;

    const start = filterStartDate.value;

    const end = filterEndDate.value;


    let filtered = [...activities];


    // Search by activity.

    if (search) {

        filtered = filtered.filter(item => {

            return item.activity.toLowerCase().includes(search);

        });

    }


    // Category filter.

    if (category !== "all") {

        filtered = filtered.filter(item => {

            return item.activity === category;

        });

    }


    // Date range validation.

    if (start && end && start > end) {

        activityHistory.innerHTML = `
            <tr>
                <td colspan="5">
                    Start date cannot be after end date.
                </td>
            </tr>
        `;

        historyCount.textContent = "Invalid date range";

        return;

    }


    // Start date filter.

    if (start) {

        filtered = filtered.filter(item => {

            return item.date >= start;

        });

    }


    // End date filter.

    if (end) {

        filtered = filtered.filter(item => {

            return item.date <= end;

        });

    }


    // Newest first.

    filtered.sort((a, b) => {

        return (
            b.date.localeCompare(a.date) ||
            b.id.localeCompare(a.id)
        );

    });


    // Empty history.

    if (filtered.length === 0) {

        activityHistory.innerHTML = `
            <tr>
                <td colspan="5">
                    No activities found.
                </td>
            </tr>
        `;

        historyCount.textContent = "0 activities found";

        return;

    }


    // Build table safely using DOM elements.

    activityHistory.replaceChildren();

    filtered.forEach(item => {

        const row = document.createElement("tr");

        const dateCell = document.createElement("td");

        dateCell.textContent = formatDate(item.date);

        const activityCell = document.createElement("td");

        activityCell.textContent = item.activity;

        const minutesCell = document.createElement("td");

        minutesCell.textContent = `${item.minutes} min`;

        const energyCell = document.createElement("td");

        energyCell.textContent = `${"⭐".repeat(item.energy)}`;

        const actionsCell = document.createElement("td");

        const editButton = document.createElement("button");

        editButton.type = "button";
        editButton.className = "edit-btn";
        editButton.textContent = "Edit";
        editButton.dataset.action = "edit";
        editButton.dataset.id = item.id;

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "delete-btn";
        deleteButton.textContent = "Delete";
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.id = item.id;

        actionsCell.append(editButton, deleteButton);

        row.append(
            dateCell,
            activityCell,
            minutesCell,
            energyCell,
            actionsCell
        );

        activityHistory.appendChild(row);

    });

    historyCount.textContent =
        `${filtered.length} activities found`;

}


// ==========================================
// 19. EDIT AND DELETE BUTTON EVENTS
// ==========================================

activityHistory.addEventListener("click", function(event) {

    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const id = button.dataset.id;

    const action = button.dataset.action;

    if (action === "edit") {

        editActivity(id);

    }

    if (action === "delete") {

        deleteActivity(id);

    }

});


// ==========================================
// 20. FILTER AND SEARCH (F4)
// ==========================================

searchActivity.addEventListener("input", renderHistory);

filterCategory.addEventListener("change", renderHistory);

filterStartDate.addEventListener("change", renderHistory);

filterEndDate.addEventListener("change", renderHistory);


clearFiltersBtn.addEventListener("click", function() {

    searchActivity.value = "";

    filterCategory.value = "all";

    filterStartDate.value = "";

    filterEndDate.value = "";

    renderHistory();

});


// ==========================================
// 21. SET WEEKLY GOAL (F5)
// ==========================================

saveGoalBtn.addEventListener("click", function() {

    const newGoal = Number(goalInput.value);

    if (
        !Number.isInteger(newGoal) ||
        newGoal < 1 ||
        newGoal > 10000
    ) {

        window.alert(
            "Please enter a whole-number goal between 1 and 10000 minutes."
        );

        goalInput.value = weeklyGoal;

        return;

    }


    const previousGoal = weeklyGoal;

    weeklyGoal = newGoal;

    if (!saveGoal()) {

        weeklyGoal = previousGoal;

        goalInput.value = weeklyGoal;

        return;

    }

    updateDashboard();

    showMessage("Weekly goal saved successfully!");

});


// ==========================================
// 22. CANCEL EDIT
// ==========================================

cancelEditBtn.addEventListener("click", function() {

    resetForm();

    showMessage("Edit cancelled.");

});


// ==========================================
// 23. REFRESH ENTIRE APPLICATION
// ==========================================

function refreshApp() {

    updateDashboard();

    renderHistory();

}


// ==========================================
// 24. INITIALIZE APPLICATION
// ==========================================

function initializeApp() {

    loadData();

    initializeDate();

    resetForm();

    refreshApp();

    console.log("FitStreak initialized successfully!");

}


// Start application.

initializeApp();
