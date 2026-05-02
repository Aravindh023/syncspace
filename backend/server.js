const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(cors());
app.use(express.json());

// Serve frontend static files
app.use(express.static(path.join(__dirname, '..')));

const JWT_SECRET = 'super-secret-syncspace-key-2026';

// In-memory databases
const users = [];
let workflows = [
  { id: 1, title: 'Frontend Deployment', status: 'Done', assignedTo: null },
  { id: 2, title: 'API Integration', status: 'In Progress', assignedTo: null },
  { id: 3, title: 'Database Schema Design', status: 'Todo', assignedTo: null }
];
let messages = [];

// --- AUTHENTICATION ENDPOINTS ---

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  
  if (users.find(u => u.email === email)) {
    return res.status(400).json({ error: 'User already exists' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = {
    id: Date.now().toString(),
    name,
    email,
    password: hashedPassword,
    role: 'Member'
  };
  
  users.push(newUser);
  
  const token = jwt.sign({ id: newUser.id, name: newUser.name, email: newUser.email }, JWT_SECRET, { expiresIn: '1d' });
  res.json({ token, user: { id: newUser.id, name: newUser.name, email: newUser.email } });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const isValid = await bcrypt.compare(password, user.password);
  if (!isValid) return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign({ id: user.id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: '1d' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
});

const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// --- WORKFLOW/TASK ENDPOINTS ---

app.get('/api/workflows', authenticate, (req, res) => {
  res.json(workflows);
});

app.post('/api/workflows', authenticate, (req, res) => {
  const { title, status } = req.body;
  const newWorkflow = {
    id: Date.now(),
    title,
    status: status || 'Todo',
    assignedTo: req.user.name
  };
  workflows.push(newWorkflow);
  io.emit('workflow_updated', workflows);
  res.json(newWorkflow);
});

app.put('/api/workflows/:id', authenticate, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const workflowIndex = workflows.findIndex(w => w.id == id);
  if (workflowIndex === -1) return res.status(404).json({ error: 'Not found' });
  
  workflows[workflowIndex].status = status;
  workflows[workflowIndex].assignedTo = req.user.name;
  
  io.emit('workflow_updated', workflows);
  res.json(workflows[workflowIndex]);
});

// --- GOOGLE CLOUD AI SIMULATION ENDPOINTS ---

app.post('/api/ai/summarize', authenticate, (req, res) => {
  // Simulating a call to Google Vertex AI / Gemini for chat summarization
  if (messages.length === 0) {
    return res.json({ summary: "There are no messages to summarize yet." });
  }
  
  const chatContext = messages.map(m => `${m.user}: ${m.text}`).join('\n');
  
  // Simulate AI latency
  setTimeout(() => {
    // Generate a contextual fake summary based on the length
    const summary = `✨ **Vertex AI Summary:** The team has exchanged ${messages.length} messages. Key topics discussed include current project progress and general collaboration. Ensure all tasks are updated in the Kanban board.`;
    
    // Broadcast the AI message to the chat
    const aiMessage = {
      id: Date.now(),
      user: 'Google Vertex AI',
      text: summary,
      time: new Date().toISOString(),
      isAI: true
    };
    messages.push(aiMessage);
    io.emit('new_message', aiMessage);
    
    res.json({ success: true, summary });
  }, 1500);
});

app.post('/api/ai/suggest-task', authenticate, (req, res) => {
  // Simulating Google Cloud AI task assistant
  setTimeout(() => {
    const suggestedTask = {
      id: Date.now(),
      title: 'Review recent codebase changes (AI Suggested)',
      status: 'Todo',
      assignedTo: req.user.name
    };
    workflows.push(suggestedTask);
    io.emit('workflow_updated', workflows);
    
    res.json({ success: true, task: suggestedTask });
  }, 1000);
});

// --- REAL-TIME CHAT / COLLABORATION ---

app.get('/api/messages', authenticate, (req, res) => {
  res.json(messages);
});

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);
  
  // Provide initial state upon request rather than instantly
  socket.on('request_initial_state', () => {
    socket.emit('chat_history', messages);
    socket.emit('workflow_updated', workflows);
  });
  
  socket.on('send_message', (data) => {
    const msg = {
      id: Date.now(),
      user: data.user,
      text: data.text,
      time: new Date().toISOString()
    };
    messages.push(msg);
    io.emit('new_message', msg);
  });
});

const PORT = process.env.PORT || 8080;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend Server running on port ${PORT}`);
});
