import { createContext, useContext, useState, useEffect } from 'react';
import { 
  FileUp, 
  Settings, 
  Database, 
  History, 
  ChevronRight, 
  Plus, 
  Trash2, 
  Save, 
  Download, 
  Upload as UploadIcon,
  Play,
  CheckCircle2,
  XCircle,
  Loader2,
  Table as TableIcon,
  FileText,
  Key
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import yaml from 'js-yaml';
import Markdown from 'react-markdown';

// Utils
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Types
interface User {
  id: string;
  name: string;
  email: string;
  allocatedSpaceBytes: number;
  usedSpaceBytes: number;
  isPaid: boolean;
}

interface OCRConfig {
  id: string;
  name: string;
  taskType: string;
  description: string;
  notice: string;
  schemaJson: string;
}

interface OCREngine {
  id: string;
  name: string;
  type: string;
  baseUrl: string;
  modelName: string;
}

interface OCRTask {
  id: string;
  fileName: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  resultJson?: string;
  created_at: string;
}

// Components
const SidebarItem = ({ icon: Icon, label, active, onClick, disabled }: any) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={cn(
      "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
      active 
        ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" 
        : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-600",
      disabled && "opacity-50 cursor-not-allowed"
    )}
  >
    <Icon className={cn("w-5 h-5 transition-transform duration-200", active ? "scale-110" : "group-hover:scale-110")} />
    <span className="font-medium">{label}</span>
    {active && <ChevronRight className="w-4 h-4 ml-auto opacity-70" />}
  </button>
);

const Card = ({ children, className, title }: any) => (
  <div className={cn("bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden", className)}>
    {title && (
      <div className="px-6 py-4 border-bottom border-slate-100 bg-slate-50/50">
        <h3 className="text-slate-800 font-semibold">{title}</h3>
      </div>
    )}
    <div className="p-6">{children}</div>
  </div>
);

