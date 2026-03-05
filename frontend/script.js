const apiBaseUrl = 'http://localhost:3000';

let tasks = [];
let currentFilter = 'all';
let currentPage = 1;
const tasksPerPage = 5;
let editingTaskId = null;
let taskCounters = {
    all: 0,
    active: 0,
    completed: 0
};

document.addEventListener('DOMContentLoaded', async () => {
    const taskInput = document.getElementById('taskInput');
    const addButton = document.getElementById('addButton');
    const selectAllCheckbox = document.getElementById('selectAllCheckbox');
    const deleteCompletedButton = document.getElementById('deleteCompletedButton');
    const prevPageButton = document.getElementById('prevPage');
    const nextPageButton = document.getElementById('nextPage');
    const tabButtons = document.querySelectorAll('.tab');

    taskInput.addEventListener('keydown', async (keyboardEvent) => {
        if (keyboardEvent.key === 'Enter') {
            await addTask();
        } else if (keyboardEvent.key === 'Escape') {
            taskInput.value = '';
        }
    });

    addButton.addEventListener('click', async () => {
        await addTask();
    });

    selectAllCheckbox.addEventListener('change', async () => {
        await toggleAllTasks();
    });

    deleteCompletedButton.addEventListener('click', async () => {
        await deleteAllCompletedTasks();
    });

    prevPageButton.addEventListener('click', async () => {
        await changePage('prev');
    });

    nextPageButton.addEventListener('click', async () => {
        await changePage('next');
    });

    tabButtons.forEach((tabButton) => {
        tabButton.addEventListener('click', async () => {
            tabButtons.forEach((button) => button.classList.remove('active'));
            tabButton.classList.add('active');
            currentFilter = tabButton.dataset.filter;
            currentPage = 1;
            await loadTasks();
        });
    });

    await loadTasks();
    taskInput.focus();
});

async function requestJson(url, options = {}) {
    const response = await fetch(url, options);
    const responseData = await response.json();

    if (!response.ok) {
        throw new Error(responseData.error || 'Request failed');
    }

    return responseData;
}

async function fetchTasks(filter, page, limit) {
    const url = `${apiBaseUrl}/tasks?filter=${filter}&page=${page}&limit=${limit}`;
    return requestJson(url);
}

async function loadTasks() {
    try {
        const taskData = await fetchTasks(currentFilter, currentPage, tasksPerPage);
        tasks = taskData.tasks || [];

        const pageCount = Math.ceil((taskData.total || 0) / tasksPerPage) || 1;
        if (currentPage > pageCount) {
            currentPage = pageCount;
            const correctedTaskData = await fetchTasks(currentFilter, currentPage, tasksPerPage);
            tasks = correctedTaskData.tasks || [];
        }

        await updateCounters();
        renderTaskList(tasks);
        updatePaginationControls(getCurrentFilterTotal());
        updateSelectAllCheckbox();
    } catch (error) {
        console.error(error);
    }
}

function getCurrentFilterTotal() {
    if (currentFilter === 'active') {
        return taskCounters.active;
    }

    if (currentFilter === 'completed') {
        return taskCounters.completed;
    }

    return taskCounters.all;
}

async function updateCounters() {
    const allData = await fetchTasks('all', 1, 1);
    const activeData = await fetchTasks('active', 1, 1);
    const completedData = await fetchTasks('completed', 1, 1);

    taskCounters = {
        all: allData.total || 0,
        active: activeData.total || 0,
        completed: completedData.total || 0
    };

    document.getElementById('allCount').innerHTML = taskCounters.all;
    document.getElementById('activeCount').innerHTML = taskCounters.active;
    document.getElementById('completedCount').innerHTML = taskCounters.completed;
}

function renderTaskList(tasksToRender) {
    const tasksList = document.getElementById('tasksList');

    tasksList.innerHTML = tasksToRender.map((task) => {
        const isCompleted = task.completed === 1 || task.completed === true;
        const isEditing = editingTaskId === task.id;

        return `
            <div class="task-item ${isCompleted ? 'completed' : ''}" data-id="${task.id}">
                <input type="checkbox" class="task-checkbox" data-id="${task.id}" ${isCompleted ? 'checked' : ''}>
                <span class="task-text ${isEditing ? 'editing' : ''}" data-id="${task.id}" ${isEditing ? 'contenteditable="true"' : ''}>${task.text || ''}</span>
                <button class="delete-task" data-id="${task.id}">✕</button>
            </div>
        `;
    }).join('');

    bindTaskEvents();
}

