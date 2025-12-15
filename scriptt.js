// File: script.js

// ---------- TO-DO LIST LOGIC WITH REMINDER ----------
let todos = JSON.parse(localStorage.getItem('todos') || '[]');

function renderTodos() {
    const list = document.getElementById('todo-list');
    list.innerHTML = '';
    todos.forEach((todo, idx) => {
        const li = document.createElement('li');
        li.className = todo.completed ? 'completed' : '';
        li.innerHTML = `
            <span>
                ${todo.text} 
                <small style="display:block;color:#476992">Reminder: ${new Date(todo.reminder).toLocaleString()}</small>
            </span>
            <span class="todo-actions">
                <button onclick="toggleComplete(${idx})" title="Mark as complete">&#10003;</button>
                <button onclick="deleteTodo(${idx})" title="Delete">&#10006;</button>
            </span>
        `;
        list.appendChild(li);
    });
}
function saveTodos() {
    localStorage.setItem('todos', JSON.stringify(todos));
}
function toggleComplete(idx) {
    todos[idx].completed = !todos[idx].completed;
    saveTodos();
    renderTodos();
}
function deleteTodo(idx) {
    todos.splice(idx, 1);
    saveTodos();
    renderTodos();
}
// Reminder notification (rudimentary, uses alert)
function checkReminders() {
    const now = new Date();
    todos.forEach((todo, idx) => {
        // NOTE: The `todo.reminder` value from the HTML is an ISO string (YYYY-MM-DDTHH:MM)
        // which New Date() handles correctly.
        if (
            !todo.completed &&
            !todo.reminded &&
            new Date(todo.reminder) <= now
        ) {
            alert(`Reminder: "${todo.text}" is due now!`);
            todos[idx].reminded = true;
            saveTodos();
        }
    });
}
setInterval(checkReminders, 30000); // Check every 30 seconds

document.getElementById('todo-form').addEventListener('submit', function(e){
    e.preventDefault();
    const input = document.getElementById('todo-input');
    const reminder = document.getElementById('reminder-input');
    // Basic validation to prevent adding empty tasks or tasks without a set time
    if (!input.value.trim() || !reminder.value) return; 

    todos.push({
        text: input.value,
        reminder: reminder.value,
        completed: false,
        reminded: false
    });
    saveTodos();
    renderTodos();
    input.value = '';
    reminder.value = ''; // Clears the input field after adding
});
renderTodos(); // Initial render when page loads

// ---------- SCHEDULER LOGIC ----------
let schedules = JSON.parse(localStorage.getItem('schedules') || '[]');

function renderSchedules() {
    const container = document.getElementById('user-schedules');
    container.innerHTML = '';
    schedules.forEach((sch, idx) => {
        const div = document.createElement('div');
        div.className = 'user-schedule';
        div.innerHTML = ` 
            <strong>${sch.name}</strong>: ${sch.availability}
            <button onclick="deleteSchedule(${idx})" title="Remove">&#10006;</button>
        `;
        container.appendChild(div);
    });
}
function saveSchedules() {
    localStorage.setItem('schedules', JSON.stringify(schedules));
}
function deleteSchedule(idx) {
    schedules.splice(idx,1);
    saveSchedules();
    renderSchedules();
}

document.getElementById('schedule-form').addEventListener('submit', function(e){
    e.preventDefault();
    const user = document.getElementById('user-name').value.trim();
    const avail = document.getElementById('user-availability').value.trim();
    if(user && avail){
        schedules.push({name: user, availability: avail});
        saveSchedules();
        renderSchedules();
        this.reset();
    }
});
renderSchedules();

document.getElementById('find-slot-btn').onclick = function() {
    if(schedules.length < 2) {
        document.getElementById('meeting-result').innerHTML = 
          '<span style="color:#b93032">Add at least 2 people to find optimal meeting time.</span>';
        return;
    }
    // 1. Parse all availabilities into [start, end] ranges (as minutes from midnight)
    const userSlots = schedules.map((sch) => {
        // Multiple ranges comma separated, e.g "09:00-12:00,14:00-17:00"
        return sch.availability.split(',').map(range => {
            const [start, end] = range.split('-');
            if (!start || !end) return null; // Handle malformed range
            return [
                toMinutes(start.trim()),
                toMinutes(end.trim())
            ];
        }).filter(slot => slot !== null); // Filter out any bad slots
    }).filter(slots => slots.length > 0); // Filter out users with no valid slots

    if(userSlots.length < 2) {
         document.getElementById('meeting-result').innerHTML = 
          '<span style="color:#b93032">Not enough users with valid schedules to compare.</span>';
        return;
    }

    // 2. Find intersection across all users
    let intersection = userSlots[0];
    for(let i=1; i<userSlots.length; i++){
        intersection = intersectRanges(intersection, userSlots[i]);
    }

    // 3. Sort and Merge Overlapping Intervals (Optional, but good practice for intersections)
    // The provided intersectRanges function does not guarantee a sorted, merged result,
    // but for simple cases like this, it often suffices to skip this step. 
    // We'll proceed with the current intersection results.

    if(intersection.length===0){
        document.getElementById('meeting-result').innerHTML = 
          '<b style="color:#d12557;">No suitable common time found!</b>';
        return;
    }
    
    // Pick the earliest available slot for meeting (as demo, 30 min meeting)
    const meetingLen = 30; // minutes
    let meetingTime = null;
    
    // Sort the intersection by start time to find the earliest slot
    intersection.sort((a, b) => a[0] - b[0]); 

    intersection.some(([start, end])=>{
        if(end - start >= meetingLen){
            meetingTime = [start, start+meetingLen];
            return true;
        }
        return false;
    });

    if(meetingTime){
        document.getElementById('meeting-result').innerHTML = 
            `<span style="color:#288607;">
                Suggest meeting: <b>${fromMinutes(meetingTime[0])}</b> to <b>${fromMinutes(meetingTime[1])}</b><br>
                (All can attend!)
            </span>`;
    }else{
        document.getElementById('meeting-result').innerHTML = 
        '<b style="color:#d12557;">No suitable slot of at least 30 min found!</b>';
    }
};

// Util functions for time
function toMinutes(str){
    const [h,m] = str.split(':').map(Number);
    // Add validation for time format
    if (isNaN(h) || isNaN(m)) return NaN; 
    return h*60+m;
}
function fromMinutes(mins){
    const h = Math.floor(mins/60);
    const m = mins%60;
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
}
function intersectRanges(a, b) {
    let res = [];
    for(const [aStart,aEnd] of a){
        for(const [bStart,bEnd] of b){
            // Find overlap
            const start = Math.max(aStart,bStart), end = Math.min(aEnd,bEnd);
            if(start < end) res.push([start, end]);
        }
    }
    // NOTE: This result is not guaranteed to be merged or sorted.
    return res; 
}