// Views
const UploadView = ({ engines, configs, userId }: any) => {
  const [file, setFile] = useState<File | null>(null);
  const [selectedEngine, setSelectedEngine] = useState('');
  const [selectedConfig, setSelectedConfig] = useState('');
  const [loading, setLoading] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);

  const handleUpload = async () => {
    if (!file || !selectedEngine || !selectedConfig) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('engineId', selectedEngine);
      formData.append('configId', selectedConfig);

      const res = await fetch('/api/ocr/upload', {
        method: 'POST',
        headers: { 'x-user-id': userId },
        body: formData
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || 'Upload failed');
        return;
      }
      const data = await res.json();
      setTaskId(data.taskId);

      // Trigger process
      const processRes = await fetch(`/api/ocr/process/${data.taskId}`, {
        method: 'POST',
        headers: { 'x-user-id': userId }
      });
      const processData = await processRes.json();
      setResult(processData.result);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2" title="Upload Document">
          <div 
            className="border-2 border-dashed border-slate-200 rounded-2xl p-12 text-center hover:border-indigo-400 hover:bg-indigo-50/30 transition-all cursor-pointer group"
            onClick={() => document.getElementById('file-input')?.click()}
          >
            <input 
              type="file" 
              id="file-input" 
              className="hidden" 
              onChange={(e) => setFile(e.target.files?.[0] || null)} 
            />
            <div className="bg-indigo-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
              <UploadIcon className="w-8 h-8 text-indigo-600" />
            </div>
            {file ? (
              <p className="text-indigo-600 font-medium">{file.name}</p>
            ) : (
              <div>
                <p className="text-slate-800 font-semibold text-lg">Click or drag PDF/Image</p>
                <p className="text-slate-500 text-sm mt-1">Supports PNG, JPG, PDF up to 20MB</p>
              </div>
            )}
          </div>
        </Card>

        <Card title="Quick Configuration">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">OCR Engine</label>
              <select 
                className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                value={selectedEngine}
                onChange={(e) => setSelectedEngine(e.target.value)}
              >
                <option value="">Select Engine...</option>
                {engines.map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Config Table</label>
              <select 
                className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                value={selectedConfig}
                onChange={(e) => setSelectedConfig(e.target.value)}
              >
                <option value="">Select Config...</option>
                {configs.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <button
              onClick={handleUpload}
              disabled={!file || !selectedEngine || !selectedConfig || loading}
              className="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold shadow-lg shadow-indigo-200 hover:bg-indigo-700 disabled:opacity-50 disabled:shadow-none transition-all flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
              Start Recognition
            </button>
          </div>
        </Card>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
          >
            <Card title="Recognition Result">
              <pre className="bg-slate-900 text-indigo-300 p-6 rounded-xl overflow-x-auto font-mono text-sm">
                {JSON.stringify(result, null, 2)}
              </pre>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ConfigView = ({ configs, refreshConfigs, userId }: any) => {
  const [editing, setEditing] = useState<any>(null);
  const [fields, setFields] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<'visual' | 'yaml'>('visual');

  const handleAddField = () => {
    setFields([...fields, { 
      cnName: '', 
      enName: '', 
      description: '', 
      example: '', 
      type: 'string', 
      parent: '' 
    }]);
  };

  const saveConfig = async () => {
    try {
      await fetch('/api/configs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({
          ...editing,
          schemaJson: fields
        })
      });
      setEditing(null);
      refreshConfigs();
    } catch (err) {
      console.error(err);
    }
  };

  if (editing) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => setEditing(null)} className="text-slate-500 hover:text-indigo-600">
              Back to List
            </button>
            <h2 className="text-2xl font-bold text-slate-800">New Config Table</h2>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => setViewMode(viewMode === 'visual' ? 'yaml' : 'visual')}
              className="px-4 py-2 text-indigo-600 font-medium hover:bg-indigo-50 rounded-lg transition-all"
            >
              Switch to {viewMode === 'visual' ? 'YAML' : 'Visual'}
            </button>
            <button onClick={saveConfig} className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-semibold shadow-md hover:bg-indigo-700 transition-all flex items-center gap-2">
              <Save className="w-4 h-4" /> Save Config
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <Card className="lg:col-span-1" title="General Info">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Name</label>
                <input 
                  className="w-full px-4 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
                  value={editing.name}
                  onChange={(e) => setEditing({...editing, name: e.target.value})}
                  placeholder="e.g. Invoice v1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Task Type</label>
                <input 
                  className="w-full px-4 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
                  value={editing.taskType}
                  onChange={(e) => setEditing({...editing, taskType: e.target.value})}
                  placeholder="e.g. Invoice Identification"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Description</label>
                <textarea 
                  className="w-full px-4 py-2 rounded-lg border border-slate-200 h-24"
                  value={editing.description}
                  onChange={(e) => setEditing({...editing, description: e.target.value})}
                />
              </div>
            </div>
          </Card>

          <Card className="lg:col-span-3" title="Field Schemas">
            {viewMode === 'visual' ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-left border-b border-slate-200">
                      <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">CN Name</th>
                      <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">EN Name (Camel)</th>
                      <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Type</th>
                      <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Parent</th>
                      <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fields.map((field, idx) => (
                      <tr key={idx} className="hover:bg-indigo-50/20 transition-all">
                        <td className="p-2">
                          <input 
                            className="w-full bg-transparent px-2 py-1 outline-none focus:ring-1 focus:ring-indigo-300 rounded"
                            value={field.cnName}
                            onChange={(e) => {
                              const newFields = [...fields];
                              newFields[idx].cnName = e.target.value;
                              setFields(newFields);
                            }}
                          />
                        </td>
                        <td className="p-2">
                          <input 
                            className="w-full bg-transparent px-2 py-1 outline-none focus:ring-1 focus:ring-indigo-300 rounded font-mono text-sm"
                            value={field.enName}
                            onChange={(e) => {
                              const newFields = [...fields];
                              newFields[idx].enName = e.target.value;
                              setFields(newFields);
                            }}
                          />
                        </td>
                        <td className="p-2">
                          <select 
                            className="w-full bg-transparent p-1 outline-none"
                            value={field.type}
                            onChange={(e) => {
                              const newFields = [...fields];
                              newFields[idx].type = e.target.value;
                              setFields(newFields);
                            }}
                          >
                            <option value="string">String</option>
                            <option value="number">Number</option>
                            <option value="array">Array</option>
                            <option value="object">Object</option>
                          </select>
                        </td>
                        <td className="p-2">
                          <select 
                            className="w-full bg-transparent p-1 outline-none"
                            value={field.parent}
                            onChange={(e) => {
                              const newFields = [...fields];
                              newFields[idx].parent = e.target.value;
                              setFields(newFields);
                            }}
                          >
                            <option value="">Root</option>
                            {fields.filter(f => f.type === 'array' || f.type === 'object').map((f, fidx) => (
                              <option key={fidx} value={f.enName}>{f.enName}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2 text-center">
                          <button onClick={() => setFields(fields.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-600 p-1">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button 
                  onClick={handleAddField}
                  className="mt-6 w-full py-3 border-2 border-dashed border-slate-200 text-slate-500 hover:border-indigo-400 hover:text-indigo-600 rounded-xl transition-all font-medium flex items-center justify-center gap-2"
                >
                  <Plus className="w-5 h-5" /> Add New Field
                </button>
              </div>
            ) : (
              <textarea 
                className="w-full h-96 font-mono text-sm bg-slate-900 text-indigo-300 p-6 rounded-xl"
                value={yaml.dump(fields)}
                readOnly
              />
            )}
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800">Config Tables</h2>
        <button 
          onClick={() => {
            setEditing({ name: '', taskType: 'General', description: '', notice: '', schemaJson: [] });
            setFields([]);
          }}
          className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-semibold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all flex items-center gap-2"
        >
          <Plus className="w-5 h-5" /> New Config
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {configs.map((c: any) => (
          <Card key={c.id} className="hover:border-indigo-200 transition-all cursor-pointer group">
            <div className="flex justify-between items-start mb-4">
              <span className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-xs font-bold uppercase tracking-wider">
                {c.taskType}
              </span>
              <div className="flex gap-2">
                 <Download className="w-4 h-4 text-slate-400 hover:text-indigo-600" />
                 <Trash2 className="w-4 h-4 text-slate-400 hover:text-red-600" />
              </div>
            </div>
            <h4 className="text-lg font-bold text-slate-800 mb-2 truncate group-hover:text-indigo-600 transition-colors uppercase tracking-tight">{c.name}</h4>
            <p className="text-slate-500 text-sm line-clamp-2 mb-4">{c.description || 'No description provided.'}</p>
            <div className="flex items-center gap-2 text-slate-400 text-xs">
              <TableIcon className="w-4 h-4" />
              <span>{JSON.parse(c.schemaJson).length} Fields</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

const EngineView = ({ engines, refreshEngines, userId }: any) => {
  const [adding, setAdding] = useState(false);
  const [newEngine, setNewEngine] = useState<any>({
    name: '', type: 'openai-like', baseUrl: '', apiKey: '', modelName: ''
  });

  const saveEngine = async () => {
    try {
      await fetch('/api/engines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify(newEngine)
      });
      setAdding(false);
      refreshEngines();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800">OCR Engines</h2>
        <button onClick={() => setAdding(true)} className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-semibold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all flex items-center gap-2">
          <Plus className="w-5 h-5" /> Add Engine
        </button>
      </div>

      <AnimatePresence>
        {adding && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
            <Card title="Register New Engine">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input 
                  placeholder="Engine Name (e.g. GPT-4o Vision)"
                  className="w-full px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-indigo-500"
                  value={newEngine.name}
                  onChange={(e) => setNewEngine({...newEngine, name: e.target.value})}
                />
                <select 
                  className="w-full px-4 py-2 border rounded-lg"
                  value={newEngine.type}
                  onChange={(e) => setNewEngine({...newEngine, type: e.target.value})}
                >
                  <option value="openai-like">OpenAI-Like (Vision)</option>
                  <option value="vlm">Other VLM</option>
                  <option value="classic">PaddleOCR / Tesseract (Local)</option>
                </select>
                <input 
                  placeholder="Base URL"
                  className="w-full px-4 py-2 border rounded-lg"
                  value={newEngine.baseUrl}
                  onChange={(e) => setNewEngine({...newEngine, baseUrl: e.target.value})}
                />
                <input 
                  placeholder="API Key"
                  type="password"
                  className="w-full px-4 py-2 border rounded-lg"
                  value={newEngine.apiKey}
                  onChange={(e) => setNewEngine({...newEngine, apiKey: e.target.value})}
                />
                <input 
                  placeholder="Model Name"
                  className="w-full px-4 py-2 border rounded-lg"
                  value={newEngine.modelName}
                  onChange={(e) => setNewEngine({...newEngine, modelName: e.target.value})}
                />
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button onClick={() => setAdding(false)} className="px-6 py-2 text-slate-500 hover:text-slate-800">Cancel</button>
                <button onClick={saveEngine} className="bg-indigo-600 text-white px-8 py-2 rounded-lg font-semibold hover:bg-indigo-700 transition-all">Setup Engine</button>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {engines.map((e: any) => (
          <Card key={e.id} className="hover:shadow-md transition-all">
            <div className="flex items-center gap-4 mb-4">
              <div className="bg-indigo-100 p-3 rounded-lg">
                <Key className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <h4 className="font-bold text-slate-800 uppercase tracking-tight">{e.name}</h4>
                <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">{e.type}</p>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Model:</span>
                <span className="text-slate-700 font-mono">{e.modelName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Status:</span>
                <span className="text-emerald-500 flex items-center gap-1 font-semibold uppercase text-xs">
                  <CheckCircle2 className="w-3 h-3" /> Ready
                </span>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

const AuthView = ({ onAuth }: { onAuth: (user: User) => void }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const body = isLogin ? { email, password } : { email, password, name };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok) {
        onAuth(data);
      } else {
        alert(data.error);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <Card className="w-full max-w-md" title={isLogin ? 'Welcome Back' : 'Create Account'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
              <input 
                required
                className="w-full px-4 py-2 border rounded-lg"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
            <input 
              required
              type="email"
              className="w-full px-4 py-2 border rounded-lg"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input 
              required
              type="password"
              className="w-full px-4 py-2 border rounded-lg"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button 
            disabled={loading}
            className="w-full bg-indigo-600 text-white py-3 rounded-lg font-bold hover:bg-indigo-700 transition-all flex items-center justify-center"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (isLogin ? 'Sign In' : 'Sign Up')}
          </button>
          <p className="text-center text-sm text-slate-500">
            {isLogin ? "Don't have an account?" : "Already have an account?"}
            <button 
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="ml-2 text-indigo-600 font-bold hover:underline"
            >
              {isLogin ? 'Register Now' : 'Login'}
            </button>
          </p>
        </form>
      </Card>
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState('upload');
  const [user, setUser] = useState<User | null>(null);
  const [engines, setEngines] = useState<OCREngine[]>([]);
  const [configs, setConfigs] = useState<OCRConfig[]>([]);
  const [tasks, setTasks] = useState<OCRTask[]>([]);

  const fetchData = async () => {
    if (!user) return;
    try {
      // Refresh user profile for usage stats
      const profileRes = await fetch(`/api/user/profile/${user.id}`);
      if (profileRes.ok) {
        const profileData = await profileRes.json();
        setUser(profileData);
      }

      const headers = { 'x-user-id': user.id };
      
      const [eRes, cRes, tkRes] = await Promise.all([
        fetch('/api/engines', { headers }),
        fetch('/api/configs', { headers }),
        fetch('/api/tasks', { headers })
      ]);

      if (eRes.ok) setEngines(await eRes.json());
      if (cRes.ok) setConfigs(await cRes.json());
      if (tkRes.ok) setTasks(await tkRes.json());
    } catch (err) {
      console.error('Fetch error:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user?.id]);

  const handleUpgrade = async () => {
    if (!user) return;
    try {
      const res = await fetch(`/api/user/upgrade/${user.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ additionalGb: 1 })
      });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (!user) return <AuthView onAuth={setUser} />;

  const usagePercent = Math.min(100, (user.usedSpaceBytes / user.allocatedSpaceBytes) * 100);
  const allocatedGb = (user.allocatedSpaceBytes / (1024 * 1024 * 1024)).toFixed(1);
  const usedMb = (user.usedSpaceBytes / (1024 * 1024)).toFixed(1);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-sans selection:bg-indigo-100 selection:text-indigo-900">
      {/* Sidebar */}
      <aside className="w-72 bg-white border-r border-slate-200 p-6 flex flex-col gap-8 sticky top-0 h-screen">
        <div className="flex items-center gap-3 px-2">
          <div className="bg-indigo-600 w-10 h-10 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
            <ScanText className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-black text-slate-900 tracking-tighter uppercase italic">OmniOCR</h1>
        </div>

        <div className="space-y-6">
           <div className="space-y-1">
             <p className="text-xs font-bold text-slate-400 uppercase tracking-widest px-2 mb-3">Main Menu</p>
             <SidebarItem icon={FileUp} label="Recognition" active={activeTab === 'upload'} onClick={() => setActiveTab('upload')} />
             <SidebarItem icon={TableIcon} label="Config Tables" active={activeTab === 'config'} onClick={() => setActiveTab('config')} />
             <SidebarItem icon={Database} label="OCR Engines" active={activeTab === 'engine'} onClick={() => setActiveTab('engine')} />
             <SidebarItem icon={History} label="Task History" active={activeTab === 'history'} onClick={() => setActiveTab('history')} />
           </div>
        </div>

        <div className="mt-auto p-4 bg-slate-50 rounded-2xl border border-slate-100">
          <div className="flex items-center gap-3 mb-4">
             <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold">
               {user.name.charAt(0).toUpperCase()}
             </div>
             <div className="flex-1 min-w-0">
               <p className="text-sm font-bold text-slate-800 truncate">{user.name}</p>
               <p className="text-xs text-slate-500 truncate">{user.email}</p>
             </div>
          </div>
          <button 
            onClick={() => setUser(null)}
            className="w-full py-2 text-xs font-bold text-red-500 hover:bg-red-50 rounded-lg transition-all uppercase tracking-wider"
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Content */}
      <main className="flex-1 p-10 max-w-7xl mx-auto w-full">
        <header className="mb-10 flex justify-between items-end">
          <div>
            <h2 className="text-3xl font-black text-slate-900 tracking-tight uppercase italic">{activeTab.replace('-', ' ')}</h2>
            <p className="text-slate-500 mt-1 font-medium italic">Omni-channel intelligent document understanding system.</p>
          </div>
          <div className="flex gap-6 items-end">
             <div className="text-right">
               <div className="flex justify-between items-center mb-1 gap-4">
                 <p className="text-xs font-bold text-slate-400 uppercase">Storage Usage</p>
                 <button 
                  onClick={handleUpgrade}
                  className="text-[10px] font-black text-indigo-600 uppercase hover:underline"
                 >
                   Upgrade
                 </button>
               </div>
               <p className="text-sm font-bold text-slate-800">{usedMb}MB / {allocatedGb}GB</p>
               <div className="w-48 h-2 bg-slate-100 rounded-full mt-2 overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${usagePercent}%` }}
                    className={cn("h-full rounded-full transition-all", usagePercent > 90 ? "bg-red-500" : "bg-indigo-500")} 
                  />
               </div>
             </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'upload' && <UploadView engines={engines} configs={configs} userId={user.id} />}
            {activeTab === 'config' && <ConfigView configs={configs} refreshConfigs={fetchData} userId={user.id} />}
            {activeTab === 'engine' && <EngineView engines={engines} refreshEngines={fetchData} userId={user.id} />}
            {activeTab === 'history' && (
              <Card title="Recogntion History">
                 <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="text-left text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100">
                          <th className="pb-4 pt-1">Document</th>
                          <th className="pb-4 pt-1">Time</th>
                          <th className="pb-4 pt-1">Status</th>
                          <th className="pb-4 pt-1">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {tasks.map(t => (
                          <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="py-4">
                               <div className="flex items-center gap-3">
                                  <FileText className="w-5 h-5 text-indigo-500" />
                                  <span className="font-bold text-slate-700">{t.fileName}</span>
                               </div>
                            </td>
                            <td className="py-4 text-slate-500 text-sm">{new Date(t.created_at).toLocaleString()}</td>
                            <td className="py-4">
                               <span className={cn(
                                 "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter italic",
                                 t.status === 'completed' ? "bg-emerald-100 text-emerald-700" : 
                                 t.status === 'failed' ? "bg-red-100 text-red-700" : "bg-indigo-100 text-indigo-700"
                               )}>
                                 {t.status}
                               </span>
                            </td>
                            <td className="py-4">
                              <button className="text-indigo-600 font-bold text-xs uppercase hover:underline">View Results</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                 </div>
              </Card>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

// Missing icon
const ScanText = ({ className }: any) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 12V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1"/><path d="M15 15h.01"/><path d="M15 19h.01"/><path d="M19 15h.01"/><path d="M19 19h.01"/><path d="M2 13v7a2 2 0 0 0 2 2h7"/><path d="M7 15h.01"/><path d="M7 19h.01"/><path d="M11 15h.01"/><path d="M11 19h.01"/></svg>
);
