const API_URL = '/api';
let currentUser = null;
let token = null;
let socket = null;

// DOM Elements
const authContainer = document.getElementById('auth-container');
const dashboardContainer = document.getElementById('dashboard-container');
const authForm = document.getElementById('auth-form');
const nameGroup = document.getElementById('name-group');
const nameInput = document.getElementById('name');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const toggleAuthBtn = document.getElementById('toggle-auth');
const authSubtitle = document.getElementById('auth-subtitle');
const authSubmitBtn = document.getElementById('auth-submit');

let isLogin = true;

// Toggle Login / Register
toggleAuthBtn.addEventListener('click', (e) => {
    e.preventDefault();
    isLogin = !isLogin;
    if (isLogin) {
        nameGroup.classList.add('hidden');
        authSubtitle.innerText = 'Sign in to collaborate';
        authSubmitBtn.innerText = 'Sign In';
        document.getElementById('auth-switch-text').innerHTML = `Don't have an account? <a href="#" id="toggle-auth">Sign up</a>`;
    } else {
        nameGroup.classList.remove('hidden');
        authSubtitle.innerText = 'Create an account to join your team';
        authSubmitBtn.innerText = 'Register';
        document.getElementById('auth-switch-text').innerHTML = `Already have an account? <a href="#" id="toggle-auth">Sign in</a>`;
    }
    
    // Re-attach listener to new dynamically created link
    document.getElementById('toggle-auth').addEventListener('click', arguments.callee);
});

// Handle Auth Form Submission
authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = emailInput.value;
    const password = passwordInput.value;
    const name = nameInput.value;

    const endpoint = isLogin ? '/auth/login' : '/auth/register';
    const payload = isLogin ? { email, password } : { name, email, password };

    try {
        const res = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        
        if (!res.ok) {
            alert(data.error || 'Authentication failed');
            return;
        }

        token = data.token;
        currentUser = data.user;
        
        // Save to localStorage
        localStorage.setItem('syncspace_token', token);
        localStorage.setItem('syncspace_user', JSON.stringify(currentUser));
        
        initDashboard();
    } catch (err) {
        console.error(err);
        alert('Could not connect to server');
    }
});

// Logout
document.getElementById('logout-btn').addEventListener('click', () => {
    localStorage.removeItem('syncspace_token');
    localStorage.removeItem('syncspace_user');
    currentUser = null;
    token = null;
    if (socket) socket.disconnect();
    
    dashboardContainer.classList.add('hidden');
    authContainer.classList.remove('hidden');
});

// Initialize Dashboard
function initDashboard() {
    authContainer.classList.add('hidden');
    dashboardContainer.classList.remove('hidden');
    
    document.getElementById('user-name').innerText = currentUser.name;
    document.getElementById('user-email').innerText = currentUser.email;

    // Connect to Socket.io
    socket = io();
    
    socket.on('connect', () => {
        console.log('Connected to real-time server');
        socket.emit('request_initial_state');
    });

    // Handle Chat
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const chatMessages = document.getElementById('chat-messages');

    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = chatInput.value.trim();
        if (!text) return;

        socket.emit('send_message', { user: currentUser.name, text });
        chatInput.value = '';
    });

    socket.on('chat_history', (messages) => {
        chatMessages.innerHTML = '';
        messages.forEach(msg => appendMessage(msg));
    });

    socket.on('new_message', (msg) => {
        appendMessage(msg);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    });

    function appendMessage(msg) {
        const isMine = msg.user === currentUser.name;
        const msgEl = document.createElement('div');
        msgEl.className = `chat-msg ${isMine ? 'mine' : ''}`;
        msgEl.innerHTML = `
            <div class="msg-user">${msg.user}</div>
            <div class="msg-text">${msg.text}</div>
        `;
        chatMessages.appendChild(msgEl);
    }

    // Handle Workflows
    socket.on('workflow_updated', (workflows) => {
        renderWorkflows(workflows);
    });
}

function renderWorkflows(workflows) {
    const todoCards = document.getElementById('cards-todo');
    const progressCards = document.getElementById('cards-progress');
    const doneCards = document.getElementById('cards-done');
    
    todoCards.innerHTML = '';
    progressCards.innerHTML = '';
    doneCards.innerHTML = '';

    let counts = { todo: 0, progress: 0, done: 0 };

    workflows.forEach(w => {
        const card = document.createElement('div');
        card.className = 'task-card';
        card.innerHTML = `
            <h5>${w.title}</h5>
            <div class="task-meta">
                <span><i class="ri-user-line"></i> ${w.assignedTo || 'Unassigned'}</span>
                <select class="status-select" data-id="${w.id}">
                    <option value="Todo" ${w.status === 'Todo' ? 'selected' : ''}>To Do</option>
                    <option value="In Progress" ${w.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                    <option value="Done" ${w.status === 'Done' ? 'selected' : ''}>Done</option>
                </select>
            </div>
        `;

        if (w.status === 'Todo') { todoCards.appendChild(card); counts.todo++; }
        else if (w.status === 'In Progress') { progressCards.appendChild(card); counts.progress++; }
        else if (w.status === 'Done') { doneCards.appendChild(card); counts.done++; }
    });

    // Update Counts
    document.querySelector('#col-todo .badge').innerText = counts.todo;
    document.querySelector('#col-progress .badge').innerText = counts.progress;
    document.querySelector('#col-done .badge').innerText = counts.done;

    // Handle Status Change
    document.querySelectorAll('.status-select').forEach(select => {
        select.addEventListener('change', async (e) => {
            const id = e.target.dataset.id;
            const status = e.target.value;
            
            await fetch(`${API_URL}/workflows/${id}`, {
                method: 'PUT',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ status })
            });
        });
    });
}

// Auto-login if token exists
const savedToken = localStorage.getItem('syncspace_token');
const savedUser = localStorage.getItem('syncspace_user');
if (savedToken && savedUser) {
    token = savedToken;
    currentUser = JSON.parse(savedUser);
    initDashboard();
}

// Create New Task
document.getElementById('new-task-btn').addEventListener('click', async () => {
    const title = prompt('Enter task title:');
    if (!title) return;

    await fetch(`${API_URL}/workflows`, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ title, status: 'Todo' })
    });
});

// AI Features Integration
const aiSummarizeBtn = document.getElementById('ai-summarize-btn');
if (aiSummarizeBtn) {
    aiSummarizeBtn.addEventListener('click', async () => {
        const originalText = aiSummarizeBtn.innerHTML;
        aiSummarizeBtn.innerHTML = '<i class="ri-loader-4-line ri-spin"></i> Analyzing...';
        
        await fetch(`${API_URL}/ai/summarize`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });
        
        aiSummarizeBtn.innerHTML = originalText;
    });
}

const aiSuggestBtn = document.getElementById('ai-suggest-btn');
if (aiSuggestBtn) {
    aiSuggestBtn.addEventListener('click', async () => {
        const originalText = aiSuggestBtn.innerHTML;
        aiSuggestBtn.innerHTML = '<i class="ri-loader-4-line ri-spin"></i> Thinking...';
        
        await fetch(`${API_URL}/ai/suggest-task`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });
        
        aiSuggestBtn.innerHTML = originalText;
    });
}
