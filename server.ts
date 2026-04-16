import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import axios from 'axios';
import crypto from 'crypto';

const __dirname = path.resolve();
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DATA_FILE = path.join(__dirname, 'data.json');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Simple JSON Database implementation
interface User {
  id: string;
  name: string;
  email: string;
  passwordEncrypted: string;
  allocatedSpaceBytes: number; // 1GB default
  isPaid: boolean;
  created_at: string;
}

interface DbSchema {
  users: User[];
  ocr_configs: any[];
  ocr_engines: any[];
  ocr_tasks: any[];
}

let dbData: DbSchema = {
  users: [],
  ocr_configs: [],
  ocr_engines: [],
  ocr_tasks: []
};

function loadDb() {
  if (fs.existsSync(DATA_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
      dbData = {
        users: data.users || [],
        ocr_configs: data.ocr_configs || [],
        ocr_engines: data.ocr_engines || [],
        ocr_tasks: data.ocr_tasks || []
      };
    } catch (e) {
      console.error('Failed to load DB, starting fresh');
    }
  }
}

function saveDb() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(dbData, null, 2));
}

loadDb();

// Encryption helpers
const SECRET_KEY = process.env.ENCRYPTION_SECRET || 'ocr-platform-default-secret-32-chars';
function encrypt(text: string) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(SECRET_KEY.padEnd(32).slice(0, 32)), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(text: string) {
  const textParts = text.split(':');
  const iv = Buffer.from(textParts.shift()!, 'hex');
  const encryptedText = Buffer.from(textParts.join(':'), 'hex');
  const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(SECRET_KEY.padEnd(32).slice(0, 32)), iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
}

