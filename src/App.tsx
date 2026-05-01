/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, 
  HeartPulse, 
  ShieldAlert, 
  Phone, 
  Mail, 
  MapPin, 
  Calendar, 
  Fingerprint,
  Users,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  LogIn,
  LogOut,
  Share2,
  ExternalLink,
  Loader2
} from 'lucide-react';
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  collection,
  addDoc,
  getDocs,
  getDoc,
  setDoc,
  doc,
  query,
  where,
  serverTimestamp,
  handleFirestoreError,
  OperationType,
  FirebaseUser,
  getCountFromServer,
  storage,
  ref,
  uploadBytes,
  getDownloadURL
} from './lib/firebase';

interface FormData {
  registrationId: string;
  fullName: string;
  gender: string;
  cpf: string;
  birthDate: string;
  address: string;
  phone: string;
  email: string;
  hasAllergy: string;
  allergyDetails: string;
  hasMedicalCondition: string;
  medicalConditionDetails: string;
  usesMedication: string;
  medicationDetails: string;
  hasDietaryRestriction: string;
  dietaryRestrictionDetails: string;
  guardianName: string;
  guardianPhone: string;
  guardianRelationship: string;
}

interface EventData {
  theme: string;
  image: File | null;
  imageName: string;
  location: string;
  startDate: string;
  endDate: string;
  responsibles: string;
  moreInfo: string;
  isPaid: boolean;
  value: string;
  paymentMethods: string[];
}

interface InvitationData {
  email: string;
  role: 'leader' | 'admin';
}

const INITIAL_DATA: FormData = {
  registrationId: '01',
  fullName: '',
  gender: 'masculino',
  cpf: '',
  birthDate: '',
  address: '',
  phone: '',
  email: '',
  hasAllergy: 'no',
  allergyDetails: '',
  hasMedicalCondition: 'no',
  medicalConditionDetails: '',
  usesMedication: 'no',
  medicationDetails: '',
  hasDietaryRestriction: 'no',
  dietaryRestrictionDetails: '',
  guardianName: '',
  guardianPhone: '',
  guardianRelationship: '',
};

const INITIAL_EVENT_DATA: EventData = {
  theme: '',
  image: null,
  imageName: '',
  location: '',
  startDate: '',
  endDate: '',
  responsibles: '',
  moreInfo: '',
  isPaid: false,
  value: '0.00',
  paymentMethods: [],
};

