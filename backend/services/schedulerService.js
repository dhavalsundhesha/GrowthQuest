
import Goal from "../models/Goal.js";
import UserAvailability from "../models/UserAvailability.js";

const TIME_ZONE = "Asia/Kolkata";
const DAYS = [
    "Monday", "Tuesday", "Wednesday",
    "Thursday", "Friday", "Saturday", "Sunday"
];

const formatTime = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
};

const toMinutes = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
};

const getTodayKey = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const values = {};
    for (const part of parts) values[part.type] = part.value;

    return `${values.year}-${values.month}-${values.day}`;
};

const getCurrentMinutes = () => {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: TIME_ZONE,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(new Date());

    const values = {};
    for (const part of parts) values[part.type] = part.value;

    return Number(values.hour) * 60 + Number(values.minute);
};

const addDays = (dateKey, days) => {
    const date = new Date(`${dateKey}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
};

const getDayName = (dateKey) => {
    return new Date(`${dateKey}T00:00:00.000Z`)
        .toLocaleDateString("en-US", {
            weekday: "long",
            timeZone: "UTC"
        });
};

const getDeadlineKey = (deadline) => {
    if (!deadline) return null;

    const date = new Date(deadline);
    if (Number.isNaN(date.getTime())) return null;

    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(date);

    const values = {};
    for (const part of parts) values[part.type] = part.value;

    return `${values.year}-${values.month}-${values.day}`;
};

// Find a slot without overlapping any blocked interval.
const findFreeSlot = (cursor, duration, blocked, endMinutes) => {
    let start = cursor;

    while (true) {
        const end = start + duration;

        if (end > endMinutes) return null;

        const conflict = blocked.find(
            block => start < block.end && end > block.start
        );

        if (!conflict) {
            return { start, end };
        }

        start = conflict.end;
    }
};

const isValidTime = (time) =>
    typeof time === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

export const generateDailySchedule = async (userId) => {
    if (!userId) {
        throw new Error("User ID is required.");
    }

    const availability = await UserAvailability.findOne({ userId });

    if (!availability) {
        throw new Error("Please configure availability first.");
    }

    if (
        !Array.isArray(availability.availableDays) ||
        availability.availableDays.length === 0
    ) {
        throw new Error("Please select at least one available day.");
    }

    const goals = await Goal.find({
        userId,
        status: "active"
    });

    const pendingTasks = [];

    for (const goal of goals) {
        for (const task of goal.tasks || []) {
            if (task.status !== "pending") continue;

            pendingTasks.push({ goal, task });

            // Remove old single-date schedule before recalculation.
            task.scheduledDate = null;
            task.startTime = null;
            task.endTime = null;
        }
    }

    const priorityOrder = {
        High: 1,
        Medium: 2,
        Low: 3
    };

    pendingTasks.sort((a, b) => {
        const deadlineDifference =
            new Date(a.task.deadline) - new Date(b.task.deadline);

        if (deadlineDifference !== 0) return deadlineDifference;

        return (
            (priorityOrder[a.task.priority] || 2) -
            (priorityOrder[b.task.priority] || 2)
        );
    });

    const todayKey = getTodayKey();
    const currentMinutes = getCurrentMinutes();

    const startMinutes = toMinutes(availability.dailyStartTime);
    const endMinutes = toMinutes(availability.dailyEndTime);

    const unavailable = (availability.unavailableSlots || [])
        .filter(slot =>
            isValidTime(slot.startTime) &&
            isValidTime(slot.endTime)
        )
        .map(slot => ({
            start: toMinutes(slot.startTime),
            end: toMinutes(slot.endTime)
        }))
        .sort((a, b) => a.start - b.start);

    const schedule = [];
    const unscheduled = [];

    // Store fixed reservations separately for each calendar date.
    const reservationsByDate = new Map();

    const getReservations = (dateKey) => {
        if (!reservationsByDate.has(dateKey)) {
            reservationsByDate.set(dateKey, []);
        }

        return reservationsByDate.get(dateKey);
    };

    // ------------------------------------------------
    // 1. GENERATE FIXED RECURRING TASK OCCURRENCES
    // ------------------------------------------------

    for (const { goal, task } of pendingTasks) {
        if (task.scheduleType !== "fixed") continue;

        const taskId = String(task._id);
        const deadlineKey = getDeadlineKey(task.deadline);

        if (!deadlineKey) {
            unscheduled.push({
                goalId: String(goal._id),
                taskId,
                goalTitle: goal.title,
                taskTitle: task.title,
                reason: "Invalid task deadline"
            });
            continue;
        }

        if (
            !isValidTime(task.fixedStartTime) ||
            !isValidTime(task.fixedEndTime) ||
            task.fixedStartTime >= task.fixedEndTime ||
            !Array.isArray(task.repeatDays) ||
            task.repeatDays.length === 0
        ) {
            unscheduled.push({
                goalId: String(goal._id),
                taskId,
                goalTitle: goal.title,
                taskTitle: task.title,
                reason: "Invalid fixed days or time settings"
            });
            continue;
        }

        const fixedStart = toMinutes(task.fixedStartTime);
        const fixedEnd = toMinutes(task.fixedEndTime);

        const completedDates = new Set(
            task.completedOccurrences || []
        );

        let occurrenceCount = 0;

        for (let day = 0; day < 90; day++) {
            const dateKey = addDays(todayKey, day);

            if (dateKey > deadlineKey) break;

            const dayName = getDayName(dateKey);

            // Fixed tasks also respect busy weekdays.
            if (!availability.availableDays.includes(dayName)) continue;

            if (!task.repeatDays.includes(dayName)) continue;

            if (completedDates.has(dateKey)) continue;

            const reservations = getReservations(dateKey);

            // Keep a 30-minute gap ONLY between fixed tasks.
            const FIXED_TASK_GAP = 30;

            const overlapsFixed = reservations.some(
                block =>
                    fixedStart < block.end + FIXED_TASK_GAP &&
                    fixedEnd > block.start - FIXED_TASK_GAP
            );

            if (overlapsFixed) {
                unscheduled.push({
                    goalId: String(goal._id),
                    taskId,
                    goalTitle: goal.title,
                    taskTitle: task.title,
                    date: dateKey,
                    reason: "Fixed task overlaps another fixed task"
                });
                continue;
            }

            reservations.push({
                start: fixedStart,
                end: fixedEnd
            });

            reservations.sort((a, b) => a.start - b.start);

            schedule.push({
                goalId: String(goal._id),
                taskId,
                goalTitle: goal.title,
                taskTitle: task.title,
                date: dateKey,
                startTime: task.fixedStartTime,
                endTime: task.fixedEndTime,
                durationMinutes: fixedEnd - fixedStart,
                status: task.status,
                scheduleType: "fixed"
            });

            occurrenceCount++;
        }

        if (occurrenceCount === 0) {
            unscheduled.push({
                goalId: String(goal._id),
                taskId,
                goalTitle: goal.title,
                taskTitle: task.title,
                deadline: task.deadline,
                reason: "No eligible fixed occurrence before deadline"
            });
        }
    }

    // ------------------------------------------------
    // 2. GENERATE FLEXIBLE TASKS
    // ------------------------------------------------

    const flexibleTasks = pendingTasks.filter(
        ({ task }) => task.scheduleType !== "fixed"
    );

    const scheduledFlexibleIds = new Set();

    for (let day = 0; day < 90; day++) {
        const dateKey = addDays(todayKey, day);
        const dayName = getDayName(dateKey);

        if (!availability.availableDays.includes(dayName)) continue;

        const deadlineEligibleTasks = flexibleTasks.filter(
            ({ task }) => {
                const deadlineKey = getDeadlineKey(task.deadline);
                return deadlineKey && dateKey <= deadlineKey;
            }
        );

        const dayBlocked = [
            ...unavailable,
            ...getReservations(dateKey)
        ].sort((a, b) => a.start - b.start);

        let cursor = day === 0
            ? Math.max(startMinutes, currentMinutes)
            : startMinutes;

        for (const { goal, task } of deadlineEligibleTasks) {
            const taskId = String(task._id);

            if (scheduledFlexibleIds.has(taskId)) continue;

            const duration = Number(task.estimatedMinutes);

            if (!Number.isFinite(duration) || duration <= 0) continue;

            const slot = findFreeSlot(
                cursor,
                duration,
                dayBlocked,
                endMinutes
            );

            if (!slot) continue;

            task.scheduledDate = new Date(
                `${dateKey}T00:00:00.000Z`
            );

            task.startTime = formatTime(slot.start);
            task.endTime = formatTime(slot.end);

            scheduledFlexibleIds.add(taskId);

            schedule.push({
                goalId: String(goal._id),
                taskId,
                goalTitle: goal.title,
                taskTitle: task.title,
                date: dateKey,
                startTime: task.startTime,
                endTime: task.endTime,
                durationMinutes: duration,
                status: task.status,
                scheduleType: "flexible"
            });

            // Reserve this flexible task's time too.
            dayBlocked.push({
                start: slot.start,
                end: slot.end
            });

            dayBlocked.sort((a, b) => a.start - b.start);

            cursor = slot.end;
        }
    }

    // Save flexible task schedule fields and clear old fixed fields.
    await Promise.all(goals.map(goal => goal.save()));

    // ------------------------------------------------
    // 3. REPORT UNSCHEDULED FLEXIBLE TASKS
    // ------------------------------------------------

    for (const { goal, task } of flexibleTasks) {
        const taskId = String(task._id);

        if (scheduledFlexibleIds.has(taskId)) continue;

        const deadlineKey = getDeadlineKey(task.deadline);

        unscheduled.push({
            goalId: String(goal._id),
            taskId,
            goalTitle: goal.title,
            taskTitle: task.title,
            deadline: task.deadline,
            reason: !deadlineKey || deadlineKey < todayKey
                ? "Task deadline has passed"
                : "No available slot before deadline"
        });
    }

    schedule.sort((a, b) => {
        const dateDifference = a.date.localeCompare(b.date);

        if (dateDifference !== 0) return dateDifference;

        return a.startTime.localeCompare(b.startTime);
    });

    return {
        schedule,
        unscheduled
    };
};