// Storage helpers
function getDirectorySize(dir: string): number {
  let size = 0;
  if (!fs.existsSync(dir)) return 0;
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stats = fs.statSync(filePath);
    if (stats.isDirectory()) {
      size += getDirectorySize(filePath);
    } else {
      size += stats.size;
    }
  }
  return size;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Storage
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      const userId = req.headers['x-user-id'] as string;
      if (!userId) return cb(new Error('Auth required'), '');
      const userDir = path.join(UPLOADS_DIR, userId);
      if (!fs.existsSync(userDir)) {
        fs.mkdirSync(userDir, { recursive: true });
      }
      cb(null, userDir);
    },
    filename: (req, file, cb) => {
      cb(null, `${Date.now()}-${file.originalname}`);
    }
  });
  const upload = multer({ storage });

  // Auth Routes
  app.post('/api/auth/register', (req, res) => {
    const { name, email, password } = req.body;
    if (dbData.users.find(u => u.email === email)) {
      return res.status(400).json({ error: 'Email exists' });
    }
    const user: User = {
      id: uuidv4(),
      name,
      email,
      passwordEncrypted: encrypt(password),
      allocatedSpaceBytes: 1024 * 1024 * 1024, // 1GB
      isPaid: false,
      created_at: new Date().toISOString()
    };
    dbData.users.push(user);
    saveDb();
    res.json({ id: user.id, name: user.name, email: user.email });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    const user = dbData.users.find(u => u.email === email);
    if (!user || decrypt(user.passwordEncrypted) !== password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    res.json({ id: user.id, name: user.name, email: user.email });
  });

  app.get('/api/user/profile/:id', (req, res) => {
    const user = dbData.users.find(u => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    const usedSpace = getDirectorySize(path.join(UPLOADS_DIR, user.id));
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      allocatedSpaceBytes: user.allocatedSpaceBytes,
      usedSpaceBytes: usedSpace,
      isPaid: user.isPaid
    });
  });

  app.post('/api/user/upgrade/:id', (req, res) => {
    const user = dbData.users.find(u => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    const { additionalGb } = req.body; // Pay per GB
    user.allocatedSpaceBytes += (additionalGb || 1) * 1024 * 1024 * 1024;
    user.isPaid = true;
    saveDb();
    res.json({ status: 'success', allocatedSpaceBytes: user.allocatedSpaceBytes });
  });

  // Data Routes
  app.get('/api/configs', (req, res) => {
    const userId = req.headers['x-user-id'] as string;
    const configs = dbData.ocr_configs.filter(c => c.userId === userId);
    res.json(configs);
  });

  app.post('/api/configs', (req, res) => {
    const userId = req.headers['x-user-id'] as string;
    const { name, taskType, description, notice, schemaJson } = req.body;
    const id = uuidv4();
    dbData.ocr_configs.push({
      id,
      userId,
      name,
      taskType,
      description,
      notice,
      schemaJson: JSON.stringify(schemaJson),
      created_at: new Date().toISOString()
    });
    saveDb();
    res.json({ id });
  });

  app.get('/api/engines', (req, res) => {
    const userId = req.headers['x-user-id'] as string;
    const engines = dbData.ocr_engines.filter(e => e.userId === userId);
    res.json(engines.map(e => ({ ...e, apiKeyEncrypted: '********' })));
  });

  app.post('/api/engines', (req, res) => {
    const userId = req.headers['x-user-id'] as string;
    const { name, type, baseUrl, apiKey, modelName } = req.body;
    const id = uuidv4();
    dbData.ocr_engines.push({
      id,
      userId,
      name,
      type,
      baseUrl,
      apiKeyEncrypted: encrypt(apiKey),
      modelName,
      created_at: new Date().toISOString()
    });
    saveDb();
    res.json({ id });
  });

  app.post('/api/ocr/upload', (req, res, next) => {
    const userId = req.headers['x-user-id'] as string;
    const user = dbData.users.find(u => u.id === userId);
    if (!user) return res.status(401).json({ error: 'Auth required' });

    const usedSpace = getDirectorySize(path.join(UPLOADS_DIR, user.id));
    if (usedSpace >= user.allocatedSpaceBytes) {
      return res.status(403).json({ error: 'Storage quota exceeded. Please upgrade.' });
    }
    next();
  }, upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file' });
    const userId = req.headers['x-user-id'] as string;
    const { engineId, configId } = req.body;

    const taskId = uuidv4();
    dbData.ocr_tasks.push({
      id: taskId,
      userId,
      fileName: req.file.originalname,
      filePath: req.file.path,
      engineId,
      configId,
      status: 'pending',
      created_at: new Date().toISOString()
    });
    saveDb();
    res.json({ taskId });
  });

  app.post('/api/ocr/process/:taskId', async (req, res) => {
    const { taskId } = req.params;
    const taskIdx = dbData.ocr_tasks.findIndex(t => t.id === taskId);
    if (taskIdx === -1) return res.status(404).json({ error: 'Task not found' });

    const task = dbData.ocr_tasks[taskIdx];
    const engine = dbData.ocr_engines.find(e => e.id === task.engineId);
    const config = dbData.ocr_configs.find(c => c.id === task.configId);

    if (!engine) return res.status(400).json({ error: 'Engine not found' });

    try {
      task.status = 'processing';
      saveDb();
      
      const apiKey = decrypt(engine.apiKeyEncrypted);
      const schema = JSON.parse(config.schemaJson);

      const fileBuffer = fs.readFileSync(task.filePath);
      const base64File = fileBuffer.toString('base64');

      let result = { mock: "Result for " + task.fileName, schemaUsed: schema, timestamp: new Date().toISOString() };

      task.status = 'completed';
      task.resultJson = JSON.stringify(result);
      saveDb();

      res.json({ status: 'completed', result });
    } catch (error: any) {
      console.error(error);
      task.status = 'failed';
      saveDb();
      res.status(500).json({ error: error.message });
    }
  });

  app.get('/api/tasks', (req, res) => {
    const userId = req.headers['x-user-id'] as string;
    const tasks = dbData.ocr_tasks
      .filter(t => t.userId === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    res.json(tasks);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