export default function App() {
  const [view, setView] = useState<'registration' | 'management'>('management');
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  
  const [formData, setFormData] = useState<FormData>(INITIAL_DATA);
  const [eventData, setEventData] = useState<EventData>(INITIAL_EVENT_DATA);
  const [inviteData, setInviteData] = useState<InvitationData>({ email: '', role: 'leader' });
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [calculatedAge, setCalculatedAge] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isMinor, setIsMinor] = useState(false);

  // Check URL for event ID
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const eventId = params.get('event');
    if (eventId) {
      setView('registration');
      loadEvent(eventId);
    }
  }, []);

  const loadEvent = async (id: string) => {
    try {
      const docRef = doc(db, 'events', id);
      const res = await getDoc(docRef);
      if (res.exists()) {
        setSelectedEvent({ id: res.id, ...res.data() });
      }
    } catch (error) {
      console.error("Error loading event", error);
    }
  };

  const loadEvents = useCallback(async () => {
    if (!user) return;
    try {
      const q = query(collection(db, 'events'), where('createdBy', '==', user.uid));
      const res = await getDocs(q);
      setEvents(res.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      console.error("Error loading events", error);
    }
  }, [user]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const isAdmin = u.email === 'jouguemoto@gmail.com';
        let authorized = isAdmin;
        
        try {
          const userDoc = await getDoc(doc(db, 'users', u.uid));
          if (userDoc.exists()) {
            authorized = userDoc.data().role === 'admin' || userDoc.data().role === 'leader';
          } else if (u.email) {
            // Check for invitation if user record doesn't exist
            const invQuery = query(collection(db, 'invitations'), where('email', '==', u.email.toLowerCase()));
            const invSnap = await getDocs(invQuery);
            
            if (!invSnap.empty) {
              const invitation = invSnap.docs[0].data();
              // Create user record from invitation
              await setDoc(doc(db, 'users', u.uid), {
                email: u.email,
                role: invitation.role,
                displayName: u.displayName || '',
                createdAt: serverTimestamp()
              });
              authorized = true;
            }
          }
        } catch (e) {
          console.error("Auth check failed", e);
        }
        
        setIsAuthorized(authorized);
        if (authorized && view === 'management') {
          loadEvents();
        }
      } else {
        setIsAuthorized(false);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [view, loadEvents]);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  useEffect(() => {
    if (formData.birthDate) {
      const birth = new Date(formData.birthDate);
      const today = new Date();
      let age = today.getFullYear() - birth.getFullYear();
      const m = today.getMonth() - birth.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
        age--;
      }
      setCalculatedAge(age);
      setIsMinor(age < 18);
    } else {
      setCalculatedAge(null);
      setIsMinor(false);
    }
  }, [formData.birthDate]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleEventChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      const checkbox = e.target as HTMLInputElement;
      const methods = [...eventData.paymentMethods];
      if (checkbox.checked) {
        methods.push(value);
      } else {
        const index = methods.indexOf(value);
        if (index > -1) methods.splice(index, 1);
      }
      setEventData(prev => ({ ...prev, paymentMethods: methods }));
    } else {
      setEventData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleFileUpload = (file: File | null) => {
    if (file && file.type.startsWith('image/')) {
      setEventData(prev => ({ ...prev, image: file, imageName: file.name }));
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    handleFileUpload(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      if (view === 'registration') {
        const eventId = selectedEvent?.id || 'general';
        const path = `events/${eventId}/registrations`;
        
        // Sequential ID calculation
        const collRef = collection(db, path);
        const snapshot = await getCountFromServer(collRef);
        const count = snapshot.data().count;
        const seqId = String(count + 1).padStart(2, '0');
        
        setFormData(prev => ({ ...prev, registrationId: seqId }));

        await addDoc(collRef, {
          ...formData,
          registrationId: seqId,
          eventId,
          age: calculatedAge,
          createdAt: serverTimestamp()
        });
      } else {
        // Management: Create Event
        if (!user) throw new Error("Acesso negado");
        
        let imageUrl = '';
        if (eventData.image) {
          const imageRef = ref(storage, `event-images/${Date.now()}-${eventData.imageName}`);
          const uploadResult = await uploadBytes(imageRef, eventData.image);
          imageUrl = await getDownloadURL(uploadResult.ref);
        }

        const docRef = await addDoc(collection(db, 'events'), {
          theme: eventData.theme,
          location: eventData.location,
          startDate: eventData.startDate,
          endDate: eventData.endDate,
          responsibles: eventData.responsibles,
          moreInfo: eventData.moreInfo,
          isPaid: eventData.isPaid,
          value: eventData.value,
          paymentMethods: eventData.paymentMethods,
          imageUrl,
          createdBy: user.uid,
          createdAt: serverTimestamp()
        });
        const url = `${window.location.origin}${window.location.pathname}?event=${docRef.id}`;
        setShareUrl(url);
        loadEvents();
      }
      setIsSubmitted(true);
    } catch (error) {
      console.error("Submission failed", error);
      const path = view === 'registration' ? 'registrations' : 'events';
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || user.email !== 'jouguemoto@gmail.com') return;
    
    try {
      setIsSubmitting(true);
      await addDoc(collection(db, 'invitations'), {
        email: inviteData.email.toLowerCase(),
        role: inviteData.role,
        invitedBy: user.uid,
        createdAt: serverTimestamp()
      });
      alert('Convite enviado com sucesso para: ' + inviteData.email);
      setInviteData({ email: '', role: 'leader' });
    } catch (error) {
      console.error("Invite failed", error);
      alert('Erro ao enviar convite');
    } finally {
      setIsSubmitting(false);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { 
        duration: 0.6,
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, x: -10 },
    visible: { opacity: 1, x: 0 }
  };

  if (isSubmitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[radial-gradient(circle_at_50%_50%,#0f172a,0%,#000_100%)]">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="glass-panel max-w-md w-full p-12 text-center rounded-3xl"
        >
          <div className="w-20 h-20 bg-cyan-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-cyan-500/30">
            <CheckCircle2 className="text-cyan-400 w-10 h-10" />
          </div>
          <h2 className="text-3xl font-display font-bold text-white mb-4">
            {view === 'registration' ? 'Protocolo Concluído' : 'Evento Publicado'}
          </h2>
          <p className="text-gray-400 mb-8 leading-relaxed">
            {view === 'registration' 
              ? `Seus dados foram processados com sucesso. Protocolo: #${formData.registrationId}` 
              : 'O evento foi registrado com sucesso e está disponível para o ecossistema Elohim.'}
          </p>

          {view === 'management' && shareUrl && (
            <div className="mb-8 p-4 bg-cyan-500/10 border border-cyan-500/20 rounded-2xl">
              <p className="text-[10px] text-cyan-500/60 uppercase tracking-widest font-bold mb-3 text-left">Link de Inscrição Público</p>
              <div className="flex items-center gap-2">
                <input 
                  readOnly 
                  value={shareUrl} 
                  className="flex-1 bg-black/40 border-none text-[10px] text-cyan-300 font-mono py-2 px-3 rounded-lg overflow-hidden text-ellipsis whitespace-nowrap"
                />
                <button 
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(shareUrl);
                    alert('Link copiado!');
                  }}
                  className="p-2 bg-cyan-500 text-black rounded-lg hover:bg-cyan-400 transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <button 
            onClick={() => { setIsSubmitted(false); setFormData(INITIAL_DATA); setEventData(INITIAL_EVENT_DATA); }}
            className="w-full bg-cyan-500 hover:bg-cyan-400 text-black font-bold py-4 rounded-xl transition-all duration-300 neon-glow"
          >
            Retornar ao Início
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-8 lg:p-16 selection:bg-cyan-500/40 relative">
      {/* Floating User Status */}
      {user && (
        <div className="fixed top-8 right-8 z-50">
          <div className="glass-panel px-6 py-3 rounded-2xl flex items-center gap-4 border-cyan-500/10 shadow-2xl">
            <div className="flex flex-col items-end">
              <span className="text-[9px] font-black uppercase tracking-widest text-cyan-400">
                {isAuthorized ? 'Authorized Leader' : 'Guest'}
              </span>
              <span className="text-xs font-bold text-white uppercase tracking-tighter max-w-[120px] truncate">
                {user.displayName || user.email}
              </span>
            </div>
            <button 
              type="button"
              onClick={handleLogout}
              className="p-2.5 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-xl transition-all"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="max-w-md mx-auto mb-16 glass-panel rounded-full p-1.5 flex justify-between">
        <button 
          onClick={() => setView('registration')}
          className={`nav-button ${view === 'registration' ? 'bg-cyan-500 text-black shadow-lg shadow-cyan-500/20' : 'text-gray-500 hover:text-white'}`}
        >
          Inscrição
        </button>
        <button 
          onClick={() => setView('management')}
          className={`nav-button ${view === 'management' ? 'bg-cyan-500 text-black shadow-lg shadow-cyan-500/20' : 'text-gray-500 hover:text-white'}`}
        >
          Eventos
        </button>
      </nav>
      {/* Background Orbs */}
      <div className="fixed top-0 left-0 w-full h-full -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[-5%] w-[50vw] h-[50vw] bg-cyan-600/5 rounded-full blur-[140px] animate-pulse" />
        <div className="absolute bottom-[20%] left-[-10%] w-[40vw] h-[40vw] bg-blue-600/5 rounded-full blur-[140px] animate-pulse delay-1000" />
      </div>

      <main className="max-w-5xl mx-auto">
        <header className="mb-20 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-3 px-4 py-1.5 bg-cyan-500/5 border border-cyan-500/10 rounded-full mb-6"
          >
            <span className="w-2 h-2 bg-cyan-400 rounded-full shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
            <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-cyan-400/80">
              {view === 'registration' ? 'Módulo de Inscrição' : 'Portal de Liderança'}
            </span>
          </motion.div>
          <h1 className="text-5xl md:text-7xl font-display font-bold text-white tracking-tighter mb-6">
            ELOHIM <span className="neon-text selection:text-black">EVENTOS</span>
          </h1>
          <div className="h-1 w-24 bg-cyan-500/30 mx-auto mb-8 rounded-full" />
          
          <AnimatePresence mode="wait">
            {view === 'registration' ? (
              <motion.div
                key="reg-head"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                {selectedEvent ? (
                  <div className="space-y-4">
                    <h2 className="text-2xl font-bold text-cyan-400 uppercase tracking-widest">{selectedEvent.theme}</h2>
                    <p className="text-gray-500 max-w-xl mx-auto flex items-center justify-center gap-4 text-sm font-medium">
                      <span className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {selectedEvent.startDate}</span>
                      <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {selectedEvent.location}</span>
                    </p>
                  </div>
                ) : (
                  <p className="text-gray-500 max-w-2xl mx-auto text-lg font-light leading-relaxed">
                    Estamos processando sua identificação no ecossistema Elohim digital.
                  </p>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="mgmt-head"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <p className="text-gray-500 max-w-2xl mx-auto text-lg font-light leading-relaxed">
                  Gerenciamento de ativos, eventos e liderança de campo.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <form onSubmit={handleSubmit} className="space-y-12">
          {view === 'registration' ? (
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} key="reg-view" className="space-y-12">
              {/* Section 1: Personal Data */}
          <motion.section 
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="glass-panel p-8 md:p-12 rounded-[3rem]"
          >
            <div className="section-header">
              <div className="section-icon">
                <User className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-2xl font-display font-bold text-white">Dados Pessoais</h3>
                <p className="text-[10px] text-cyan-500/60 uppercase tracking-[0.2em] font-bold">Módulo de Identificação</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              <motion.div variants={itemVariants}>
                <label className="label-futuristic">Inscrição (Automático)</label>
                <div className="relative group">
                  <Fingerprint className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-500/40 group-focus-within:text-cyan-400 transition-colors" />
                  <input 
                    type="text" 
                    value={formData.registrationId} 
                    readOnly 
                    placeholder="AUTO-GEN"
                    className="input-futuristic pl-12 input-readonly"
                  />
                </div>
              </motion.div>

              <motion.div variants={itemVariants} className="md:col-span-3">
                <label className="label-futuristic">Nome Completo</label>
                <input 
                  required
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  placeholder="DIGITE SEU NOME COMPLETO"
                  className="input-futuristic uppercase tracking-tight"
                />
              </motion.div>

              <motion.div variants={itemVariants}>
                <label className="label-futuristic">Gênero</label>
                <div className="radio-group py-1.5 px-2 bg-white/[0.02] border border-white/5 rounded-xl">
                  <label className="radio-item text-gray-400 checked:text-white">
                    <input 
                      type="radio" 
                      name="gender" 
                      value="masculino" 
                      checked={formData.gender === 'masculino'}
                      onChange={handleChange}
                      className="radio-futuristic" 
                    />
                    <span className="text-[11px] uppercase tracking-wider font-semibold">Masc</span>
                  </label>
                  <label className="radio-item text-gray-400">
                    <input 
                      type="radio" 
                      name="gender" 
                      value="feminino" 
                      checked={formData.gender === 'feminino'}
                      onChange={handleChange}
                      className="radio-futuristic" 
                    />
                    <span className="text-[11px] uppercase tracking-wider font-semibold">Fem</span>
                  </label>
                </div>
              </motion.div>

              <motion.div variants={itemVariants}>
                <label className="label-futuristic">CPF</label>
                <input 
                  required
                  name="cpf"
                  value={formData.cpf}
                  onChange={handleChange}
                  placeholder="000.000.000-00"
                  className="input-futuristic"
                />
              </motion.div>

              <motion.div variants={itemVariants}>
                <label className="label-futuristic">Data de Nascimento</label>
                <div className="relative">
                  <input 
                    required
                    type="date"
                    name="birthDate"
                    value={formData.birthDate}
                    onChange={handleChange}
                    className="input-futuristic pr-12"
                  />
                  <Calendar className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-500/40 pointer-events-none" />
                </div>
              </motion.div>

              <motion.div variants={itemVariants}>
                <label className="label-futuristic">Idade (Calculada)</label>
                <div className="relative group">
                  <input 
                    type="text" 
                    value={calculatedAge !== null ? `${calculatedAge} ANOS` : 'AGUARDANDO...'} 
                    readOnly 
                    className={`input-futuristic input-readonly uppercase text-center ${isMinor ? 'border-blue-500/30' : ''}`}
                  />
                  {isMinor && (
                    <motion.div 
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute -top-1 -right-1"
                    >
                      <span className="flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
                      </span>
                    </motion.div>
                  )}
                </div>
              </motion.div>

              <motion.div variants={itemVariants} className="md:col-span-2">
                <label className="label-futuristic">E-mail</label>
                <div className="relative group">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-500/40 group-focus-within:text-cyan-400 transition-colors" />
                  <input 
                    required
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="E-MAIL@DOMINIO.COM"
                    className="input-futuristic pl-12 lowercase"
                  />
                </div>
              </motion.div>

              <motion.div variants={itemVariants} className="md:col-span-2">
                <label className="label-futuristic">Telefone de Contato</label>
                <div className="relative group">
                  <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-500/40 group-focus-within:text-cyan-400 transition-colors" />
                  <input 
                    required
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="(00) 00000-0000"
                    className="input-futuristic pl-12"
                  />
                </div>
              </motion.div>

              <motion.div variants={itemVariants} className="md:col-span-4">
                <label className="label-futuristic">Endereço Residencial</label>
                <div className="relative group">
                  <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-500/40 group-focus-within:text-cyan-400 transition-colors" />
                  <input 
                    required
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="RUA, NÚMERO, BAIRRO, CIDADE - UF"
                    className="input-futuristic pl-12 uppercase"
                  />
                </div>
              </motion.div>
            </div>
          </motion.section>

          {/* Section 2: Health Information */}
          <motion.section 
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="glass-panel p-8 md:p-12 rounded-[3rem]"
          >
            <div className="section-header">
              <div className="section-icon">
                <HeartPulse className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-2xl font-display font-bold text-white">Saúde e Biometria</h3>
                <p className="text-[10px] text-cyan-500/60 uppercase tracking-[0.2em] font-bold">Módulo de Segurança Civil</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-12">
              {/* Allergy */}
              <motion.div variants={itemVariants} className="space-y-5">
                <label className="label-futuristic">Possui alguma alergia?</label>
                <div className="radio-group">
                  <label className="radio-item text-white">
                    <input 
                      type="radio" 
                      name="hasAllergy" 
                      value="yes" 
                      checked={formData.hasAllergy === 'yes'}
                      onChange={handleChange}
                      className="radio-futuristic" 
                    />
                    <span className="text-xs uppercase tracking-widest font-bold">Afirmativo</span>
                  </label>
                  <label className="radio-item text-gray-500">
                    <input 
                      type="radio" 
                      name="hasAllergy" 
                      value="no" 
                      checked={formData.hasAllergy === 'no'}
                      onChange={handleChange}
                      className="radio-futuristic" 
                    />
                    <span className="text-xs uppercase tracking-widest font-bold">Negativo</span>
                  </label>
                </div>
                <AnimatePresence>
                  {formData.hasAllergy === 'yes' && (
                    <motion.div
                      initial={{ height: 0, opacity: 0, y: -10 }}
                      animate={{ height: 'auto', opacity: 1, y: 0 }}
                      exit={{ height: 0, opacity: 0, y: -10 }}
                      className="overflow-hidden"
                    >
                      <input 
                        name="allergyDetails"
                        value={formData.allergyDetails}
                        onChange={handleChange}
                        placeholder="ESPECIFIQUE A ALERGIA..."
                        className="input-futuristic bg-cyan-500/5 border-cyan-500/20 text-cyan-300 uppercase italic placeholder:text-cyan-900"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>

              {/* Medical Condition */}
              <motion.div variants={itemVariants} className="space-y-5">
                <label className="label-futuristic">Condição médica pré-existente?</label>
                <div className="radio-group">
                  <label className="radio-item text-white">
                    <input 
                      type="radio" 
                      name="hasMedicalCondition" 
                      value="yes" 
                      checked={formData.hasMedicalCondition === 'yes'}
                      onChange={handleChange}
                      className="radio-futuristic" 
                    />
                    <span className="text-xs uppercase tracking-widest font-bold">Sim</span>
                  </label>
                  <label className="radio-item text-gray-500">
                    <input 
                      type="radio" 
                      name="hasMedicalCondition" 
                      value="no" 
                      checked={formData.hasMedicalCondition === 'no'}
                      onChange={handleChange}
                      className="radio-futuristic" 
                    />
                    <span className="text-xs uppercase tracking-widest font-bold">Não</span>
                  </label>
                </div>
                <AnimatePresence>
                  {formData.hasMedicalCondition === 'yes' && (
                    <motion.div
                      initial={{ height: 0, opacity: 0, y: -10 }}
                      animate={{ height: 'auto', opacity: 1, y: 0 }}
                      exit={{ height: 0, opacity: 0, y: -10 }}
                      className="overflow-hidden"
                    >
                      <input 
                        name="medicalConditionDetails"
                        value={formData.medicalConditionDetails}
                        onChange={handleChange}
                        placeholder="DESCREVA A CONDIÇÃO..."
                        className="input-futuristic bg-cyan-500/5 border-cyan-500/20 text-cyan-300 uppercase italic placeholder:text-cyan-900"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>

              {/* Medication */}
              <motion.div variants={itemVariants} className="space-y-5">
                <label className="label-futuristic">Uso contínuo de medicamentos?</label>
                <div className="radio-group">
                  <label className="radio-item text-white">
                    <input 
                      type="radio" 
                      name="usesMedication" 
                      value="yes" 
                      checked={formData.usesMedication === 'yes'}
                      onChange={handleChange}
                      className="radio-futuristic" 
                    />
                    <span className="text-xs uppercase tracking-widest font-bold">Confirmar</span>
                  </label>
                  <label className="radio-item text-gray-500">
                    <input 
                      type="radio" 
                      name="usesMedication" 
                      value="no" 
                      checked={formData.usesMedication === 'no'}
                      onChange={handleChange}
                      className="radio-futuristic" 
                    />
                    <span className="text-xs uppercase tracking-widest font-bold">Nenhum</span>
                  </label>
                </div>
                <AnimatePresence>
                  {formData.usesMedication === 'yes' && (
                    <motion.div
                      initial={{ height: 0, opacity: 0, y: -10 }}
                      animate={{ height: 'auto', opacity: 1, y: 0 }}
                      exit={{ height: 0, opacity: 0, y: -10 }}
                      className="overflow-hidden"
                    >
                      <input 
                        name="medicationDetails"
                        value={formData.medicationDetails}
                        onChange={handleChange}
                        placeholder="LISTE OS MEDICAMENTOS..."
                        className="input-futuristic bg-cyan-500/5 border-cyan-500/20 text-cyan-300 uppercase italic placeholder:text-cyan-900"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>

              {/* Dietary Restriction */}
              <motion.div variants={itemVariants} className="space-y-5">
                <label className="label-futuristic">Restrição alimentar crítica?</label>
                <div className="radio-group">
                  <label className="radio-item text-white">
                    <input 
                      type="radio" 
                      name="hasDietaryRestriction" 
                      value="yes" 
                      checked={formData.hasDietaryRestriction === 'yes'}
                      onChange={handleChange}
                      className="radio-futuristic" 
                    />
                    <span className="text-xs uppercase tracking-widest font-bold">Detectada</span>
                  </label>
                  <label className="radio-item text-gray-500">
                    <input 
                      type="radio" 
                      name="hasDietaryRestriction" 
                      value="no" 
                      checked={formData.hasDietaryRestriction === 'no'}
                      onChange={handleChange}
                      className="radio-futuristic" 
                    />
                    <span className="text-xs uppercase tracking-widest font-bold">Nenhuma</span>
                  </label>
                </div>
                <AnimatePresence>
                  {formData.hasDietaryRestriction === 'yes' && (
                    <motion.div
                      initial={{ height: 0, opacity: 0, y: -10 }}
                      animate={{ height: 'auto', opacity: 1, y: 0 }}
                      exit={{ height: 0, opacity: 0, y: -10 }}
                      className="overflow-hidden"
                    >
                      <input 
                        name="dietaryRestrictionDetails"
                        value={formData.dietaryRestrictionDetails}
                        onChange={handleChange}
                        placeholder="QUAL A RESTRIÇÃO?"
                        className="input-futuristic bg-cyan-500/5 border-cyan-500/20 text-cyan-300 uppercase italic placeholder:text-cyan-900"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>
          </motion.section>

          {/* Section 3: Responsible (for minors) */}
          <AnimatePresence>
            {isMinor && (
              <motion.section 
                initial={{ opacity: 0, y: 30, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 30, scale: 0.98 }}
                transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                className="overflow-hidden"
              >
                <div className="glass-panel p-8 md:p-12 rounded-[3.5rem] border-blue-500/20 ring-1 ring-blue-500/10">
                  <div className="section-header">
                    <div className="p-4 bg-blue-500/5 rounded-2xl border border-blue-500/10 text-blue-400">
                      <ShieldAlert className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-display font-bold text-white">Responsável Legal</h3>
                      <p className="text-[10px] text-blue-500/60 uppercase tracking-[0.2em] font-bold">Protocolo de Tutela Ativado</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    <div className="md:col-span-2">
                      <label className="label-futuristic !text-blue-500/80">Nome do responsável</label>
                      <input 
                        required={isMinor}
                        name="guardianName"
                        value={formData.guardianName}
                        onChange={handleChange}
                        placeholder="Nome completo do responsável"
                        className="input-futuristic focus:border-blue-500/50 focus:ring-blue-500/50 uppercase"
                      />
                    </div>
                    <div>
                      <label className="label-futuristic !text-blue-500/80">Telefone</label>
                      <input 
                        required={isMinor}
                        name="guardianPhone"
                        value={formData.guardianPhone}
                        onChange={handleChange}
                        placeholder="(____) __________________________"
                        className="input-futuristic focus:border-blue-500/50 focus:ring-blue-500/50"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="label-futuristic !text-blue-500/80">Parentesco</label>
                      <input 
                        required={isMinor}
                        name="guardianRelationship"
                        value={formData.guardianRelationship}
                        onChange={handleChange}
                        placeholder="Ex: Pai, Mãe, Tutor"
                        className="input-futuristic focus:border-blue-500/50 focus:ring-blue-500/50 uppercase"
                      />
                    </div>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          <footer className="pt-12 pb-32">
            <motion.button 
              whileHover={{ scale: 1.01, y: -2 }}
              whileTap={{ scale: 0.99 }}
              type="submit"
              disabled={isSubmitting}
              className="w-full relative group disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <div className="absolute inset-0 bg-cyan-500/20 rounded-3xl blur-2xl group-hover:bg-cyan-500/40 transition-all duration-500" />
              <div className="relative glass-panel bg-cyan-500 hover:bg-cyan-400 !border-transparent text-black font-extrabold py-8 rounded-[2rem] flex items-center justify-center gap-4 transition-all duration-500">
                {isSubmitting ? (
                  <Loader2 className="w-8 h-8 animate-spin" />
                ) : (
                  <>
                    <span className="text-xl uppercase tracking-[0.4em] ml-4">Confirmar Protocolo</span>
                    <ChevronRight className="w-7 h-7 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </div>
            </motion.button>
            <p className="text-center text-gray-700 text-[10px] uppercase tracking-[0.4em] mt-12 opacity-50">
              Criptografia de ponta-a-ponta Ativa • Servidores Elohim v4
            </p>
          </footer>
        </motion.div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, x: 20 }} 
          animate={{ opacity: 1, x: 0 }} 
          key="mgmt-view" 
          className="space-y-12 pb-32"
        >
          {isAuthorized ? (
            <>
              {/* Event List Section */}
              {events.length > 0 && (
                <section className="space-y-6">
                  <div className="flex items-center justify-between px-4">
                    <h3 className="text-xs uppercase tracking-[0.4em] font-bold text-gray-500">Eventos Ativos</h3>
                    <div className="h-px flex-1 bg-white/5 mx-6" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {events.map((ev) => (
                      <motion.div 
                        layoutId={ev.id}
                        key={ev.id} 
                        className="glass-panel p-6 rounded-3xl border-cyan-500/5 hover:border-cyan-500/20 transition-all group"
                      >
                        <h4 className="text-white font-bold uppercase tracking-widest mb-1">{ev.theme}</h4>
                        <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-4">{ev.location}</p>
                        <div className="flex items-center justify-between">
                          <button 
                            type="button"
                            onClick={() => {
                              const url = `${window.location.origin}${window.location.pathname}?event=${ev.id}`;
                              navigator.clipboard.writeText(url);
                              alert('Link de inscrição copiado!');
                            }}
                            className="p-2.5 bg-white/5 border border-white/5 rounded-xl hover:bg-cyan-500/10 hover:border-cyan-500/20 text-gray-600 hover:text-cyan-400 transition-all"
                            title="Copiar Link de Inscrição"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                          <div className="text-[10px] text-cyan-500/40 uppercase font-black tracking-widest">
                            v.Alpha
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </section>
              )}

              {/* Invitation Section (Admin Only) */}
              {user?.email === 'jouguemoto@gmail.com' && (
                <section className="glass-panel p-8 md:p-12 rounded-[3rem] border-cyan-500/20">
                  <div className="section-header">
                    <div className="section-icon bg-cyan-500/10">
                      <LogIn className="w-7 h-7 text-cyan-400" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-display font-bold text-white">Convidar Líder</h3>
                      <p className="text-[10px] text-cyan-500/60 uppercase tracking-[0.2em] font-bold">Gestão de Permissões</p>
                    </div>
                  </div>

                  <form onSubmit={handleInvite} className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
                    <div className="md:col-span-1">
                      <label className="label-futuristic">E-mail do Líder</label>
                      <input 
                        required
                        type="email"
                        value={inviteData.email}
                        onChange={(e) => setInviteData(prev => ({ ...prev, email: e.target.value }))}
                        placeholder="email@exemplo.com"
                        className="input-futuristic lowercase"
                      />
                    </div>
                    <div>
                      <label className="label-futuristic">Permissão</label>
                      <select 
                        value={inviteData.role}
                        onChange={(e) => setInviteData(prev => ({ ...prev, role: e.target.value as any }))}
                        className="input-futuristic uppercase bg-black text-xs font-bold"
                      >
                        <option value="leader">Líder de Campo</option>
                        <option value="admin">Administrador</option>
                      </select>
                    </div>
                    <button 
                      type="submit"
                      disabled={isSubmitting}
                      className="h-14 bg-cyan-500 hover:bg-cyan-400 text-black font-bold rounded-xl uppercase tracking-widest text-[10px] transition-all disabled:opacity-50"
                    >
                      Enviar Convite
                    </button>
                  </form>
                </section>
              )}

              {/* Event Creation Section */}
              <section className="glass-panel p-8 md:p-12 rounded-[3rem]">
                <div className="section-header">
                  <div className="section-icon">
                    <Calendar className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-display font-bold text-white">Criar Novo Evento</h3>
                    <p className="text-[10px] text-cyan-500/60 uppercase tracking-[0.2em] font-bold">Módulo de Organização</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="md:col-span-2">
                    <label className="label-futuristic">Tema do Evento</label>
                    <input 
                      required
                      name="theme"
                      value={eventData.theme}
                      onChange={handleEventChange}
                      placeholder="EX: EVENTO ELOHIM 2026"
                      className="input-futuristic uppercase tracking-tight"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="label-futuristic">Imagem do Evento</label>
                    <div 
                      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={onDrop}
                      onClick={() => document.getElementById('file-upload')?.click()}
                      className={`upload-area ${isDragging ? 'upload-area-active' : ''}`}
                    >
                      <input 
                        id="file-upload"
                        type="file" 
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleFileUpload(e.target.files ? e.target.files[0] : null)}
                      />
                      <div className={`p-4 rounded-2xl border transition-all duration-500 ${eventData.image ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400' : 'bg-white/5 border-white/5 text-gray-600'}`}>
                        <CheckCircle2 className="w-7 h-7" />
                      </div>
                      <p className="text-xs uppercase tracking-[0.2em] font-bold text-gray-400">
                        {eventData.imageName || 'Arraste ou clique para upload'}
                      </p>
                      <p className="text-[10px] text-gray-600 uppercase tracking-widest">
                        Arquivos suportados: PNG, JPG, WEBP • Limite: 5MB
                      </p>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="label-futuristic">Local / Link</label>
                    <div className="relative group">
                      <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-500/40 group-focus-within:text-cyan-400 transition-colors" />
                      <input 
                        required
                        name="location"
                        value={eventData.location}
                        onChange={handleEventChange}
                        placeholder="LOCAL FÍSICO OU LINK DA TRANSMISSÃO"
                        className="input-futuristic pl-12 uppercase"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label-futuristic">Início do Evento</label>
                    <input 
                      required
                      type="date"
                      name="startDate"
                      value={eventData.startDate}
                      onChange={handleEventChange}
                      className="input-futuristic"
                    />
                  </div>

                  <div>
                    <label className="label-futuristic">Término do Evento</label>
                    <input 
                      required
                      type="date"
                      name="endDate"
                      value={eventData.endDate}
                      onChange={handleEventChange}
                      className="input-futuristic"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="label-futuristic">Equipe Responsável</label>
                    <div className="relative group">
                      <Users className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-500/40 group-focus-within:text-cyan-400 transition-colors" />
                      <input 
                        required
                        name="responsibles"
                        value={eventData.responsibles}
                        onChange={handleEventChange}
                        placeholder="NOMES DOS RESPONSÁVEIS PELA ORGANIZAÇÃO"
                        className="input-futuristic pl-12 uppercase"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="label-futuristic">Informações Adicionais</label>
                    <textarea 
                      name="moreInfo"
                      value={eventData.moreInfo}
                      onChange={handleEventChange}
                      rows={5}
                      placeholder="DETALHES DA PROGRAMAÇÃO, REQUISITOS OU OBSERVAÇÕES..."
                      className="input-futuristic resize-y uppercase font-light text-sm"
                    />
                  </div>
                </div>
              </section>

              {/* Payment Section */}
              <section className="glass-panel p-8 md:p-12 rounded-[3rem]">
                <div className="section-header">
                  <div className="section-icon">
                    <ShieldAlert className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-display font-bold text-white">Modelo de Ingresso</h3>
                    <p className="text-[10px] text-cyan-500/60 uppercase tracking-[0.2em] font-bold">Módulo Transacional</p>
                  </div>
                </div>

                <div className="space-y-10">
                  <div className="flex flex-wrap gap-10 p-1">
                    <label className="radio-item text-white">
                      <input 
                        type="radio" 
                        name="isPaid" 
                        checked={!eventData.isPaid}
                        onChange={() => setEventData(prev => ({ ...prev, isPaid: false }))}
                        className="radio-futuristic" 
                      />
                      <span className="text-xs uppercase tracking-[0.2em] font-bold">Acesso Gratuito</span>
                    </label>
                    <label className="radio-item text-white">
                      <input 
                        type="radio" 
                        name="isPaid" 
                        checked={eventData.isPaid}
                        onChange={() => setEventData(prev => ({ ...prev, isPaid: true }))}
                        className="radio-futuristic" 
                      />
                      <span className="text-xs uppercase tracking-[0.2em] font-bold">Participação Paga</span>
                    </label>
                  </div>

                  <AnimatePresence>
                    {eventData.isPaid && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.98, y: -10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.98, y: -10 }}
                        className="grid grid-cols-1 md:grid-cols-2 gap-10 overflow-hidden"
                      >
                        <div>
                          <label className="label-futuristic">Custo por Unidade (R$)</label>
                          <input 
                            type="number"
                            step="0.01"
                            min="0"
                            name="value"
                            value={eventData.value}
                            onChange={handleEventChange}
                            placeholder="0,00"
                            className="input-futuristic font-mono text-cyan-400 text-xl text-center"
                          />
                        </div>
                        <div>
                          <label className="label-futuristic">Métodos Autorizados</label>
                          <div className="grid grid-cols-2 gap-y-4 gap-x-6 mt-2">
                            {['Dinheiro', 'Boleto', 'Pix', 'Cartão'].map(method => (
                              <label key={method} className="flex items-center gap-3 cursor-pointer group">
                                <input 
                                  type="checkbox"
                                  value={method.toLowerCase()}
                                  checked={eventData.paymentMethods.includes(method.toLowerCase())}
                                  onChange={handleEventChange}
                                  className="checkbox-futuristic"
                                />
                                <span className="text-[11px] uppercase tracking-wider text-gray-500 group-hover:text-cyan-400 transition-colors font-bold">{method}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </section>

              <motion.button 
                whileHover={{ scale: 1.01, y: -2 }}
                whileTap={{ scale: 0.99 }}
                type="submit"
                disabled={isSubmitting}
                className="w-full relative group disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="absolute inset-0 bg-cyan-500/20 rounded-3xl blur-2xl group-hover:bg-cyan-500/40 transition-all duration-500" />
                <div className="relative glass-panel bg-cyan-500 hover:bg-cyan-400 !border-transparent text-black font-extrabold py-8 rounded-[2rem] flex items-center justify-center gap-4 transition-all duration-500">
                  {isSubmitting ? (
                    <Loader2 className="w-8 h-8 animate-spin" />
                  ) : (
                    <>
                      <span className="text-xl uppercase tracking-[0.5em] ml-4">Registrar Evento</span>
                      <ChevronRight className="w-7 h-7 group-hover:translate-x-2 transition-transform" />
                    </>
                  )}
                </div>
              </motion.button>
            </>
          ) : (
            <div className="glass-panel p-12 text-center rounded-[3rem] border-red-500/10">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6 text-red-500">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-display font-bold text-white mb-2">Acesso Restrito</h3>
              <p className="text-gray-500 uppercase text-[10px] tracking-widest font-bold mb-8">Somente Líderes Autorizados</p>
              {!user ? (
                <button 
                  type="button"
                  onClick={handleLogin}
                  className="px-8 py-4 bg-cyan-500 text-black rounded-2xl font-bold uppercase tracking-widest hover:bg-cyan-400 transition-all cursor-pointer"
                >
                  Entrar com Google
                </button>
              ) : (
                <p className="text-xs text-gray-600 max-w-xs mx-auto">
                  Sua conta ({user.email}) não possui privilégios de liderança. Entre em contato com a administração.
                </p>
              )}
            </div>
          )}

          <p className="text-center text-gray-700 text-[10px] uppercase tracking-[0.4em] mt-12 opacity-50">
            Elohim Eventos © 2026 • Gerenciamento de Ativos
          </p>
        </motion.div>
      )}
    </form>
  </main>
</div>
);
}