function bindTaskEvents() {
    const checkboxElements = document.querySelectorAll('.task-checkbox');
    const deleteButtonElements = document.querySelectorAll('.delete-task');
    const taskTextElements = document.querySelectorAll('.task-text');

    checkboxElements.forEach((checkboxElement) => {
        checkboxElement.addEventListener('change', async () => {
            const taskId = checkboxElement.dataset.id;
            await toggleTask(taskId);
        });
    });

    deleteButtonElements.forEach((deleteButtonElement) => {
        deleteButtonElement.addEventListener('click', async () => {
            const taskId = deleteButtonElement.dataset.id;
            await deleteTask(taskId);
        });
    });

    taskTextElements.forEach((taskTextElement) => {
        const taskId = taskTextElement.dataset.id;

        if (String(editingTaskId) === String(taskId)) {
            taskTextElement.focus();
            moveCursorToEnd(taskTextElement);

            taskTextElement.addEventListener('keydown', async (keyboardEvent) => {
                if (keyboardEvent.key === 'Enter') {
                    keyboardEvent.preventDefault();
                    await saveEdit(taskId, taskTextElement.innerHTML);
                }

                if (keyboardEvent.key === 'Escape') {
                    keyboardEvent.preventDefault();
                    await cancelEdit();
                }
            });

            taskTextElement.addEventListener('blur', async () => {
                await saveEdit(taskId, taskTextElement.innerHTML);
            });
        } else {
            taskTextElement.addEventListener('click', async () => {
                await startEditing(taskId);
            });
        }
    });
}

function moveCursorToEnd(element) {
    const range = document.createRange();
    const selection = window.getSelection();
    range.selectNodeContents(element);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
}

async function addTask() {
    const taskInput = document.getElementById('taskInput');
    const taskText = taskInput.value;

    try {
        await requestJson(`${apiBaseUrl}/tasks`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                text: taskText,
                completed: false
            })
        });

        taskInput.value = '';
        taskInput.focus();
        currentPage = 1;
        editingTaskId = null;
        await loadTasks();
    } catch (error) {
        console.error(error);
    }
}

async function startEditing(taskId) {
    editingTaskId = taskId;
    renderTaskList(tasks);
}

async function saveEdit(taskId, newText) {
    if (editingTaskId === null) {
        return;
    }

    try {
        await requestJson(`${apiBaseUrl}/tasks/${taskId}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                text: newText
            })
        });

        editingTaskId = null;
        await loadTasks();
    } catch (error) {
        console.error(error);
    }
}

async function cancelEdit() {
    editingTaskId = null;
    renderTaskList(tasks);
}

async function toggleTask(taskId) {
    const task = tasks.find((taskItem) => String(taskItem.id) === String(taskId));
    const currentCompleted = task ? (task.completed === 1 || task.completed === true) : false;

    try {
        await requestJson(`${apiBaseUrl}/tasks/${taskId}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                completed: !currentCompleted
            })
        });

        await loadTasks();
    } catch (error) {
        console.error(error);
    }
}

async function deleteTask(taskId) {
    try {
        await requestJson(`${apiBaseUrl}/tasks/${taskId}`, {
            method: 'DELETE'
        });

        editingTaskId = null;
        await loadTasks();

        if (tasks.length === 0 && currentPage > 1) {
            currentPage -= 1;
            await loadTasks();
        }
    } catch (error) {
        console.error(error);
    }
}

async function fetchAllTasks() {
    const allTasksData = await fetchTasks('all', 1, 100000);
    return allTasksData.tasks || [];
}

async function toggleAllTasks() {
    try {
        if (taskCounters.all === 0) {
            return;
        }

        const shouldSetCompleted = !(taskCounters.active === 0 && taskCounters.all > 0);
        const allTasks = await fetchAllTasks();

        await Promise.all(allTasks.map((task) => {
            return requestJson(`${apiBaseUrl}/tasks/${task.id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    completed: shouldSetCompleted
                })
            });
        }));

        await loadTasks();
    } catch (error) {
        console.error(error);
    }
}

async function deleteAllCompletedTasks() {
    try {
        await requestJson(`${apiBaseUrl}/tasks/completed`, {
            method: 'DELETE'
        });

        editingTaskId = null;
        await loadTasks();

        if (tasks.length === 0 && currentPage > 1) {
            currentPage -= 1;
            await loadTasks();
        }
    } catch (error) {
        console.error(error);
    }
}

function updateSelectAllCheckbox() {
    const selectAllCheckbox = document.getElementById('selectAllCheckbox');

    if (taskCounters.all === 0) {
        selectAllCheckbox.checked = false;
        selectAllCheckbox.indeterminate = false;
        return;
    }

    selectAllCheckbox.checked = taskCounters.active === 0;
    selectAllCheckbox.indeterminate = taskCounters.active > 0 && taskCounters.completed > 0;
}

function updatePaginationControls(totalItems) {
    const totalPages = Math.ceil(totalItems / tasksPerPage) || 1;
    const prevPageButton = document.getElementById('prevPage');
    const nextPageButton = document.getElementById('nextPage');
    const pageInfo = document.getElementById('pageInfo');

    prevPageButton.disabled = currentPage === 1;
    nextPageButton.disabled = currentPage === totalPages || totalItems === 0;
    pageInfo.innerHTML = `Страница ${currentPage} из ${totalPages}`;
}

async function changePage(direction) {
    const totalItems = getCurrentFilterTotal();
    const totalPages = Math.ceil(totalItems / tasksPerPage) || 1;

    if (direction === 'prev' && currentPage > 1) {
        currentPage -= 1;
    }

    if (direction === 'next' && currentPage < totalPages) {
        currentPage += 1;
    }

    await loadTasks();
}
