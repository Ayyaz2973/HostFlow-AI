import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useTranslation } from 'react-i18next';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { atomDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { 
  Sparkles, 
  Copy, 
  Check, 
  Send, 
  Layout, 
  History, 
  Settings, 
  Search,
  MessageSquare,
  FileText,
  MapPin,
  Home,
  User,
  Zap,
  Terminal,
  Eraser,
  Download,
  ShieldCheck,
  Gift,
  CreditCard,
  FileDown,
  Trash2,
  ImageIcon,
  Mountain,
  Tent,
  Palmtree,
  Building,
  TreePine,
  ChevronRight,
  ArrowRight,
  X,
  Globe,
  Mail,
  Share2,
  TrendingUp,
  Languages
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { generateHostContent, generateImageForListing, generateMarketingPlan } from './services/geminiService';
import { Analytics } from '@vercel/analytics/react';

const App = () => {
  const { t, i18n } = useTranslation();
  const [input, setInput] = useState('');
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  const [isContextModalOpen, setIsContextModalOpen] = useState(false);
  const [propertyType, setPropertyType] = useState('Apartment');
  const [location, setLocation] = useState('');
  const [propertyDescription, setPropertyDescription] = useState('');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeNav, setActiveNav] = useState('studio');
  const [outputLanguage, setOutputLanguage] = useState('English');
  const [marketingPlan, setMarketingPlan] = useState<any>(null);
  const [credits, setCredits] = useState(10);
  const [history, setHistory] = useState<any[]>([]);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageStyle, setImageStyle] = useState('Photorealistic');

  const [configStatus, setConfigStatus] = useState({
    geminiConnected: false,
    stripeSecretConnected: false,
    stripePublicConnected: false
  });

  React.useEffect(() => {
    fetch('/api/config-status')
      .then(res => {
        if (!res.ok) throw new Error('API not available');
        return res.json();
      })
      .then(data => setConfigStatus(data))
      .catch(() => {
        // Fallback for deployments like Vercel where the backend API might not exist (Static SPA)
        setConfigStatus({
          geminiConnected: !!import.meta.env.VITE_GEMINI_API_KEY,
          stripeSecretConnected: false, // Backend secrets cannot be detected on client-side
          stripePublicConnected: !!import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
        });
      });
  }, []);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [isSettingsUnlocked, setIsSettingsUnlocked] = useState(false);
  const [settingsPassword, setSettingsPassword] = useState('');
  const [isSettingsPromptOpen, setIsSettingsPromptOpen] = useState(false);

  const PROPERTY_TYPES = [
    { id: 'Apartment', icon: <Home className="w-4 h-4" /> },
    { id: 'House', icon: <Home className="w-4 h-4" /> }, // Keeping Home for others or could use House if available
    { id: 'Cabin', icon: <Mountain className="w-4 h-4" /> },
    { id: 'Yurt', icon: <Tent className="w-4 h-4" /> },
    { id: 'Villa', icon: <Palmtree className="w-4 h-4" /> },
    { id: 'Loft', icon: <Building className="w-4 h-4" /> },
    { id: 'Cottage', icon: <TreePine className="w-4 h-4" /> }
  ];
  const IMAGE_STYLES = ['Photorealistic', 'Cozy/Warm', 'Modern/Sleek', 'Rustic/Natural', 'Luxury/Editorial', 'Twilight/Golden Hour'];

  const handleGenerate = async () => {
    if (!input.trim() || credits <= 0) return;
    setLoading(true);
    if (activeNav !== 'marketing') setOutput('');
    try {
      const markdownDirective = `Use professional Markdown formatting. Use headers (##, ###) for sections, bullet points for lists, and code blocks (json, text) for structured data or templates. IMPORTANT: Generate content in ${outputLanguage}. `;
      const fullPrompt = `${markdownDirective}\nProperty Context:\nProperty Type: ${propertyType}\nLocation: ${location}\nDescription: ${propertyDescription}\n\nTask: ${input}`;
      
      if (activeNav === 'marketing') {
        const plan = await generateMarketingPlan({
          propertyType,
          location,
          vibe: 'Modern', // Defaulting for simplicity or we could add vibe selector
          targetAudience: 'International Travelers',
          keyFeatures: [propertyDescription || 'Luxury listing'],
          language: outputLanguage
        });
        setMarketingPlan(plan);
      } else {
        const data = await generateHostContent(fullPrompt);
        setOutput(data);
      }

      setLastPrompt(input);
      setCredits(prev => Math.max(0, prev - 1));
      setHistory(prev => [{
        id: Date.now().toString(),
        prompt: input,
        output: activeNav === 'marketing' ? 'Marketing Plan Generated' : (output || 'Content Generated'),
        propertyType,
        location,
        propertyDescription,
        timestamp: new Date().toLocaleString()
      }, ...prev]);
    } catch (err) {
      console.error(err);
      setOutput("Error generating content. Please check your connection and API key.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateImage = async () => {
    if (credits <= 0) return;
    setImageLoading(true);
    setGeneratedImage(null);
    try {
      const prompt = `A professional architectural photo of a ${propertyType} in ${location || 'a beautiful location'}. ${propertyDescription || 'Luxury vacation rental'}`;
      const imgUrl = await generateImageForListing(prompt, imageStyle);
      setGeneratedImage(imgUrl);
      setCredits(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error(err);
    } finally {
      setImageLoading(false);
    }
  };

  const handlePlanPurchase = async (plan: any) => {
    if (plan.price === "0") return;
    
    try {
      const res = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planName: plan.title,
          price: plan.price,
          credits: plan.credits.split(' ')[0] // Extract number from "50 Credits/mo"
        })
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error || 'Failed to create checkout session');
      }
    } catch (err) {
      console.error('Payment Error:', err);
      // Fallback to manual credits if Stripe fails/not configured
      setSelectedPlan(plan);
      setIsPaymentModalOpen(true);
    }
  };

  const handleAddCredits = () => {
    setCredits(prev => prev + 50);
    setActiveNav('studio');
  };

  const handleCopy = () => {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const clearInput = () => {
    setInput('');
    setOutput('');
  };

  const handleExportPDF = () => {
    if (!output) return;
    const doc = new jsPDF();
    
    const margin = 20;
    const pageWidth = doc.internal.pageSize.getWidth();
    const contentWidth = pageWidth - (margin * 2);

    // Header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(30, 41, 59); // slate-800
    doc.text("HostFlow AI Output", margin, 25);
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(`Generated: ${new Date().toLocaleString()}`, margin, 32);
    doc.text(`Property: ${propertyType} in ${location || 'Undisclosed Location'}`, margin, 37);

    // Divider
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.line(margin, 42, margin + contentWidth, 42);

    // Content
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85); // slate-700
    
    const splitText = doc.splitTextToSize(output, contentWidth);
    
    // Basic pagination
    let cursorY = 52;
    const pageHeight = doc.internal.pageSize.getHeight();
    
    splitText.forEach((line: string) => {
      if (cursorY > pageHeight - margin) {
        doc.addPage();
        cursorY = margin;
      }
      doc.text(line, margin, cursorY);
      cursorY += 6;
    });

    doc.save(`HostContent_${new Date().getTime()}.pdf`);
  };

  const handleExportMD = () => {
    if (!output) return;
    const blob = new Blob([output], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HostContent_${new Date().getTime()}.md`;
    a.click();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex font-sans selection:bg-cyan-500/30">
      <AnimatePresence>
        {isContextModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-[32px] overflow-hidden shadow-2xl"
            >
              <div className="p-8 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-cyan-500/20 rounded-2xl flex items-center justify-center border border-cyan-500/30 shadow-lg shadow-cyan-500/10">
                    <Home className="w-6 h-6 text-cyan-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold tracking-tight">Property Context</h2>
                    <p className="text-slate-400 text-sm">Define the listing essentials for AI grounding.</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsContextModalOpen(false)}
                  className="p-2 hover:bg-slate-800 rounded-xl transition-colors text-slate-500 hover:text-slate-200"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-8 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                {/* Type Selection */}
                <div className="space-y-4">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block ml-1">What kind of property?</label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {PROPERTY_TYPES.map(type => (
                      <button
                        key={type.id}
                        onClick={() => setPropertyType(type.id)}
                        className={`flex flex-col items-center gap-3 p-4 rounded-2xl border transition-all text-center ${
                          propertyType === type.id 
                            ? 'bg-cyan-500/10 border-cyan-500/50 text-cyan-400 shadow-lg shadow-cyan-500/10' 
                            : 'bg-slate-800/50 border-slate-700/50 text-slate-500 hover:border-slate-600'
                        }`}
                      >
                        <div className={`p-2 rounded-lg transition-colors ${propertyType === type.id ? 'bg-cyan-500/20' : 'bg-slate-900'}`}>
                          {type.icon}
                        </div>
                        <span className="text-xs font-bold uppercase tracking-wider">{type.id}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Location */}
                <div className="space-y-4">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block ml-1">Market / Location</label>
                  <div className="relative group">
                    <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-cyan-400 transition-colors" />
                    <input 
                      type="text" 
                      placeholder="e.g. Palm Springs, California"
                      className="w-full pl-12 pr-4 py-4 bg-slate-800/50 border border-slate-700/50 rounded-2xl focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500/50 outline-none text-base transition-all text-white placeholder:text-slate-600"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  </div>
                </div>

                {/* Deep Context */}
                <div className="space-y-4">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block ml-1">Deep Description (Optional)</label>
                  <textarea 
                    placeholder="e.g. A mid-century modern architectural gem with mountain views, a saltwater pool, and curated vintage furnishing..."
                    className="w-full px-6 py-4 bg-slate-800/50 border border-slate-700/50 rounded-2xl focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500/50 outline-none text-sm transition-all text-white placeholder:text-slate-600 h-32 resize-none leading-relaxed"
                    value={propertyDescription}
                    onChange={(e) => setPropertyDescription(e.target.value)}
                  />
                  <p className="text-[10px] text-slate-500 italic ml-1">Pro Tip: The more details you provide, the better the SEO ranking and listing conversions.</p>
                </div>

                {/* Output Language */}
                <div className="space-y-4 pt-4 border-t border-slate-800">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block ml-1 flex items-center gap-2">
                    <Globe className="w-3 h-3 text-cyan-400" /> AI Output Language
                  </label>
                  <select 
                    className="w-full px-6 py-4 bg-slate-800/50 border border-slate-700/50 rounded-2xl focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500/50 outline-none text-sm text-white appearance-none cursor-pointer"
                    value={outputLanguage}
                    onChange={(e) => setOutputLanguage(e.target.value)}
                  >
                    <option>English</option>
                    <option>Spanish</option>
                    <option>French</option>
                    <option>German</option>
                    <option>Chinese</option>
                    <option>Arabic</option>
                    <option>Urdu</option>
                    <option>Hindi</option>
                    <option>Japanese</option>
                    <option>Korean</option>
                    <option>Portuguese</option>
                    <option>Italian</option>
                    <option>Russian</option>
                    <option>Turkish</option>
                  </select>
                </div>
              </div>

              <div className="p-8 bg-slate-900/80 border-t border-slate-800 flex justify-end gap-4">
                <button 
                  onClick={() => setIsContextModalOpen(false)}
                  className="px-8 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition-all"
                >
                  Close
                </button>
                <button 
                  onClick={() => setIsContextModalOpen(false)}
                  className="px-10 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:shadow-lg hover:shadow-cyan-500/20 text-white font-bold rounded-xl transition-all active:scale-95"
                >
                  Save Context
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isPaymentModalOpen && selectedPlan && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-[32px] overflow-hidden shadow-2xl"
            >
              <div className="p-8 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-green-500/20 rounded-2xl flex items-center justify-center border border-green-500/30">
                    <CreditCard className="w-6 h-6 text-green-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Secure Checkout</h2>
                    <p className="text-slate-400 text-sm">Review your {selectedPlan.title} selection.</p>
                  </div>
                </div>
                <button onClick={() => setIsPaymentModalOpen(false)} className="p-2 hover:bg-slate-800 rounded-xl transition-colors">
                  <X className="w-6 h-6 text-slate-500" />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <div className="bg-slate-950/50 p-6 rounded-2xl border border-slate-800 space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Selected Plan</span>
                    <span className="font-bold">{selectedPlan.title}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Credits Included</span>
                    <span className="font-bold text-cyan-400">{selectedPlan.credits}</span>
                  </div>
                  <div className="pt-4 border-t border-slate-800 flex justify-between items-center">
                    <span className="text-lg font-bold">Total Due</span>
                    <span className="text-2xl font-black text-white">${selectedPlan.price}</span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl flex gap-4">
                    <Zap className="w-6 h-6 text-blue-400 flex-shrink-0" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Owner Note: Payment Architecture</p>
                      <p className="text-[11px] text-blue-300/80 leading-relaxed">
                        To receive *real* money, you must connect a **Stripe** account. 
                        Users will pay you, and you will use those funds to cover the Gemini API costs.
                      </p>
                    </div>
                  </div>
                  
                  <button 
                    onClick={() => {
                      handleAddCredits();
                      setIsPaymentModalOpen(false);
                    }}
                    className="w-full py-4 bg-white text-slate-950 font-bold rounded-2xl hover:bg-slate-200 transition-all flex items-center justify-center gap-2 group"
                  >
                    Simulate Payment with Stripe <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <p className="text-center text-[10px] text-slate-500 italic">
                    Clicking above adds demo credits to your session.
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isSettingsPromptOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl p-8 space-y-6"
            >
              <div className="text-center space-y-2">
                <div className="w-12 h-12 bg-amber-500/20 rounded-2xl flex items-center justify-center border border-amber-500/30 mx-auto">
                  <ShieldCheck className="w-6 h-6 text-amber-400" />
                </div>
                <h2 className="text-xl font-bold">Admin Access</h2>
                <p className="text-slate-400 text-sm">Please enter the admin password to access system settings.</p>
              </div>

              <div className="space-y-4">
                <input 
                  type="password" 
                  placeholder="Enter Password"
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:ring-2 focus:ring-cyan-500/20 outline-none transition-all text-center"
                  value={settingsPassword}
                  onChange={(e) => setSettingsPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (settingsPassword === 'Haider_1973') {
                        setIsSettingsUnlocked(true);
                        setIsSettingsPromptOpen(false);
                        setActiveNav('settings');
                      } else {
                        alert('Incorrect password');
                      }
                    }
                  }}
                />
                <div className="flex gap-2">
                  <button 
                    onClick={() => setIsSettingsPromptOpen(false)}
                    className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={() => {
                      if (settingsPassword === 'Haider_1973') {
                        setIsSettingsUnlocked(true);
                        setIsSettingsPromptOpen(false);
                        setActiveNav('settings');
                      } else {
                        alert('Incorrect password');
                      }
                    }}
                    className="flex-1 py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-xl transition-all"
                  >
                    Unlock
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sidebar - Pro Navigation */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 p-6 hidden lg:flex flex-col gap-8 transition-all duration-300">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-cyan-400 to-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
            HostFlow AI
          </h1>
        </div>

        <div className="px-2">
           <label className="text-[9px] font-black text-slate-600 uppercase tracking-widest block mb-2">App Language</label>
           <div className="flex gap-2 p-1 bg-slate-950 rounded-lg border border-slate-800">
             <button 
              onClick={() => i18n.changeLanguage('en')}
              className={`flex-1 py-1 text-[10px] font-bold rounded ${i18n.language === 'en' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-500'}`}
             >
               EN
             </button>
             <button 
              onClick={() => i18n.changeLanguage('es')}
              className={`flex-1 py-1 text-[10px] font-bold rounded ${i18n.language === 'es' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-500'}`}
             >
               ES
             </button>
           </div>
        </div>

        <nav className="flex-1 space-y-1">
          <NavButton 
            active={activeNav === 'studio'} 
            onClick={() => setActiveNav('studio')}
            icon={<Layout className="w-4 h-4" />}
            label={t('generate_listing')}
          />
          <NavButton 
            active={activeNav === 'marketing'} 
            onClick={() => { setActiveNav('marketing'); setInput('Generate a complete international marketing strategy and outreach email for my listing.'); }}
            icon={<TrendingUp className="w-4 h-4" />}
            label={t('marketing')}
          />
          <NavButton 
            active={activeNav === 'history'} 
            onClick={() => setActiveNav('history')}
            icon={<History className="w-4 h-4" />}
            label="History"
          />
          <NavButton 
            active={activeNav === 'pricing'} 
            onClick={() => setActiveNav('pricing')}
            icon={<CreditCard className="w-4 h-4" />}
            label="Pricing"
          />
          <NavButton 
            active={activeNav === 'settings'} 
            onClick={() => {
              if (isSettingsUnlocked) {
                setActiveNav('settings');
              } else {
                setIsSettingsPromptOpen(true);
              }
            }}
            icon={<Settings className="w-4 h-4" />}
            label="Settings"
          />
        </nav>

        <div className="space-y-4">
          {/* Credit Display */}
          <div className="p-4 bg-slate-950/50 border border-slate-800 rounded-2xl space-y-3">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-widest">
              <span>Credits</span>
              <span className="text-cyan-400">{credits}/20</span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: '100%' }}
                animate={{ width: `${(credits / 20) * 100}%` }}
                className="h-full bg-cyan-500"
              />
            </div>
            <button 
              onClick={() => setActiveNav('pricing')}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-colors flex items-center justify-center gap-2"
            >
              <Zap className="w-3 h-3 text-cyan-400" /> Upgrade Pro
            </button>
          </div>

          <div className="p-4 bg-slate-800/40 border border-slate-700/50 rounded-xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 uppercase tracking-widest">
              <MessageSquare className="w-3 h-3" /> Quick Prompts
            </div>
            <div className="space-y-1">
              <QuickLink label="Guest Greeting" onClick={() => { setInput("Write a warm, professional welcome message for a new guest arriving today at mid-afternoon."); setActiveNav('studio'); }} />
              <QuickLink label="House Rules" onClick={() => { setInput("Draft a friendly but firm list of house rules for a luxury apartment, focusing on quiet hours and no parties."); setActiveNav('studio'); }} />
              <QuickLink label="Check-out Guide" onClick={() => { setInput("Create a clear check-out checklist for guests including key drop-off, trash disposal, and lock-up instructions."); setActiveNav('studio'); }} />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col relative overflow-hidden h-screen">
        {/* Background Decorative Glow */}
        <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-blue-600/10 blur-[120px] rounded-full -z-10 animate-pulse" />
        <div className="absolute bottom-[-10%] left-[-5%] w-[400px] h-[400px] bg-cyan-600/5 blur-[100px] rounded-full -z-10" />
        
        <header className="px-8 py-4 border-b border-slate-800/50 flex items-center justify-between backdrop-blur-md sticky top-0 z-10 w-full bg-slate-950/80">
          <div className="flex items-center gap-4">
            <div className="lg:hidden w-8 h-8 bg-gradient-to-br from-cyan-400 to-blue-600 rounded flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">AI Content Studio</h2>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-widest font-mono">Gemini Pro 1.5 Active</span>
              </div>
            </div>
          </div>

          {/* NEW: Services & SEO Keywords Display */}
          <div className="hidden lg:flex items-center gap-6 px-6 py-2 bg-slate-900/30 rounded-full border border-slate-800">
            <div className="flex flex-col border-r border-slate-800 pr-4">
              <span className="text-[9px] text-slate-500 uppercase font-black tracking-tighter">Current Focus</span>
              <span className="text-xs text-cyan-400 font-bold">SEO Optimized Scripts</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] text-slate-500 uppercase font-black tracking-tighter">Target Keywords</span>
              <span className="text-xs text-slate-300 font-medium">Rental SEO, Guest Experience, Booking Conversion</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center bg-slate-800 border border-slate-700 rounded-xl overflow-hidden shadow-lg">
              <button 
                onClick={handleExportPDF}
                disabled={!output}
                className="flex items-center gap-2 px-4 py-2 hover:bg-slate-700 text-slate-200 text-[10px] font-black transition uppercase tracking-widest border-r border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                PDF
              </button>
              <button 
                onClick={handleExportMD}
                disabled={!output}
                className="flex items-center gap-2 px-4 py-2 hover:bg-slate-700 text-slate-200 text-[10px] font-black transition uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FileDown className="w-3.5 h-3.5 text-blue-400" />
                MD
              </button>
            </div>
            <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center font-bold text-xs border-2 border-slate-800 shadow-lg shadow-purple-500/10">
              YP
            </div>
          </div>
        </header>

        <section className="flex-1 p-4 lg:p-8 overflow-y-auto w-full max-w-7xl mx-auto space-y-8">
          {/* Service Capability Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { 
                title: 'SEO Listing Content', 
                desc: 'Optimized for Airbnb & VRBO ranking algorithms.', 
                icon: '📈',
                prompt: "Provide a world-class, SEO-optimized property listing for a luxury vacation rental. Include a catchy title, a detailed description highlighting unique features, and a section for amenities. Focus on high-conversion keywords for travel search engines."
              },
              { 
                title: 'Technical Guidebooks', 
                desc: 'Detailed smart-home & appliance documentation.', 
                icon: '⚙️',
                prompt: "Create a technical 'How-To' guide for guests. Explain how to operate the smart thermostat, the high-end espresso machine, and the home theater system. Use clear, numbered steps and a helpful tone."
              },
              { 
                title: 'Social Marketing', 
                desc: 'Viral captions and high-conversion digital flyers.', 
                icon: '📱',
                prompt: "Write 3 different social media posts for an Instagram campaign (Seasonal, Last-Minute Deal, and User-Generated Content Style). Include relevant hashtags and a compelling Call-to-Action for booking."
              }
            ].map((service, i) => (
              <motion.div 
                key={i} 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                onClick={() => {
                  setInput(service.prompt);
                  setActiveNav('studio');
                }}
                className="p-4 bg-slate-900/40 border border-slate-800 rounded-2xl hover:border-cyan-500/50 transition-all group hover:bg-slate-900/60 cursor-pointer active:scale-95"
              >
                <div className="text-2xl mb-2">{service.icon}</div>
                <h3 className="font-bold text-slate-200 group-hover:text-cyan-400 transition text-sm">{service.title}</h3>
                <p className="text-[11px] text-slate-500 font-medium leading-relaxed">{service.desc}</p>
              </motion.div>
            ))}
          </div>

          {activeNav === 'studio' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full min-h-[500px]">
              {/* Input Column */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                
                {/* Property Context Section */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                      <Home className="w-3 h-3 text-cyan-500" /> Property Context
                    </label>
                    <button 
                      onClick={() => setIsContextModalOpen(true)}
                      className="text-[10px] font-bold text-cyan-400 uppercase tracking-widest hover:text-cyan-300 transition-colors"
                    >
                      Edit
                    </button>
                  </div>
                  
                  <div 
                    onClick={() => setIsContextModalOpen(true)}
                    className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl hover:border-slate-700 cursor-pointer active:scale-[0.99] transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Type & Location</div>
                        <div className="text-sm font-bold text-slate-200 flex items-center gap-2">
                          <span className="px-2 py-0.5 bg-cyan-500/10 text-cyan-400 rounded border border-cyan-500/20 text-[9px]">{propertyType}</span>
                          <span className="text-slate-400 truncate max-w-[120px]">{location || 'Set Location'}</span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-cyan-400 transition-colors" />
                    </div>

                    {propertyDescription && (
                      <div className="pt-3 border-t border-slate-800/50">
                        <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Description</div>
                        <p className="text-xs text-slate-400 line-clamp-2 italic leading-relaxed">"{propertyDescription}"</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col flex-1 gap-2">
                  <div className="flex items-center justify-between px-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                      <Terminal className="w-3 h-3 text-cyan-500" /> AI Instruction
                    </label>
                    <button 
                      onClick={clearInput}
                      className="text-[10px] text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-1"
                    >
                      <Eraser className="w-3 h-3" /> Clear
                    </button>
                  </div>
                  <div className="relative flex-1 group">
                    <textarea 
                      className="w-full h-full min-h-[300px] p-6 bg-slate-900/50 border border-slate-800 rounded-2xl focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 outline-none transition-all resize-none font-sans text-lg placeholder:text-slate-700 shadow-xl group-hover:border-slate-700"
                      placeholder="Tell the AI what to write..."
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                    />
                    <div className="absolute bottom-4 right-6 flex items-center gap-2 px-2 py-1 bg-slate-950/50 rounded-md border border-slate-800/50 backdrop-blur-sm">
                      <div className={`w-1.5 h-1.5 rounded-full ${input.length > 1800 ? 'bg-orange-500 animate-pulse' : 'bg-slate-700'}`} />
                      <span className={`text-[10px] font-bold font-mono tracking-tighter ${input.length > 1800 ? 'text-orange-400' : 'text-slate-500'}`}>
                        {input.length.toLocaleString()} / 2,000
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  {lastPrompt && (
                    <button 
                      onClick={() => setInput(lastPrompt)}
                      className="px-6 py-5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-2xl font-bold transition-all active:scale-[0.98] flex items-center justify-center gap-2 group"
                      title="Restore last used prompt"
                    >
                      <History className="w-5 h-5 group-hover:rotate-[-45deg] transition-transform" />
                    </button>
                  )}
                  <button 
                    onClick={handleGenerate}
                    disabled={loading || !input.trim() || credits <= 0}
                    className="flex-1 py-5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:from-slate-800 disabled:to-slate-800 text-white rounded-2xl font-bold shadow-2xl shadow-cyan-500/20 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-3 text-base"
                  >
                  {loading ? (
                    <>
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      >
                        <Sparkles className="w-5 h-5 text-white/80" />
                      </motion.div>
                      Processing...
                    </>
                  ) : credits <= 0 ? (
                    <>
                      <CreditCard className="w-5 h-5 text-slate-500" />
                      Upgrade to Continue
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      Execute (1 Credit)
                    </>
                  )}
                  </button>
                </div>
              </div>

              {/* Output Column */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                <div className="flex flex-col flex-1 gap-2">
                  <div className="flex items-center justify-between px-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                      <Sparkles className="w-3 h-3 text-blue-500" /> Intelligence Output
                    </label>
                    {output && (
                      <button 
                        onClick={handleCopy}
                        className="flex items-center gap-2 px-3 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-xs font-medium transition-all"
                      >
                        {copied ? <Check className="w-3 h-3 text-cyan-400" /> : <Copy className="w-3 h-3" />}
                        {copied ? 'Copied!' : 'Copy'}
                      </button>
                    )}
                  </div>
                  
                  <div className="relative flex-1 bg-slate-900/30 border border-slate-800/80 rounded-2xl backdrop-blur-xl overflow-hidden shadow-inner flex flex-col">
                    {!output && !loading ? (
                      <div className="flex-1 flex flex-col items-center justify-center text-slate-600 p-12 text-center">
                        <div className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center mb-4 border border-slate-800">
                          <MessageSquare className="w-8 h-8 opacity-20" />
                        </div>
                        <p className="text-sm font-medium">Ready to assist.</p>
                        <p className="text-xs opacity-60 mt-1 max-w-[200px]">Enter a prompt to generate world-class host content.</p>
                      </div>
                    ) : (
                      <div className="flex-1 p-8 overflow-y-auto">
                        <AnimatePresence mode="wait">
                          {loading ? (
                            <motion.div 
                              key="loading"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="space-y-4"
                            >
                              <div className="h-4 bg-slate-800 rounded-full w-3/4 animate-pulse" />
                              <div className="h-4 bg-slate-800 rounded-full w-full animate-pulse delay-75" />
                              <div className="h-4 bg-slate-800 rounded-full w-5/6 animate-pulse delay-150" />
                              <div className="h-4 bg-slate-800 rounded-full w-2/3 animate-pulse delay-200" />
                            </motion.div>
                          ) : (
                            <motion.div
                              key="output"
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="prose prose-invert max-w-none"
                            >
                              <div className="markdown-body font-sans text-base leading-relaxed text-slate-200">
                                <ReactMarkdown 
                                  remarkPlugins={[remarkGfm]}
                                  components={{
                                    code({node, inline, className, children, ...props}: any) {
                                      const match = /language-(\w+)/.exec(className || '');
                                      return !inline && match ? (
                                        <SyntaxHighlighter
                                          style={atomDark}
                                          language={match[1]}
                                          PreTag="div"
                                          className="rounded-xl border border-slate-700 my-4"
                                          {...props}
                                        >
                                          {String(children).replace(/\n$/, '')}
                                        </SyntaxHighlighter>
                                      ) : (
                                        <code className={`${className} bg-slate-800 px-1.5 py-0.5 rounded text-cyan-400 font-mono text-sm`} {...props}>
                                          {children}
                                        </code>
                                      );
                                    },
                                    ul({ children }) {
                                      return <ul className="list-disc pl-6 space-y-2 my-4 text-slate-300">{children}</ul>;
                                    },
                                    ol({ children }) {
                                      return <ol className="list-decimal pl-6 space-y-2 my-4 text-slate-300">{children}</ol>;
                                    },
                                    li({ children }) {
                                      return <li>{children}</li>;
                                    },
                                    h1({ children }) {
                                      return <h1 className="text-2xl font-bold text-white mt-8 mb-4 border-b border-slate-800 pb-2">{children}</h1>;
                                    },
                                    h2({ children }) {
                                      return <h2 className="text-xl font-bold text-slate-100 mt-6 mb-3">{children}</h2>;
                                    },
                                    h3({ children }) {
                                      return <h3 className="text-lg font-bold text-slate-200 mt-4 mb-2">{children}</h3>;
                                    },
                                    p({ children }) {
                                      return <p className="mb-4 leading-relaxed text-slate-300">{children}</p>;
                                    },
                                    blockquote({ children }) {
                                      return <blockquote className="border-l-4 border-cyan-500 pl-4 py-1 italic text-slate-400 bg-slate-900/50 rounded-r-lg my-4">{children}</blockquote>;
                                    },
                                    table({ children }) {
                                      return (
                                        <div className="overflow-x-auto my-6 rounded-xl border border-slate-800">
                                          <table className="w-full text-sm text-left">{children}</table>
                                        </div>
                                      );
                                    },
                                    thead({ children }) {
                                      return <thead className="bg-slate-800/50 text-slate-200 font-bold">{children}</thead>;
                                    },
                                    th({ children }) {
                                      return <th className="px-4 py-3 border-b border-slate-800 tracking-wider uppercase text-[10px]">{children}</th>;
                                    },
                                    td({ children }) {
                                      return <td className="px-4 py-3 border-b border-slate-800 text-slate-300">{children}</td>;
                                    }
                                  }}
                                >
                                  {output}
                                </ReactMarkdown>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                  </div>
                </div>

                {/* Visual Generation Section */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between px-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                      <ImageIcon className="w-3 h-3 text-indigo-500" /> Visual Studio
                    </label>
                  </div>
                  
                  <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 space-y-6 shadow-xl">
                    <div className="flex flex-wrap gap-2">
                      {IMAGE_STYLES.map(style => (
                        <button
                          key={style}
                          onClick={() => setImageStyle(style)}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border ${
                            imageStyle === style 
                              ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30' 
                              : 'bg-slate-950 text-slate-500 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          {style}
                        </button>
                      ))}
                    </div>

                    <div className="relative aspect-video bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center group">
                      {imageLoading ? (
                        <div className="flex flex-col items-center gap-3">
                          <motion.div 
                            animate={{ rotate: 360 }}
                            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                          >
                            <Sparkles className="w-8 h-8 text-indigo-400" />
                          </motion.div>
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest animate-pulse">Rendering Vibe...</span>
                        </div>
                      ) : generatedImage ? (
                        <>
                          <img 
                            src={generatedImage} 
                            alt="Generated host visual" 
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                             <a 
                               href={generatedImage} 
                               download={`host_visual_${Date.now()}.png`}
                               className="px-4 py-2 bg-white text-slate-950 font-bold rounded-lg text-xs flex items-center gap-2"
                             >
                               <Download className="w-4 h-4" /> Save Visual
                             </a>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center gap-3 text-slate-700">
                          <ImageIcon className="w-12 h-12 opacity-20" />
                          <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">No Visual Generated</p>
                        </div>
                      )}
                    </div>

                    <button 
                      onClick={handleGenerateImage}
                      disabled={imageLoading || credits <= 0}
                      className="w-full py-4 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 text-sm border border-slate-700"
                    >
                      {imageLoading ? "Generating..." : "Generate Hero Visual (1 Credit)"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : activeNav === 'marketing' ? (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8 h-full"
            >
              <div className="p-8 bg-slate-900/50 border border-slate-800 rounded-[32px] space-y-8 flex flex-col h-full overflow-hidden">
                <div className="flex items-center justify-between">
                   <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-cyan-500/20 rounded-2xl flex items-center justify-center border border-cyan-500/30 shadow-lg shadow-cyan-500/10">
                        <TrendingUp className="w-6 h-6 text-cyan-400" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold tracking-tight">International Growth Engine</h3>
                        <p className="text-slate-400 text-xs">AI-powered strategy to attract overseas travelers.</p>
                      </div>
                   </div>
                   <button 
                      onClick={handleGenerate}
                      disabled={loading || credits <= 0}
                      className="px-8 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-xl transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
                   >
                     {loading ? "Analyzing..." : "Generate Strategy (1 Credit)"}
                   </button>
                </div>

                {!marketingPlan && !loading ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-slate-600 gap-4">
                    <div className="p-6 bg-slate-950 rounded-3xl border border-slate-800 shadow-xl">
                       <TrendingUp className="w-12 h-12 opacity-20" />
                    </div>
                    <div className="text-center">
                       <p className="font-bold text-slate-300">Strategy Engine Ready</p>
                       <p className="max-w-sm text-sm mt-2">Click generate to receive a custom marketing funnel, re-engagement email, and international growth tips.</p>
                    </div>
                  </div>
                ) : loading ? (
                  <div className="flex-1 space-y-6 overflow-y-auto pr-4 custom-scrollbar p-4">
                     <div className="h-8 bg-slate-800 rounded-lg w-1/3 animate-pulse" />
                     <div className="h-32 bg-slate-800 rounded-2xl w-full animate-pulse" />
                     <div className="h-8 bg-slate-800 rounded-lg w-1/4 animate-pulse pt-8" />
                     <div className="h-48 bg-slate-800 rounded-2xl w-full animate-pulse" />
                  </div>
                ) : (
                  <div className="flex-1 space-y-8 overflow-y-auto pr-4 custom-scrollbar p-2">
                    <section className="space-y-4">
                       <h4 className="text-sm font-bold text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                          <Share2 className="w-4 h-4 text-cyan-400" /> Platform Multiplier
                       </h4>
                       <div className="flex gap-2 flex-wrap">
                          {marketingPlan?.channels?.map((ch: string) => (
                            <span key={ch} className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs font-bold text-slate-200">{ch}</span>
                          ))}
                       </div>
                    </section>

                    <section className="space-y-4">
                       <h4 className="text-sm font-bold text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                          <Layout className="w-4 h-4 text-blue-400" /> Core Strategy
                       </h4>
                       <div className="p-6 bg-slate-950 border border-slate-800 rounded-2xl prose prose-invert max-w-none text-slate-300 leading-relaxed italic">
                         {marketingPlan?.strategy}
                       </div>
                    </section>

                    <section className="space-y-4">
                       <h4 className="text-sm font-bold text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                          <Mail className="w-4 h-4 text-emerald-400" /> Re-Engagement Newsletter
                       </h4>
                       <div className="relative group">
                          <pre className="p-8 bg-slate-950 border border-slate-800 rounded-2xl text-slate-200 font-mono text-xs whitespace-pre-wrap leading-relaxed">
                            {marketingPlan?.newsletter}
                          </pre>
                          <button 
                            onClick={() => {
                              navigator.clipboard.writeText(marketingPlan?.newsletter);
                              setCopied(true);
                              setTimeout(() => setCopied(false), 2000);
                            }}
                            className="absolute top-4 right-4 p-2 bg-slate-800 hover:bg-slate-700 rounded-lg transition-all"
                          >
                            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                          </button>
                       </div>
                    </section>

                    <div className="p-6 bg-cyan-500/10 border border-cyan-500/20 rounded-2xl flex gap-6 items-center">
                       <Zap className="w-8 h-8 text-cyan-400 flex-shrink-0" />
                       <div>
                          <p className="text-xs font-bold text-cyan-200 uppercase tracking-widest mb-1">International Growth Tip</p>
                          <p className="text-sm text-cyan-100 italic leading-relaxed">{marketingPlan?.growthTip}</p>
                       </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ) : activeNav === 'pricing' ? (
            <motion.div 
              initial={{ opacity: 0, y: 20 }} 
              animate={{ opacity: 1, y: 0 }}
              className="space-y-12 py-10"
            >
              <div className="text-center space-y-4">
                <h3 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-white to-slate-500 bg-clip-text text-transparent">Scale your hosting empire.</h3>
                <p className="text-slate-400 max-w-xl mx-auto">Choose the plan that fits your property portfolio. From single studios to global hotel chains.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
                <PricingCard 
                  title="Essentials" 
                  price="0" 
                  credits="10 Credits/mo" 
                  features={['Standard Model Access', 'Community Support', 'Web Access Only']} 
                  buttonText="Current Plan"
                  active={false}
                  onClick={() => {}}
                />
                <PricingCard 
                  title="Professional" 
                  price="29" 
                  credits="50 Credits/mo" 
                  features={['Pro Model Access (1.5 Pro)', 'Priority Generation', 'History Export (PDF/MD)', 'SEO Optimization Tools']} 
                  buttonText="Upgrade Now"
                  active={true}
                  onClick={() => handlePlanPurchase({ title: 'Professional', price: '29', credits: '50' })}
                />
                <PricingCard 
                  title="Agency" 
                  price="99" 
                  credits="250 Credits/mo" 
                  features={['All Pro Features', 'Team Collaboration', 'API Access', 'Custom Brand Voices']} 
                  buttonText="Upgrade Now"
                  active={false}
                  onClick={() => handlePlanPurchase({ title: 'Agency', price: '99', credits: '250' })}
                />
              </div>

              {/* Owner Intelligence Section */}
              <div className="max-w-4xl mx-auto p-1 bg-gradient-to-r from-cyan-500/20 to-blue-500/20 rounded-[32px]">
                <div className="p-8 bg-slate-950/90 rounded-[28px] border border-white/5 space-y-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center border border-white/10">
                      <Zap className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h4 className="font-bold text-lg">App Owner Insight: Money & APIs</h4>
                      <p className="text-slate-500 text-xs uppercase tracking-widest font-black">Business Strategy Guide</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
                         <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" /> Receiving Payouts
                      </div>
                      <ul className="text-[11px] text-slate-400 space-y-2 leading-relaxed">
                        <li>• <strong>Step 1:</strong> Add your key to <code>STRIPE_SECRET_KEY</code> in settings.</li>
                        <li>• <strong>Step 2:</strong> Link your personal bank account in your Stripe Dashboard.</li>
                        <li>• <strong>Step 3:</strong> Once users pay, money appears in Stripe and transfers to your bank automatically.</li>
                      </ul>
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-blue-400 font-bold text-sm">
                         <div className="w-1.5 h-1.5 rounded-full bg-blue-400" /> API Key Expenses
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                         You pay Google via <code>GEMINI_API_KEY</code>. As the user generates content, your key is billed. 
                         The revenue from Stripe covers these costs plus your profit.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-8 glass rounded-3xl max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-cyan-500/20 rounded-2xl flex items-center justify-center border border-cyan-500/30">
                    <History className="w-6 h-6 text-cyan-400" />
                  </div>
                  <div>
                    <h4 className="font-bold text-lg">Daily Top-up</h4>
                    <p className="text-slate-400 text-sm">Grab extra credits for a massive campaign.</p>
                  </div>
                </div>
                <button 
                  onClick={() => handlePlanPurchase({ title: 'Credit Bundle', price: '9.99', credits: '50' })}
                  className="px-6 py-3 bg-white text-slate-950 font-bold rounded-xl hover:bg-slate-200 transition-colors shadow-xl shadow-white/5"
                >
                  Buy 50 Credits ($9.99)
                </button>
              </div>
            </motion.div>
          ) : activeNav === 'settings' ? (
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-3xl mx-auto glass p-10 rounded-3xl space-y-10"
            >
              <div className="space-y-2">
                <h3 className="text-2xl font-bold tracking-tight">Application Settings</h3>
                <p className="text-slate-400 text-sm">Configure your workspace environment and model preferences.</p>
              </div>

              <div className="space-y-8">
                {/* API Key Mapping */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center border border-slate-700">
                      <Zap className="w-4 h-4 text-cyan-400" />
                    </div>
                    <label className="text-sm font-bold text-slate-200 uppercase tracking-widest">Gemini API Configuration</label>
                  </div>
                  <div className="p-6 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-4">
                    <p className="text-[10px] text-slate-500 leading-relaxed italic">
                      Note: Static deployments (like Vercel) require <strong>VITE_</strong> prefixed keys for client-side use. 
                      You must <strong>redeploy</strong> after updating your environment variables.
                    </p>
                    <div className="flex items-center gap-4">
                      <div className="flex-1 px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-400 font-mono text-[10px] overflow-hidden text-ellipsis">
                        {configStatus.geminiConnected ? '****************************************' : 'VITE_GEMINI_API_KEY NOT DETECTED'}
                      </div>
                      <div className={`px-3 py-1.5 border rounded text-[10px] font-bold uppercase tracking-widest ${
                        configStatus.geminiConnected 
                          ? 'bg-green-500/10 text-green-400 border-green-500/20' 
                          : 'bg-red-500/10 text-red-400 border-red-500/20'
                      }`}>
                        {configStatus.geminiConnected ? 'Connected' : 'Missing'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Stripe Config */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center border border-slate-700">
                      <CreditCard className="w-4 h-4 text-purple-400" />
                    </div>
                    <label className="text-sm font-bold text-slate-200 uppercase tracking-widest">Stripe Gateway Status</label>
                  </div>
                  <div className="p-6 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-4">
                    <p className="text-[10px] text-slate-500 italic">
                      Backend keys (Secret) are only detectable on full-stack deployments. Use <strong>VITE_STRIPE_PUBLISHABLE_KEY</strong> for client-side payments.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Secret Key (Backend)</div>
                        <div className={`flex items-center justify-between px-4 py-2 rounded-lg border text-[10px] font-medium ${
                          configStatus.stripeSecretConnected ? 'bg-green-500/5 border-green-500/20 text-green-400' : 'bg-red-500/5 border-red-500/20 text-red-400'
                        }`}>
                          <span>{configStatus.stripeSecretConnected ? 'Connected' : 'Missing'}</span>
                          {configStatus.stripeSecretConnected ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Publishable Key (Client)</div>
                        <div className={`flex items-center justify-between px-4 py-2 rounded-lg border text-[10px] font-medium ${
                          configStatus.stripePublicConnected ? 'bg-green-500/5 border-green-500/20 text-green-400' : 'bg-red-500/5 border-red-500/20 text-red-400'
                        }`}>
                          <span>{configStatus.stripePublicConnected ? 'Connected' : 'Missing'}</span>
                          {configStatus.stripePublicConnected ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Model Prefs */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center border border-slate-700">
                      <Settings className="w-4 h-4 text-blue-400" />
                    </div>
                    <label className="text-sm font-bold text-slate-200 uppercase tracking-widest">Generation Parameters</label>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-5 bg-slate-800/30 border border-slate-700/50 rounded-2xl space-y-2">
                      <div className="text-[10px] text-slate-500 font-bold uppercase">Default Model</div>
                      <div className="text-sm text-slate-200">Gemini 1.5 Pro (Optimized)</div>
                    </div>
                    <div className="p-5 bg-slate-800/30 border border-slate-700/50 rounded-2xl space-y-2">
                      <div className="text-[10px] text-slate-500 font-bold uppercase">Creativity Level</div>
                      <div className="text-sm text-slate-200">Balanced (Recommended)</div>
                    </div>
                  </div>
                </div>

                {/* Theme Stats */}
                <div className="pt-6 border-t border-slate-800/50 flex flex-wrap gap-4">
                  <div className="px-4 py-2 bg-blue-500/5 border border-blue-500/10 rounded-xl text-xs text-blue-400 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-400" /> 
                    Theme: Deep Space (Default)
                  </div>
                  <div className="px-4 py-2 bg-purple-500/5 border border-purple-500/10 rounded-xl text-xs text-purple-400 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-purple-400" /> 
                    Font: Outfit Premium
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <button 
                  onClick={() => setActiveNav('studio')}
                  className="px-8 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold rounded-xl shadow-lg transition-transform active:scale-95"
                >
                  Save & Apply Changes
                </button>
              </div>
            </motion.div>
          ) : activeNav === 'history' ? (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-6 py-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold tracking-tight">Generation History</h3>
                  <p className="text-slate-400 text-sm">Review and restore your previous AI creations.</p>
                </div>
                <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest bg-slate-900 px-3 py-1 rounded-full border border-slate-800">
                  {history.length} Saved Records
                </div>
              </div>

              {history.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-600 space-y-4">
                  <div className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center border border-slate-800">
                    <History className="w-8 h-8 opacity-20" />
                  </div>
                  <p>No history records found yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {history.map((item) => (
                    <motion.div 
                      key={item.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="p-6 bg-slate-900/40 border border-slate-800 rounded-2xl hover:border-slate-700 transition-all group"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 space-y-3">
                          <div className="flex items-center gap-3">
                            <span className="px-2 py-0.5 bg-cyan-500/10 text-cyan-400 text-[9px] font-black uppercase rounded border border-cyan-500/20">
                              {item.propertyType}
                            </span>
                            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-1">
                              <MapPin className="w-3 h-3" /> {item.location || 'Global'}
                            </span>
                            <span className="text-[10px] text-slate-600 font-mono">
                              {item.timestamp}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-200 line-clamp-1">{item.prompt}</h4>
                          <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed italic">
                            "{item.output.substring(0, 150)}..."
                          </p>
                        </div>
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => {
                              setInput(item.prompt);
                              setOutput(item.output);
                              setPropertyType(item.propertyType);
                              setLocation(item.location);
                              setPropertyDescription(item.propertyDescription || '');
                              setActiveNav('studio');
                            }}
                            className="p-2 bg-slate-800 hover:bg-cyan-500/20 hover:text-cyan-400 rounded-lg border border-slate-700 transition-all"
                            title="Restore to Studio"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => {
                              setHistory(prev => prev.filter(h => h.id !== item.id));
                            }}
                            className="p-2 bg-slate-800 hover:bg-red-500/20 hover:text-red-400 rounded-lg border border-slate-700 transition-all"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <div className="flex items-center justify-center h-64 text-slate-600 font-medium">
              View module coming soon...
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

interface NavButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}

const NavButton = ({ active, onClick, icon, label }: NavButtonProps) => (
  <button 
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
      active 
        ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' 
        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
    }`}
  >
    {icon}
    {label}
  </button>
);

const QuickLink = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button 
    onClick={onClick}
    className="w-full text-left px-0 py-1 text-xs text-slate-500 hover:text-cyan-400 transition-colors truncate"
  >
    • {label}
  </button>
);

const StatCard = ({ icon, label, value, color }: any) => (
  <div className="p-5 bg-slate-900/40 border border-slate-800 rounded-2xl space-y-3 shadow-lg group hover:border-slate-700 transition-all">
    <div className="flex items-center justify-between">
      <div className={`p-2 rounded-lg bg-slate-950 border border-slate-800 ${color}`}>
        {icon}
      </div>
      <div className="w-8 h-8 rounded-full border border-slate-800 flex items-center justify-center text-[10px] font-bold text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity">
        <ArrowRight className="w-3 h-3 text-slate-400" />
      </div>
    </div>
    <div className="space-y-0.5">
      <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{label}</div>
      <div className="text-lg font-bold text-slate-100">{value}</div>
    </div>
  </div>
);

const PricingCard = ({ title, price, credits, features, buttonText, active, onClick }: any) => (
  <div className={`p-8 rounded-3xl border flex flex-col gap-6 transition-all ${
    active 
      ? 'bg-slate-900 border-cyan-500/50 shadow-2xl shadow-cyan-500/10 scale-105 relative z-10' 
      : 'bg-slate-900/40 border-slate-800 hover:bg-slate-900/60'
  }`}>
    {active && (
      <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-cyan-500 text-white rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg">
        Most Popular
      </div>
    )}
    <div className="space-y-1">
      <h4 className="text-xl font-bold">{title}</h4>
      <div className="flex items-baseline gap-1">
        <span className="text-3xl font-black">${price}</span>
        <span className="text-slate-500 text-sm italic">/month</span>
      </div>
    </div>

    <div className="space-y-4 flex-1">
      <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-2">
        <ShieldCheck className="w-3 h-3 text-cyan-400" /> Includes
      </div>
      <ul className="space-y-3">
        {features.map((f: string, i: number) => (
          <li key={i} className="flex items-start gap-2 text-xs text-slate-400 font-medium leading-relaxed">
            <Check className="w-1.5 h-1.5 bg-slate-700 rounded-full mt-1.5 shrink-0" />
            {f}
          </li>
        ))}
      </ul>
    </div>

    <button 
      onClick={onClick}
      className={`w-full py-4 rounded-xl font-bold text-xs uppercase tracking-widest transition-all ${
        active 
          ? 'bg-cyan-500 text-white hover:bg-cyan-400 shadow-lg shadow-cyan-500/20' 
          : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
      }`}
    >
      {buttonText}
    </button>
    <Analytics />
  </div>
);

export default App;
