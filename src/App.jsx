import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged,
  signInWithCustomToken
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  serverTimestamp,
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  writeBatch
} from 'firebase/firestore';
import { 
  Mic, 
  Square, 
  Play, 
  Pause, 
  Download, 
  ChevronRight, 
  ChevronLeft, 
  Save, 
  Lock, 
  User, 
  FileText,
  AlertCircle,
  CheckCircle2,
  BarChart3,
  List,
  Trash2,
  Settings,
  Plus,
  Edit2,
  ArrowUp,
  ArrowDown,
  Video,
  Volume2,
  Home
} from 'lucide-react';
import * as XLSX from 'xlsx';

// --- Firebase Initialization ---
// Triggering a fresh build environment resolution to clear the corrupted package cache.
const firebaseConfig = {
  apiKey: "AIzaSyDfM_pX2t1s0faTGSX0lGp3iNTov_GsNTY",
  authDomain: "doctor-survey-2026-db.firebaseapp.com",
  projectId: "doctor-survey-2026-db",
  storageBucket: "doctor-survey-2026-db.firebasestorage.app",
  messagingSenderId: "16322658121",
  appId: "1:16322658121:web:0cab02a9123d57b75fe498"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const COLLECTION_NAME = 'survey_responses';

// --- Data Structures ---
const DEFAULT_DEMOGRAPHICS = [
  {
    id: 'gender',
    label: 'Gender',
    options: ['Male', 'Female', 'Others'],
    order: 1
  },
  {
    id: 'age',
    label: 'Age',
    options: ['20–35', '36–50', '51+'],
    order: 2
  },
  {
    id: 'maritalStatus',
    label: 'Marital Status',
    options: ['Single', 'Married', 'Divorced', 'Widowed'],
    order: 3
  }
];

const EMPLOYMENT = {
  experience: ['≤5 years', '6–10 years', '11–15 years', '15+ years'],
  department: ['Clinical', 'Non-clinical'],
  specialization: [
    'Medicine and associated specialties', 
    'Surgery and associated specialties', 
    'Emergency and Critical Care', 
    'Diagnostics and associated specialties', 
    'Others'
  ],
  employmentType: ['Full-time', 'Part-time', 'Contractual'],
  seniority: ['Resident / Junior Doctor', 'Senior Resident / Assistant Professor', 'Head of Department / Consultant / Associate Professor / Professor'],
  hospitalType: ['Public', 'Private']
};

const DEFAULT_QUESTIONS = [
  {
    id: 'themeA',
    title: 'A. Understanding Job Demands',
    prompts: [
      "Can you walk me through a typical workday in your role?",
      "What kinds of tasks or responsibilities occupy most of your time?",
      "Which aspects of your work require the most attention or effort?",
      "How do you experience the pace and volume of work in your current role?",
      "How would you describe the expectations placed on you by patients, colleagues, and the organization?"
    ],
    mediaType: 'none',
    mediaUrl: '',
    responseType: 'audio',
    order: 1
  },
  {
    id: 'themeB',
    title: 'B. Lived Experience of Work and Well-being',
    prompts: [
      "How does your work usually make you feel at the end of a typical day?",
      "In what ways, if any, does your work affect your energy levels, mood, or physical well-being?",
      "Are there particular situations at work that you find emotionally or mentally engaging?",
      "How do you usually feel during particularly busy or demanding periods?"
    ],
    mediaType: 'none',
    mediaUrl: '',
    responseType: 'audio',
    order: 2
  },
  {
    id: 'themeC',
    title: 'C. Perceived Capacity and Work Ability',
    prompts: [
      "How would you describe your ability to carry out your responsibilities effectively?",
      "Are there times when you feel more effective or less effective at work? What tends to influence that?",
      "How do demanding periods at work affect the way you approach your tasks or decisions?",
      "What helps you stay focused and effective during challenging days?"
    ],
    mediaType: 'none',
    mediaUrl: '',
    responseType: 'audio',
    order: 3
  },
  {
    id: 'themeD',
    title: 'D. Job Resources and Support Systems',
    prompts: [
      "What kinds of support or resources are available to you in your workplace?",
      "Which of these do you find most helpful in managing your work?",
      "Can you share an experience where support from colleagues, supervisors, or organizational systems made a difference to your work experience?",
      "Are there any resources you wish were more accessible or strengthened in your organization?"
    ],
    mediaType: 'none',
    mediaUrl: '',
    responseType: 'audio',
    order: 4
  },
  {
    id: 'themeE',
    title: 'E. Interplay Between Demands, Resources, and Work Ability',
    prompts: [
      "When you reflect on days that go particularly well, what seems to be different about those days?",
      "How do you think your work environment influences how you experience pressure or challenge?",
      "In your view, what factors shape how work demands affect your performance and well-being?",
      "How would you describe the relationship between your workload, the support you receive, and your ability to work effectively?"
    ],
    mediaType: 'none',
    mediaUrl: '',
    responseType: 'audio',
    order: 5
  }
];

// --- Components ---

const Toast = ({ message, type = 'info', onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColor = type === 'error' ? 'bg-red-100 border-red-500 text-red-700' : 'bg-green-100 border-green-500 text-green-700';
  const Icon = type === 'error' ? AlertCircle : CheckCircle2;

  return (
    <div className={`fixed bottom-4 right-4 flex items-center p-4 mb-4 border-l-4 rounded shadow-lg z-50 ${bgColor}`}>
      <Icon className="w-5 h-5 mr-2" />
      <p className="font-medium">{message}</p>
    </div>
  );
};

const QuestionCard = ({ question, value, onChange, onError, activeRecorderId, setActiveRecorderId }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [transcript, setTranscript] = useState(value?.transcript || '');
  const [audioURL, setAudioURL] = useState(value?.audioUrl || null);
  const [transcriptionLang, setTranscriptionLang] = useState('en-US');
  
  // Use a ref to keep track of the latest value to avoid stale closures in callbacks
  const latestValueRef = useRef(value);
  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  const mediaRecorderRef = useRef(null);
  const recordingChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const audioPlayerRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    // Initialize Speech Recognition
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event) => {
        let currentTranscript = '';
        for (let i = 0; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setTranscript(currentTranscript);
        onChange({ ...latestValueRef.current, transcript: currentTranscript });
      };

      recognitionRef.current.onerror = (event) => {
        console.error("Speech recognition error", event.error);
      };
    }

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Stop recording if another recorder becomes active
  useEffect(() => {
    if (activeRecorderId !== question.id && isRecording) {
      stopRecording();
    }
  }, [activeRecorderId]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      let options = { mimeType: 'audio/webm' };
      try {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          options = { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 16000 };
        }
      } catch(e) {}

      mediaRecorderRef.current = new MediaRecorder(stream, options);
      recordingChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordingChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(recordingChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = () => {
          const base64Data = reader.result;
          setAudioURL(url);
          onChange({ ...latestValueRef.current, audioBase64: base64Data, audioUrl: url });
        };
      };

      mediaRecorderRef.current.start();
      if (recognitionRef.current) {
        recognitionRef.current.lang = transcriptionLang;
        setTranscript('');
        recognitionRef.current.start();
      }
      setIsRecording(true);
      if (setActiveRecorderId) {
        setActiveRecorderId(question.id);
      }
    } catch (err) {
      console.error("Recording error:", err);
      onError("Microphone access is required to record audio responses. Please allow permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (recognitionRef.current && isRecording) {
      recognitionRef.current.stop();
    }
    setIsRecording(false);
    if (setActiveRecorderId && activeRecorderId === question.id) {
      setActiveRecorderId(null);
    }
  };

  const toggleAudioPlayback = () => {
    if (!audioPlayerRef.current) return;
    if (isPlayingAudio) {
      audioPlayerRef.current.pause();
    } else {
      audioPlayerRef.current.play();
    }
    setIsPlayingAudio(!isPlayingAudio);
  };

  const handleTranscriptChange = (e) => {
    const newText = e.target.value;
    setTranscript(newText);
    onChange({ ...latestValueRef.current, transcript: newText });
  };

  const handleRadioChange = (val) => {
    onChange({ ...latestValueRef.current, selectedOption: val });
  };

  const handleCheckboxChange = (opt, isChecked) => {
    const currentSelected = latestValueRef.current?.selectedOptions || [];
    const newSelected = isChecked 
      ? [...currentSelected, opt]
      : currentSelected.filter(item => item !== opt);
    onChange({ ...latestValueRef.current, selectedOptions: newSelected });
  };

  const handleLikertChange = (val) => {
    onChange({ ...latestValueRef.current, rating: Number(val) });
  };

  const handleBinaryChange = (val) => {
    onChange({ ...latestValueRef.current, binaryValue: val });
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 mb-6">
      <h3 className="text-lg font-bold text-slate-800 mb-3">{question.title}</h3>
      
      {/* Dynamic Prompt Media */}
      {question.mediaType === 'audio' && question.mediaUrl && (
        <div className="mb-4 bg-slate-50 p-4 rounded-lg border border-slate-100 flex flex-col gap-2">
          <span className="text-xs font-semibold text-slate-500 flex items-center">
            <Volume2 className="w-4 h-4 mr-1 text-slate-400" /> LISTEN TO AUDIO PROMPT
          </span>
          <audio controls src={question.mediaUrl} className="w-full" />
        </div>
      )}

      {question.mediaType === 'video' && question.mediaUrl && (
        <div className="mb-4 bg-slate-50 p-4 rounded-lg border border-slate-100 flex flex-col gap-2">
          <span className="text-xs font-semibold text-slate-500 flex items-center">
            <Video className="w-4 h-4 mr-1 text-slate-400" /> WATCH VIDEO PROMPT
          </span>
          <video controls src={question.mediaUrl} className="w-full max-h-64 rounded-lg bg-black shadow-inner" />
        </div>
      )}

      {question.prompts && question.prompts.length > 0 && (
        <div className="bg-slate-50 p-4 rounded-lg mb-4 text-sm text-slate-600 border border-slate-100">
          <ul className="list-disc pl-5 space-y-1">
            {question.prompts.map((prompt, idx) => (
              <li key={idx}>{prompt}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Response controls based on responseType */}
      {question.responseType === 'text' && (
        <div className="mt-2">
          <label className="block text-sm font-semibold text-slate-700 mb-2">Your Written Response</label>
          <textarea
            value={transcript}
            onChange={handleTranscriptChange}
            placeholder="Type your response here..."
            className="w-full h-36 p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all resize-y shadow-inner"
          />
        </div>
      )}

      {question.responseType === 'audio' && (
        <div>
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center mb-4">
            {!isRecording ? (
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={startRecording}
                  disabled={activeRecorderId !== null}
                  className="flex items-center px-4 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-full transition-colors font-medium border border-red-200 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Mic className="w-4 h-4 mr-2" /> Start Recording
                </button>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <span>Language:</span>
                  <select
                    value={transcriptionLang}
                    onChange={(e) => setTranscriptionLang(e.target.value)}
                    disabled={activeRecorderId !== null}
                    className="bg-white border border-slate-200 rounded-md px-2.5 py-1 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-semibold cursor-pointer transition-all"
                  >
                    <option value="en-US">English (en-US)</option>
                    <option value="ml-IN">Malayalam (മലയാളം)</option>
                  </select>
                </div>
              </div>
            ) : (
              <button
                onClick={stopRecording}
                className="flex items-center px-4 py-2 bg-red-600 text-white rounded-full hover:bg-red-700 animate-pulse font-medium shadow-md"
              >
                <Square className="w-4 h-4 mr-2" /> Stop Recording
              </button>
            )}

            {audioURL && !isRecording && (
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleAudioPlayback}
                  className="flex items-center p-2 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
                >
                  {isPlayingAudio ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                </button>
                <span className="text-sm text-slate-500">Audio response ready</span>
                <audio 
                  ref={audioPlayerRef} 
                  src={audioURL} 
                  onEnded={() => setIsPlayingAudio(false)} 
                  className="hidden" 
                />
              </div>
            )}
          </div>

          <div className="mt-4">
            <label className="block text-sm font-semibold text-slate-700 mb-2">Live Transcript (You can edit this manually if needed)</label>
            <textarea
              value={transcript}
              onChange={handleTranscriptChange}
              placeholder="Your spoken words will appear here automatically, or you can type your response..."
              className="w-full h-32 p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all resize-y shadow-inner"
            />
          </div>
        </div>
      )}

      {question.responseType === 'single_choice' && (
        <div className="mt-2 space-y-2">
          <label className="block text-sm font-semibold text-slate-700 mb-1">Select one option:</label>
          <div className="flex flex-col gap-2">
            {(question.options || []).map((opt) => (
              <label key={opt} className="flex items-center cursor-pointer p-2 rounded-lg border border-slate-100 hover:bg-slate-50 transition-colors">
                <input 
                  type="radio" 
                  name={`q_${question.id}`}
                  value={opt}
                  checked={value?.selectedOption === opt}
                  onChange={() => handleRadioChange(opt)}
                  className="w-4 h-4 text-blue-600 bg-slate-100 border-slate-300 focus:ring-blue-500"
                />
                <span className="ml-3 text-slate-700 text-sm font-medium">{opt}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {question.responseType === 'multi_choice' && (
        <div className="mt-2 space-y-2">
          <label className="block text-sm font-semibold text-slate-700 mb-1">Select all that apply:</label>
          <div className="flex flex-col gap-2">
            {(question.options || []).map((opt) => {
              const isChecked = (value?.selectedOptions || []).includes(opt);
              return (
                <label key={opt} className="flex items-center cursor-pointer p-2 rounded-lg border border-slate-100 hover:bg-slate-50 transition-colors">
                  <input 
                    type="checkbox" 
                    checked={isChecked}
                    onChange={(e) => handleCheckboxChange(opt, e.target.checked)}
                    className="w-4 h-4 text-blue-600 bg-slate-100 border-slate-300 rounded focus:ring-blue-500"
                  />
                  <span className="ml-3 text-slate-700 text-sm font-medium">{opt}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {question.responseType === 'likert' && (
        <div className="mt-4 space-y-4">
          <label className="block text-sm font-semibold text-slate-700 mb-1 text-center">Rate your level of agreement:</label>
          <div className="flex justify-between items-center gap-2 max-w-md mx-auto">
            {[1, 2, 3, 4, 5].map((num) => (
              <label key={num} className="flex flex-col items-center cursor-pointer gap-2 p-2 rounded hover:bg-slate-50 transition-colors">
                <span className="text-xs font-bold text-slate-500">{num}</span>
                <input 
                  type="radio" 
                  name={`q_${question.id}`}
                  value={num}
                  checked={value?.rating === num}
                  onChange={() => handleLikertChange(num)}
                  className="w-5 h-5 text-blue-600 border-slate-300 focus:ring-blue-500"
                />
              </label>
            ))}
          </div>
          <div className="flex justify-between text-xs text-slate-400 max-w-md mx-auto font-medium px-2">
            <span>Strongly Disagree</span>
            <span>Neutral</span>
            <span>Strongly Agree</span>
          </div>
        </div>
      )}

      {question.responseType === 'binary' && (
        <div className="mt-2 space-y-3">
          <label className="block text-sm font-semibold text-slate-700 mb-1">Select response:</label>
          <div className="flex gap-4">
            {['Yes', 'No'].map((opt) => (
              <label key={opt} className="flex items-center cursor-pointer p-3 px-5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors flex-1 md:flex-none justify-center">
                <input 
                  type="radio" 
                  name={`q_${question.id}`}
                  value={opt}
                  checked={value?.binaryValue === opt}
                  onChange={() => handleBinaryChange(opt)}
                  className="w-4 h-4 text-blue-600 bg-slate-100 border-slate-300 focus:ring-blue-500"
                />
                <span className="ml-3 text-slate-700 text-sm font-semibold">{opt}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// --- Media Players for Admin Dashboard ---
const AdminAudioPlayer = ({ submissionId, questionId }) => {
  const [audioSrc, setAudioSrc] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchAudio = async () => {
      setLoading(true);
      try {
        const audioDocId = `${submissionId}_${questionId}`;
        const audioDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'survey_audio', audioDocId);
        const snap = await getDoc(audioDocRef);
        if (isMounted && snap.exists() && snap.data().audioBase64) {
          setAudioSrc(snap.data().audioBase64);
        }
      } catch (err) {
         console.error("Failed to load audio", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchAudio();
    return () => { isMounted = false; };
  }, [submissionId, questionId]);

  if (loading) return <div className="text-xs text-slate-400 mt-2">Loading audio recording...</div>;
  if (!audioSrc) return null;

  return (
    <div className="flex items-center gap-3 mt-2">
      <span className="text-xs font-semibold uppercase text-slate-500">Audio Recording:</span>
      <audio controls src={audioSrc} className="h-8 max-w-full" />
    </div>
  );
};



export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('landing'); // 'landing', 'survey', 'adminLogin', 'adminDashboard'
  const [toast, setToast] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRequestingMic, setIsRequestingMic] = useState(false);

  // Survey State
  const [step, setStep] = useState(1);
  const [activeRecorderId, setActiveRecorderId] = useState(null);
  const [formData, setFormData] = useState({});

  // Admin State
  const [adminCreds, setAdminCreds] = useState({ username: '', password: '' });
  const [submissions, setSubmissions] = useState([]);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [adminTab, setAdminTab] = useState('responses');

  // Dynamic Landing Settings State
  const [landingSettings, setLandingSettings] = useState({
    title: 'Qualitative Questionnaire',
    subtitle: 'Work Ability of Doctors in Tertiary Hospitals',
    description: 'This study aims to understand doctors’ experiences related to job demands, workplace resources, and occupational stress. Your participation involves demographic questions and recorded verbal responses to interview prompts.'
  });

  // Dynamic Sections State
  const [sections, setSections] = useState([]);
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [sectionForm, setSectionForm] = useState({
    title: ''
  });

  // Dynamic Questions State
  const [questions, setQuestions] = useState([]);
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [questionForm, setQuestionForm] = useState({
    sectionId: '',
    title: '',
    promptsText: '',
    responseType: 'audio',
    mediaType: 'none',
    mediaUrl: '',
    mediaFileBase64: '',
    optionsText: ''
  });

  // Fetch dynamic landing page settings from Firestore
  const fetchLandingSettings = async () => {
    try {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'metadata', 'landing');
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setLandingSettings(docSnap.data());
      } else {
        const defaultSettings = {
          title: 'Qualitative Questionnaire',
          subtitle: 'Work Ability of Doctors in Tertiary Hospitals',
          description: 'This study aims to understand doctors’ experiences related to job demands, workplace resources, and occupational stress. Your participation involves demographic questions and recorded verbal responses to interview prompts.'
        };
        await setDoc(docRef, defaultSettings);
        setLandingSettings(defaultSettings);
      }
    } catch (err) {
      console.error("Error fetching landing settings:", err);
    }
  };

  const handleSaveLandingSettings = async (e) => {
    e.preventDefault();
    try {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'metadata', 'landing');
      await setDoc(docRef, landingSettings);
      showToast("Landing settings saved successfully", "success");
    } catch (err) {
      console.error("Save landing settings error:", err);
      showToast("Failed to save landing settings", "error");
    }
  };

  // Fetch dynamic sections and questions from Firestore, seed defaults if empty
  const fetchSectionsAndQuestions = async () => {
    try {
      const sectionsRef = collection(db, 'artifacts', appId, 'public', 'data', 'sections');
      const questionsRef = collection(db, 'artifacts', appId, 'public', 'data', 'questions');

      // Fetch Sections
      const sectionsSnapshot = await getDocs(query(sectionsRef));
      let loadedSections = sectionsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Fetch Questions
      const questionsSnapshot = await getDocs(query(questionsRef));
      let loadedQuestions = questionsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Seed if empty
      if (loadedSections.length === 0) {
        const batch = writeBatch(db);
        const defaultSections = [
          { id: 'section_demographics', title: 'Section A: Demographics', order: 1 },
          { id: 'section_employment', title: 'Section B: Employment Details', order: 2 },
          { id: 'section_interview', title: 'Section C: Interview Guide', order: 3 }
        ];
        defaultSections.forEach(s => {
          batch.set(doc(sectionsRef, s.id), s);
        });

        const defaultQuestions = [
          // Section A (Demographics)
          { id: 'gender', sectionId: 'section_demographics', title: 'Gender', responseType: 'single_choice', options: ['Male', 'Female', 'Others'], order: 1 },
          { id: 'age', sectionId: 'section_demographics', title: 'Age', responseType: 'single_choice', options: ['20–35', '36–50', '51+'], order: 2 },
          { id: 'maritalStatus', sectionId: 'section_demographics', title: 'Marital Status', responseType: 'single_choice', options: ['Single', 'Married', 'Divorced', 'Widowed'], order: 3 },
          
          // Section B (Employment)
          { id: 'experience', sectionId: 'section_employment', title: 'Experience', responseType: 'single_choice', options: ['≤5 years', '6–10 years', '11–15 years', '15+ years'], order: 1 },
          { id: 'department', sectionId: 'section_employment', title: 'Department', responseType: 'single_choice', options: ['Clinical', 'Non-clinical'], order: 2 },
          { id: 'specialization', sectionId: 'section_employment', title: 'Specialization', responseType: 'single_choice', options: ['Medicine and associated specialties', 'Surgery and associated specialties', 'Emergency and Critical Care', 'Diagnostics and associated specialties', 'Others'], order: 3 },
          { id: 'employmentType', sectionId: 'section_employment', title: 'Employment Type', responseType: 'single_choice', options: ['Full-time', 'Part-time', 'Contractual'], order: 4 },
          { id: 'seniority', sectionId: 'section_employment', title: 'Seniority', responseType: 'single_choice', options: ['Resident / Junior Doctor', 'Senior Resident / Assistant Professor', 'Head of Department / Consultant / Associate Professor / Professor'], order: 5 },
          { id: 'hospitalType', sectionId: 'section_employment', title: 'Hospital Type', responseType: 'single_choice', options: ['Public', 'Private'], order: 6 },
          
          // Section C (Interview Guide)
          {
            id: 'themeA',
            sectionId: 'section_interview',
            title: 'A. Understanding Job Demands',
            prompts: [
              "Can you walk me through a typical workday in your role?",
              "What kinds of tasks or responsibilities occupy most of your time?",
              "Which aspects of your work require the most attention or effort?",
              "How do you experience the pace and volume of work in your current role?",
              "How would you describe the expectations placed on you by patients, colleagues, and the organization?"
            ],
            mediaType: 'none',
            mediaUrl: '',
            responseType: 'audio',
            order: 1
          },
          {
            id: 'themeB',
            sectionId: 'section_interview',
            title: 'B. Lived Experience of Work and Well-being',
            prompts: [
              "How does your work usually make you feel at the end of a typical day?",
              "In what ways, if any, does your work affect your energy levels, mood, or physical well-being?",
              "Are there particular situations at work that you find emotionally or mentally engaging?",
              "How do you usually feel during particularly busy or demanding periods?"
            ],
            mediaType: 'none',
            mediaUrl: '',
            responseType: 'audio',
            order: 2
          },
          {
            id: 'themeC',
            sectionId: 'section_interview',
            title: 'C. Perceived Capacity and Work Ability',
            prompts: [
              "How would you describe your ability to carry out your responsibilities effectively?",
              "Are there times when you feel more effective or less effective at work? What tends to influence that?",
              "How do demanding periods at work affect the way you approach your tasks or decisions?",
              "What helps you stay focused and effective during challenging days?"
            ],
            mediaType: 'none',
            mediaUrl: '',
            responseType: 'audio',
            order: 3
          },
          {
            id: 'themeD',
            sectionId: 'section_interview',
            title: 'D. Job Resources and Support Systems',
            prompts: [
              "What kinds of support or resources are available to you in your workplace?",
              "Which of these do you find most helpful in managing your work?",
              "Can you share an experience where support from colleagues, supervisors, or organizational systems made a difference to your work experience?",
              "Are there any resources you wish were more accessible or strengthened in your organization?"
            ],
            mediaType: 'none',
            mediaUrl: '',
            responseType: 'audio',
            order: 4
          },
          {
            id: 'themeE',
            sectionId: 'section_interview',
            title: 'E. Interplay Between Demands, Resources, and Work Ability',
            prompts: [
              "When you reflect on days that go particularly well, what seems to be different about those days?",
              "How do you think your work environment influences how you experience pressure or challenge?",
              "In your view, what factors shape how work demands affect your performance and well-being?",
              "How would you describe the relationship between your workload, the support you receive, and your ability to work effectively?"
            ],
            mediaType: 'none',
            mediaUrl: '',
            responseType: 'audio',
            order: 5
          }
        ];

        defaultQuestions.forEach(item => {
          const docRef = doc(questionsRef, item.id);
          batch.set(docRef, item);
        });

        await batch.commit();
        loadedSections = [...defaultSections];
        loadedQuestions = [...defaultQuestions];
      }

      loadedSections.sort((a, b) => (a.order || 0) - (b.order || 0));
      loadedQuestions.sort((a, b) => (a.order || 0) - (b.order || 0));

      setSections(loadedSections);
      setQuestions(loadedQuestions);
    } catch (err) {
      console.error("Error fetching sections/questions:", err);
      showToast("Error loading survey configuration, using defaults", "error");
    }
  };

  // Initialize Auth
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth init error:", err);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  // Fetch sections, questions, and landing settings whenever the user is logged in
  useEffect(() => {
    if (user) {
      fetchSectionsAndQuestions();
      fetchLandingSettings();
    }
  }, [user]);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
  };

  // --- Handlers ---

  const handleQuestionResponseChange = (questionId, value) => {
    setFormData(prev => ({
      ...prev,
      [questionId]: value
    }));
  };

  const submitSurvey = async () => {
    if (!user) {
      showToast('Authentication error. Please try reloading.', 'error');
      return;
    }
    
    if (activeRecorderId !== null) {
      showToast('Please stop your active recording before submitting.', 'error');
      return;
    }
    
    setIsSubmitting(true);
    try {
      const publicDataRef = collection(db, 'artifacts', appId, 'public', 'data', COLLECTION_NAME);
      const newDocRef = doc(publicDataRef); // generate reference first to get ID
      
      const responsesWithoutMedia = {};
      const audioDocsToSave = [];
      const videoDocsToSave = [];

      // Extract Base64 audio into separate docs to avoid the 1MB Firestore limit
      for (const q of questions) {
        const qData = formData[q.id];
        if (qData) {
          responsesWithoutMedia[q.id] = {
            transcript: qData.transcript || '',
            selectedOption: qData.selectedOption || '',
            selectedOptions: qData.selectedOptions || [],
            rating: qData.rating || '',
            binaryValue: qData.binaryValue || ''
          };
          if (qData.audioBase64) {
            audioDocsToSave.push({
              questionId: q.id,
              audioBase64: qData.audioBase64
            });
          }
          if (qData.videoBase64) {
            videoDocsToSave.push({
              questionId: q.id,
              videoBase64: qData.videoBase64
            });
          }
        }
      }

      const payload = {
        userId: user.uid,
        timestamp: serverTimestamp(),
        responses: responsesWithoutMedia
      };

      // 1. Save metadata and transcripts
      await setDoc(newDocRef, payload);

      // 2. Save heavy audio files into separate documents using a secondary collection
      for (const audio of audioDocsToSave) {
        const audioDocId = `${newDocRef.id}_${audio.questionId}`;
        const audioDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'survey_audio', audioDocId);
        await setDoc(audioDocRef, {
          audioBase64: audio.audioBase64
        });
      }

      // 3. Save heavy video files into separate documents using a secondary collection
      for (const video of videoDocsToSave) {
        const videoDocId = `${newDocRef.id}_${video.questionId}`;
        const videoDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'survey_video', videoDocId);
        await setDoc(videoDocRef, {
          videoBase64: video.videoBase64
        });
      }

      showToast('Survey submitted successfully! Thank you.', 'success');
      setView('landing');
      // Reset form
      setFormData({});
      setStep(1);
    } catch (err) {
      console.error("Submission error:", err);
      showToast('Error submitting survey. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    if (adminCreds.username === 'admin' && adminCreds.password === 'admin0010') {
      setView('adminDashboard');
      fetchSubmissions();
      setAdminCreds({ username: '', password: '' });
    } else {
      showToast('Invalid credentials', 'error');
    }
  };

  const fetchSubmissions = async () => {
    if (!user) return;
    try {
      const publicDataRef = collection(db, 'artifacts', appId, 'public', 'data', COLLECTION_NAME);
      const q = query(publicDataRef); // No complex queries
      const querySnapshot = await getDocs(q);
      
      const data = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        // Convert timestamp to date locally
        date: doc.data().timestamp?.toDate() || new Date()
      }));
      
      // Sort locally
      data.sort((a, b) => b.date - a.date);
      setSubmissions(data);
    } catch (err) {
      console.error("Fetch error:", err);
      showToast('Error fetching data', 'error');
    }
  };

  const deleteSubmission = async (id) => {
    if (window.confirm("Are you sure you want to delete this response? This action cannot be undone.")) {
      try {
        const publicDataRef = collection(db, 'artifacts', appId, 'public', 'data', COLLECTION_NAME);
        await deleteDoc(doc(publicDataRef, id));
        
        // Clean up associated audio and video documents
        // We delete based on keys in the survey response we are deleting or from the active questions list
        const activeIds = new Set([
          ...questions.map(q => q.id),
          'themeA', 'themeB', 'themeC', 'themeD', 'themeE' // include defaults
        ]);
        for (const qId of activeIds) {
           try {
             await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'survey_audio', `${id}_${qId}`));
             await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'survey_video', `${id}_${qId}`));
           } catch(e) {}
        }

        showToast('Response deleted successfully', 'success');
        if (selectedSubmission?.id === id) {
          setSelectedSubmission(null);
        }
        fetchSubmissions();
      } catch (err) {
        console.error("Delete error:", err);
        showToast("Error deleting response", "error");
      }
    }
  };

  const getResponseValue = (submission, questionId) => {
    if (submission.responses?.[questionId]) {
      return submission.responses[questionId];
    }
    if (submission.sectionA?.[questionId]) {
      const val = submission.sectionA[questionId];
      return typeof val === 'object' ? val : { selectedOption: val };
    }
    if (submission.sectionB?.[questionId]) {
      const val = submission.sectionB[questionId];
      return typeof val === 'object' ? val : { selectedOption: val };
    }
    if (submission.sectionC?.[questionId]) {
      return submission.sectionC[questionId];
    }
    return null;
  };

  const generateCSV = () => {
    if (submissions.length === 0) return;

    // Dynamic headers based on questions
    const baseHeaders = ['Submission ID', 'Date', 'User ID'];
    const questionCSVHeaders = questions.map(q => `"${q.title.replace(/"/g, '""')} (${q.id})"`);
    const headers = [...baseHeaders, ...questionCSVHeaders];

    const rows = submissions.map(sub => {
      const baseRow = [
        sub.id,
        sub.date ? sub.date.toLocaleString() : '',
        sub.userId || ''
      ];
      
      const questionValues = questions.map(q => {
        const resp = getResponseValue(sub, q.id);
        let cellVal = '';
        if (resp) {
          if (q.responseType === 'text' || q.responseType === 'audio') {
            cellVal = resp.transcript || '';
          } else if (q.responseType === 'single_choice' || q.responseType === 'binary') {
            cellVal = resp.selectedOption || resp.binaryValue || '';
          } else if (q.responseType === 'multi_choice') {
            cellVal = (resp.selectedOptions || []).join(', ');
          } else if (q.responseType === 'likert') {
            cellVal = resp.rating ? String(resp.rating) : '';
          }
        }
        return `"${cellVal.replace(/"/g, '""')}"`;
      });

      return [...baseRow, ...questionValues];
    });

    const csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n" 
      + rows.map(e => e.join(",")).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "survey_responses.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const generateXLSX = () => {
    if (submissions.length === 0) return;

    // Dynamic headers based on questions
    const baseHeaders = ['Submission ID', 'Date', 'User ID'];
    const questionHeaders = questions.map(q => `${q.title} (${q.id})`);
    const headers = [...baseHeaders, ...questionHeaders];

    const rows = submissions.map(sub => {
      const baseRow = [
        sub.id,
        sub.date ? sub.date.toLocaleString() : '',
        sub.userId || ''
      ];
      
      const questionValues = questions.map(q => {
        const resp = getResponseValue(sub, q.id);
        if (resp) {
          if (q.responseType === 'text' || q.responseType === 'audio') {
            return resp.transcript || '';
          } else if (q.responseType === 'single_choice' || q.responseType === 'binary') {
            return resp.selectedOption || resp.binaryValue || '';
          } else if (q.responseType === 'multi_choice') {
            return (resp.selectedOptions || []).join(', ');
          } else if (q.responseType === 'likert') {
            return resp.rating || '';
          }
        }
        return '';
      });

      return [...baseRow, ...questionValues];
    });

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Responses");
    
    const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "survey_responses.xlsx";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleStartSurvey = async () => {
    setIsRequestingMic(true);
    try {
      // Request microphone permission before allowing the user to load the survey
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Stop the tracks immediately since we only wanted to secure permission at this stage
      stream.getTracks().forEach(track => track.stop());
      setView('survey');
    } catch (err) {
      console.error("Microphone permission denied:", err);
      showToast("Microphone permission is required to complete the interview section. Please allow access in your browser to proceed.", "error");
    } finally {
      setIsRequestingMic(false);
    }
  };

  // --- Question CRUD Handlers ---

  const handleAddQuestionClick = () => {
    setEditingQuestion(null);
    setQuestionForm({
      sectionId: sections[0]?.id || '',
      title: '',
      promptsText: '',
      responseType: 'audio',
      mediaType: 'none',
      mediaUrl: '',
      mediaFileBase64: '',
      optionsText: ''
    });
    setShowQuestionModal(true);
  };

  const handleEditQuestionClick = (q) => {
    setEditingQuestion(q);
    setQuestionForm({
      sectionId: q.sectionId || sections[0]?.id || '',
      title: q.title || '',
      promptsText: q.prompts ? q.prompts.join('\n') : '',
      responseType: q.responseType || 'audio',
      mediaType: q.mediaType || 'none',
      mediaUrl: q.mediaUrl || '',
      mediaFileBase64: '',
      optionsText: q.options ? q.options.join('\n') : ''
    });
    setShowQuestionModal(true);
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    if (!questionForm.title.trim()) {
      showToast("Question title is required", "error");
      return;
    }
    if (!questionForm.sectionId) {
      showToast("Section assignment is required", "error");
      return;
    }

    try {
      const questionsRef = collection(db, 'artifacts', appId, 'public', 'data', 'questions');
      const prompts = questionForm.promptsText
        .split('\n')
        .map(p => p.trim())
        .filter(p => p.length > 0);

      const options = questionForm.optionsText
        .split('\n')
        .map(o => o.trim())
        .filter(o => o.length > 0);

      let finalMediaUrl = questionForm.mediaUrl;
      if (questionForm.mediaType !== 'none' && questionForm.mediaFileBase64) {
        finalMediaUrl = questionForm.mediaFileBase64;
      }

      if (editingQuestion) {
        // Edit existing
        const docRef = doc(questionsRef, editingQuestion.id);
        await setDoc(docRef, {
          sectionId: questionForm.sectionId,
          title: questionForm.title.trim(),
          prompts,
          responseType: questionForm.responseType,
          mediaType: questionForm.mediaType,
          mediaUrl: questionForm.mediaType === 'none' ? '' : finalMediaUrl,
          options,
          order: editingQuestion.order || 1
        }, { merge: true });
        showToast("Question updated successfully", "success");
      } else {
        // Create new
        const newDocRef = doc(questionsRef);
        const nextOrder = questions.length > 0 ? Math.max(...questions.map(q => q.order || 0)) + 1 : 1;
        await setDoc(newDocRef, {
          sectionId: questionForm.sectionId,
          title: questionForm.title.trim(),
          prompts,
          responseType: questionForm.responseType,
          mediaType: questionForm.mediaType,
          mediaUrl: questionForm.mediaType === 'none' ? '' : finalMediaUrl,
          options,
          order: nextOrder
        });
        showToast("Question added successfully", "success");
      }

      setShowQuestionModal(false);
      fetchSectionsAndQuestions();
    } catch (err) {
      console.error("Save question error:", err);
      showToast("Failed to save question", "error");
    }
  };

  const handleDeleteQuestion = async (qId) => {
    if (window.confirm("Are you sure you want to delete this question? Past survey responses for this question will remain in the database, but it will be removed from the survey form and export files.")) {
      try {
        const questionsRef = collection(db, 'artifacts', appId, 'public', 'data', 'questions');
        await deleteDoc(doc(questionsRef, qId));
        showToast("Question deleted successfully", "success");
        fetchSectionsAndQuestions();
      } catch (err) {
        console.error("Delete question error:", err);
        showToast("Failed to delete question", "error");
      }
    }
  };

  const handleMoveQuestion = async (globalIndex, direction) => {
    const currentQ = questions[globalIndex];
    if (!currentQ) return;

    const sectionQuestions = questions.filter(q => q.sectionId === currentQ.sectionId);
    const inSecIdx = sectionQuestions.findIndex(q => q.id === currentQ.id);

    if (direction === 'up' && inSecIdx === 0) return;
    if (direction === 'down' && inSecIdx === sectionQuestions.length - 1) return;

    const swapQ = sectionQuestions[direction === 'up' ? inSecIdx - 1 : inSecIdx + 1];
    if (!swapQ) return;

    try {
      const questionsRef = collection(db, 'artifacts', appId, 'public', 'data', 'questions');
      const batch = writeBatch(db);

      const currentOrder = currentQ.order || 0;
      const swapOrder = swapQ.order || 0;

      batch.set(doc(questionsRef, currentQ.id), { order: swapOrder }, { merge: true });
      batch.set(doc(questionsRef, swapQ.id), { order: currentOrder }, { merge: true });

      await batch.commit();
      fetchSectionsAndQuestions();
    } catch (err) {
      console.error("Move question error:", err);
      showToast("Failed to reorder questions", "error");
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      setQuestionForm(prev => ({
        ...prev,
        mediaFileBase64: reader.result
      }));
    };
    reader.onerror = (error) => {
      console.error("Error reading file:", error);
      showToast("Error uploading file", "error");
    };
  };

  // --- Dynamic Sections CRUD Handlers ---

  const handleAddSectionClick = () => {
    setEditingSection(null);
    setSectionForm({
      title: ''
    });
    setShowSectionModal(true);
  };

  const handleEditSectionClick = (s) => {
    setEditingSection(s);
    setSectionForm({
      title: s.title || ''
    });
    setShowSectionModal(true);
  };

  const handleSaveSection = async (e) => {
    e.preventDefault();
    if (!sectionForm.title.trim()) {
      showToast("Section title is required", "error");
      return;
    }

    try {
      const sectionsRef = collection(db, 'artifacts', appId, 'public', 'data', 'sections');
      if (editingSection) {
        const docRef = doc(sectionsRef, editingSection.id);
        await setDoc(docRef, {
          title: sectionForm.title.trim(),
          order: editingSection.order || 1
        }, { merge: true });
        showToast("Section updated successfully", "success");
      } else {
        const newDocRef = doc(sectionsRef);
        const nextOrder = sections.length > 0 ? Math.max(...sections.map(s => s.order || 0)) + 1 : 1;
        await setDoc(newDocRef, {
          title: sectionForm.title.trim(),
          order: nextOrder
        });
        showToast("Section added successfully", "success");
      }

      setShowSectionModal(false);
      fetchSectionsAndQuestions();
    } catch (err) {
      console.error("Save section error:", err);
      showToast("Failed to save section", "error");
    }
  };

  const handleDeleteSection = async (sId) => {
    const linkedQuestions = questions.filter(q => q.sectionId === sId);
    if (linkedQuestions.length > 0) {
      showToast(`Cannot delete section. Please delete or reassign all questions in it first.`, "error");
      return;
    }

    if (window.confirm("Are you sure you want to delete this section?")) {
      try {
        const sectionsRef = collection(db, 'artifacts', appId, 'public', 'data', 'sections');
        await deleteDoc(doc(sectionsRef, sId));
        showToast("Section deleted successfully", "success");
        fetchSectionsAndQuestions();
      } catch (err) {
        console.error("Delete section error:", err);
        showToast("Failed to delete section", "error");
      }
    }
  };

  const handleMoveSection = async (index, direction) => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === sections.length - 1) return;

    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    const currentS = sections[index];
    const swapS = sections[swapIndex];

    try {
      const sectionsRef = collection(db, 'artifacts', appId, 'public', 'data', 'sections');
      const batch = writeBatch(db);

      const currentOrder = currentS.order || 0;
      const swapOrder = swapS.order || 0;

      batch.set(doc(sectionsRef, currentS.id), { order: swapOrder }, { merge: true });
      batch.set(doc(sectionsRef, swapS.id), { order: currentOrder }, { merge: true });

      await batch.commit();
      fetchSectionsAndQuestions();
    } catch (err) {
      console.error("Move section error:", err);
      showToast("Failed to reorder sections", "error");
    }
  };

  // --- Views ---

  const renderLanding = () => (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
      <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-blue-600 p-8 text-center">
          <FileText className="w-16 h-16 text-white mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-white mb-2">{landingSettings.title}</h1>
          <p className="text-blue-100">{landingSettings.subtitle}</p>
        </div>
        <div className="p-8">
          <p className="text-slate-600 mb-6 text-center whitespace-pre-wrap">
            {landingSettings.description}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button 
              onClick={handleStartSurvey}
              disabled={isRequestingMic}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg shadow-md transition-colors flex justify-center items-center disabled:opacity-70 disabled:cursor-wait"
            >
              {isRequestingMic ? 'Requesting Mic Access...' : 'Start Survey'}
            </button>
          </div>
        </div>
      </div>
      <button 
        onClick={() => setView('adminLogin')}
        className="fixed bottom-4 right-4 text-xs text-slate-400 hover:text-slate-600 transition-colors flex items-center bg-white/80 p-2 rounded-lg backdrop-blur-sm shadow-sm z-10"
      >
        <Lock className="w-3 h-3 mr-1" /> Researcher Access
      </button>
    </div>
  );

  const renderSurvey = () => {
    if (sections.length === 0) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="text-slate-500 font-semibold">Loading survey questionnaire...</div>
        </div>
      );
    }

    const currentSection = sections[step - 1];
    const stepQuestions = currentSection ? questions.filter(q => q.sectionId === currentSection.id) : [];
    
    // Dynamic validation for the current step
    const isCurrentStepValid = stepQuestions.every(q => {
      const val = formData[q.id];
      if (!val) return false;
      if (q.responseType === 'single_choice' || q.responseType === 'binary') {
        return val.selectedOption !== undefined && val.selectedOption !== '';
      }
      if (q.responseType === 'multi_choice') {
        return val.selectedOptions && val.selectedOptions.length > 0;
      }
      if (q.responseType === 'likert') {
        return val.rating !== undefined && val.rating !== '';
      }
      if (q.responseType === 'text' || q.responseType === 'audio') {
        return val.transcript !== undefined && val.transcript.trim() !== '';
      }
      return false;
    });

    const isLastStep = step === sections.length;

    return (
      <div className="min-h-screen bg-slate-50 p-4 md:p-8">
        <div className="max-w-3xl mx-auto">
          {/* Header & Progress */}
          <div className="mb-8">
            <button onClick={() => setView('landing')} className="text-blue-600 hover:underline mb-4 inline-block">&larr; Back to Home</button>
            <h2 className="text-2xl font-bold text-slate-800">Survey Form</h2>
            <div className="flex items-center mt-4 flex-wrap gap-1">
              {sections.map((sec, idx) => {
                const num = idx + 1;
                return (
                  <React.Fragment key={sec.id}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${step >= num ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
                      {num}
                    </div>
                    {num < sections.length && (
                      <div className={`flex-1 min-w-[20px] h-1 ${step > num ? 'bg-blue-600' : 'bg-slate-200'}`} />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
            <div className="flex justify-between mt-2 text-[10px] text-slate-500 font-semibold flex-wrap gap-2">
              {sections.map(sec => (
                <span key={sec.id} className="truncate max-w-[120px]">{sec.title.replace(/^Section \w+:\s*/i, '')}</span>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-md p-6 md:p-8">
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="mb-6">
                <h3 className="text-xl font-bold text-slate-800 border-b pb-2 mb-2">{currentSection?.title}</h3>
                {isLastStep && (
                  <div className="bg-blue-50 border-l-4 border-blue-500 p-4 mb-6 rounded-r-lg shadow-sm">
                    <p className="text-blue-800 text-sm font-medium flex items-start">
                      <AlertCircle className="w-5 h-5 mr-2 shrink-0 text-blue-600" />
                      <span>Note: You can answer each question using its configured response style (writing, audio recording, rating, or choices). Only one recording can be active at a time.</span>
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-6">
                {stepQuestions.map((q) => (
                  <QuestionCard 
                    key={q.id}
                    question={q}
                    value={formData[q.id] || {}}
                    activeRecorderId={activeRecorderId}
                    setActiveRecorderId={setActiveRecorderId}
                    onChange={(data) => handleQuestionResponseChange(q.id, data)}
                    onError={(msg) => showToast(msg, 'error')}
                  />
                ))}
                
                {stepQuestions.length === 0 && (
                  <div className="text-slate-400 text-center py-8">
                    No questions configured for this section.
                  </div>
                )}
              </div>

              {isLastStep && stepQuestions.length > 0 && (
                <div className="mt-8 bg-amber-50 border-l-4 border-amber-500 p-4 mb-6 rounded-r-lg shadow-sm">
                  <p className="text-amber-800 text-sm font-medium flex items-start">
                    <AlertCircle className="w-5 h-5 mr-2 shrink-0 text-amber-600" />
                    <span>Final Check: Before submitting, please verify that your responses and auto-transcripts are correct. You can edit text responses manually. Ensure all active recordings are stopped.</span>
                  </p>
                </div>
              )}

              <div className="flex justify-between mt-8">
                {step > 1 ? (
                  <button 
                    onClick={() => setStep(step - 1)} 
                    className="flex items-center px-6 py-2 rounded-lg font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5 mr-1" /> Back
                  </button>
                ) : (
                  <div />
                )}

                {!isLastStep ? (
                  <button 
                    onClick={() => setStep(step + 1)} 
                    disabled={!isCurrentStepValid}
                    className={`flex items-center px-6 py-2 rounded-lg font-medium transition-colors ${isCurrentStepValid ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}
                  >
                    Next <ChevronRight className="w-5 h-5 ml-1" />
                  </button>
                ) : (
                  <button 
                    onClick={submitSurvey} 
                    disabled={!isCurrentStepValid || isSubmitting || activeRecorderId !== null}
                    className="flex items-center px-8 py-3 rounded-lg font-bold text-white bg-green-600 hover:bg-green-700 transition-all shadow-md disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? 'Submitting...' : <><Save className="w-5 h-5 mr-2" /> Submit Responses</>}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderAdminLogin = () => (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex justify-center mb-6">
          <div className="p-4 bg-slate-100 rounded-full">
            <Lock className="w-8 h-8 text-slate-700" />
          </div>
        </div>
        <h2 className="text-2xl font-bold text-center text-slate-800 mb-6">Researcher Access</h2>
        <form onSubmit={handleAdminLogin}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">Username</label>
            <input 
              type="text" 
              required
              className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              value={adminCreds.username}
              onChange={e => setAdminCreds({...adminCreds, username: e.target.value})}
            />
          </div>
          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input 
              type="password" 
              required
              className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              value={adminCreds.password}
              onChange={e => setAdminCreds({...adminCreds, password: e.target.value})}
            />
          </div>
          <button type="submit" className="w-full bg-slate-800 text-white font-bold py-3 rounded-lg hover:bg-slate-900 transition-colors">
            Login
          </button>
        </form>
        <button onClick={() => setView('landing')} className="w-full mt-4 text-slate-500 hover:text-slate-800 text-sm">
          Return to Home
        </button>
      </div>
    </div>
  );

  const renderAdminDashboard = () => {
    const totalSubmissions = submissions.length;
    
    // Calculate distributions for report
    const getDistribution = (section, field) => {
      const counts = {};
      submissions.forEach(sub => {
        let val = sub[section]?.[field];
        if (field === 'specialization' && val === 'Others') {
          val = `Others: ${sub[section]?.specializationOther || 'Unspecified'}`;
        }
        if (!val) val = 'Unknown';
        counts[val] = (counts[val] || 0) + 1;
      });
      return Object.entries(counts).sort((a,b) => b[1] - a[1]);
    };

    const getDynamicDistribution = (q) => {
      const counts = {};
      submissions.forEach(sub => {
        const resp = getResponseValue(sub, q.id);
        if (!resp) {
          counts['No response'] = (counts['No response'] || 0) + 1;
          return;
        }

        if (q.responseType === 'single_choice' || q.responseType === 'binary') {
          const val = resp.selectedOption || resp.binaryValue || 'No response';
          counts[val] = (counts[val] || 0) + 1;
        } else if (q.responseType === 'multi_choice') {
          const vals = resp.selectedOptions || [];
          if (vals.length === 0) {
            counts['No response'] = (counts['No response'] || 0) + 1;
          } else {
            vals.forEach(val => {
              counts[val] = (counts[val] || 0) + 1;
            });
          }
        } else if (q.responseType === 'likert') {
          const val = resp.rating ? `${resp.rating} / 5` : 'No response';
          counts[val] = (counts[val] || 0) + 1;
        } else {
          const val = resp.selectedOption || 'No response';
          counts[val] = (counts[val] || 0) + 1;
        }
      });

      return Object.entries(counts).sort((a, b) => {
        if (q.responseType === 'likert') {
          const aNum = parseInt(a[0]);
          const bNum = parseInt(b[0]);
          if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum;
        }
        return b[1] - a[1];
      });
    };

    const renderBarChart = (title, data) => (
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
        <h4 className="font-bold text-slate-800 mb-4">{title}</h4>
        <div className="space-y-4">
          {data.map(([label, count]) => {
            const percentage = totalSubmissions > 0 ? Math.round((count / totalSubmissions) * 100) : 0;
            return (
              <div key={label}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-slate-700">{label}</span>
                  <span className="text-slate-500">{count} ({percentage}%)</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5">
                  <div className="bg-blue-600 h-2.5 rounded-full transition-all duration-1000" style={{ width: `${percentage}%` }}></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );

    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-slate-900 text-white p-4 shadow-md flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-blue-400" />
            <h1 className="font-bold text-lg">Researcher Dashboard</h1>
          </div>
          <div className="flex gap-2 sm:gap-4 flex-wrap">
            <button onClick={generateXLSX} className="flex items-center text-sm bg-green-600 hover:bg-green-700 px-3 py-1.5 rounded transition-colors">
              <Download className="w-4 h-4 mr-1.5" /> Export XLSX
            </button>
            <button onClick={generateCSV} className="flex items-center text-sm bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded transition-colors">
              <Download className="w-4 h-4 mr-1.5" /> Export CSV
            </button>
            <button onClick={() => { setView('landing'); setSelectedSubmission(null); }} className="text-sm text-slate-300 hover:text-white px-2">
              Logout
            </button>
          </div>
        </header>

        {/* Tab Navigation */}
        <div className="bg-white border-b border-slate-200 px-6 py-2 flex gap-4 shadow-sm z-10">
          <button 
            onClick={() => setAdminTab('responses')}
            className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-colors ${adminTab === 'responses' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <List className="w-4 h-4 mr-2" /> All Responses
          </button>
          <button 
            onClick={() => setAdminTab('report')}
            className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-colors ${adminTab === 'report' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <BarChart3 className="w-4 h-4 mr-2" /> Summary Report
          </button>
          <button 
            onClick={() => setAdminTab('questions')}
            className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-colors ${adminTab === 'questions' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <Settings className="w-4 h-4 mr-2" /> Manage Questions
          </button>
          <button 
            onClick={() => setAdminTab('landing-settings')}
            className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-colors ${adminTab === 'landing-settings' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <Home className="w-4 h-4 mr-2" /> Landing Settings
          </button>
        </div>

        <div className="flex flex-1 h-[calc(100vh-120px)] overflow-hidden">
          {adminTab === 'responses' ? (
            <>
              {/* Sidebar - List of submissions */}
              <div className="w-1/3 min-w-[300px] bg-white border-r border-slate-200 overflow-y-auto">
                <div className="p-4 bg-slate-50 border-b border-slate-200 font-semibold text-slate-700 flex justify-between items-center">
                  Responses ({submissions.length})
                  <button onClick={fetchSubmissions} className="text-xs text-blue-600 hover:underline">Refresh</button>
                </div>
                {submissions.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-sm">No responses found.</div>
                ) : (
                  <ul>
                    {submissions.map((sub, idx) => (
                      <li 
                        key={sub.id} 
                        onClick={() => setSelectedSubmission(sub)}
                        className={`p-4 border-b border-slate-100 cursor-pointer hover:bg-slate-50 transition-colors ${selectedSubmission?.id === sub.id ? 'bg-blue-50 border-l-4 border-l-blue-600' : ''}`}
                      >
                        <div className="font-medium text-slate-800 text-sm mb-1">
                          Response #{submissions.length - idx}
                        </div>
                        <div className="flex justify-between text-xs text-slate-500">
                          <span>
                            {questions.slice(0, 2).map(q => {
                              const resp = getResponseValue(sub, q.id);
                              return resp?.selectedOption || resp?.binaryValue || (resp?.rating ? `${resp.rating}/5` : null) || (resp?.transcript ? 'Descriptive' : 'N/A');
                            }).filter(Boolean).join(', ')}
                          </span>
                          <span>{sub.date ? sub.date.toLocaleDateString() : 'N/A'}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
 
              {/* Main Content - Submission Details */}
              <div className="flex-1 bg-slate-50 overflow-y-auto p-6 md:p-10">
                {selectedSubmission ? (
                  <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden max-w-4xl mx-auto animate-in fade-in duration-300">
                    <div className="bg-slate-100 p-6 border-b border-slate-200 flex justify-between items-start">
                      <div>
                        <h2 className="text-xl font-bold text-slate-800">Submission Details</h2>
                        <p className="text-sm text-slate-500 mt-1">Submitted: {selectedSubmission.date ? selectedSubmission.date.toLocaleString() : 'N/A'}</p>
                      </div>
                      <button 
                        onClick={() => deleteSubmission(selectedSubmission.id)} 
                        className="text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded text-sm transition-colors flex items-center font-medium"
                      >
                        <Trash2 className="w-4 h-4 mr-1.5" /> Delete Response
                      </button>
                    </div>
                    
                    <div className="p-6 md:p-8 space-y-8">
                      {sections.map(sec => {
                        const secQuestions = questions.filter(q => q.sectionId === sec.id);
                        if (secQuestions.length === 0) return null;
                        
                        const allChoiceBased = secQuestions.every(q => ['single_choice', 'likert', 'binary'].includes(q.responseType));

                        if (allChoiceBased) {
                          return (
                            <section key={sec.id} className="border-b border-slate-100 pb-6 last:border-b-0 last:pb-0">
                              <h3 className="text-lg font-bold text-slate-800 border-b pb-2 mb-4">{sec.title}</h3>
                              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                                {secQuestions.map(q => {
                                  const resp = getResponseValue(selectedSubmission, q.id);
                                  let ans = 'N/A';
                                  if (resp) {
                                    ans = resp.selectedOption || resp.binaryValue || (resp.rating ? `${resp.rating} / 5` : 'N/A');
                                  }
                                  return (
                                    <div key={q.id}>
                                      <span className="text-slate-500 block font-semibold">{q.title}</span>
                                      <span className="font-medium text-slate-700">{ans}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </section>
                          );
                        }

                        return (
                          <section key={sec.id} className="border-b border-slate-100 pb-6 last:border-b-0 last:pb-0">
                            <h3 className="text-lg font-bold text-slate-800 border-b pb-2 mb-4">{sec.title}</h3>
                            <div className="space-y-4">
                              {secQuestions.map(q => {
                                const responseData = getResponseValue(selectedSubmission, q.id);
                                return (
                                  <div key={q.id} className="bg-slate-50 p-4 rounded-lg border border-slate-100 animate-in fade-in duration-350">
                                    <h4 className="font-semibold text-slate-800 text-sm mb-2">{q.title}</h4>
                                    <div className="bg-white p-3 rounded border border-slate-200 min-h-[40px] mb-2 shadow-inner text-sm">
                                      {responseData ? (
                                        <div className="text-slate-700">
                                          {(q.responseType === 'text' || q.responseType === 'audio') && (
                                            <p className="whitespace-pre-wrap italic">
                                              {responseData.transcript ? `"${responseData.transcript}"` : <span className="text-slate-400 not-italic">No response or transcript provided.</span>}
                                            </p>
                                          )}
                                          {q.responseType === 'single_choice' && (
                                            <p className="font-medium">Selected Option: <span className="text-blue-600 font-bold">{responseData.selectedOption || 'None'}</span></p>
                                          )}
                                          {q.responseType === 'multi_choice' && (
                                            <p className="font-medium">Selected Options: <span className="text-blue-600 font-bold">{(responseData.selectedOptions || []).join(', ') || 'None'}</span></p>
                                          )}
                                          {q.responseType === 'likert' && (
                                            <p className="font-medium">Rating: <span className="text-blue-600 font-bold">{responseData.rating ? `${responseData.rating} / 5` : 'None'}</span></p>
                                          )}
                                          {q.responseType === 'binary' && (
                                            <p className="font-medium">Response: <span className="text-blue-600 font-bold">{responseData.binaryValue || 'None'}</span></p>
                                          )}
                                        </div>
                                      ) : (
                                        <p className="text-slate-400 italic">No response provided.</p>
                                      )}
                                    </div>
                                    {q.responseType === 'audio' && (
                                      <AdminAudioPlayer submissionId={selectedSubmission.id} questionId={q.id} />
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </section>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-slate-400">
                    <FileText className="w-16 h-16 mb-4 opacity-20" />
                    <p>Select a submission from the sidebar to view details</p>
                  </div>
                )}
              </div>
            </>
          ) : adminTab === 'questions' ? (
            /* Questions & Sections Management View */
            <div className="flex-1 bg-slate-50 overflow-y-auto p-6 md:p-10">
              <div className="max-w-6xl mx-auto space-y-8">
                
                {/* Sections and Questions Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                  
                  {/* Left Column: Sections Management (1/3 width) */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden lg:col-span-1">
                    <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                      <div>
                        <h3 className="text-base font-bold text-slate-800">Survey Sections</h3>
                        <p className="text-[11px] text-slate-500">Configure questionnaire steps/stages.</p>
                      </div>
                      <button 
                        onClick={handleAddSectionClick}
                        className="flex items-center px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm transition-all text-xs"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" /> Add
                      </button>
                    </div>

                    <div className="p-4 divide-y divide-slate-100 max-h-[60vh] overflow-y-auto">
                      {sections.map((sec, idx) => {
                        const secQuestionsCount = questions.filter(q => q.sectionId === sec.id).length;
                        return (
                          <div key={sec.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 animate-in fade-in duration-300">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="bg-slate-100 text-slate-650 text-[9px] px-1.5 py-0.5 rounded font-bold shrink-0">
                                  Step {idx + 1}
                                </span>
                                <span className="text-[10px] text-slate-400 font-semibold shrink-0">
                                  {secQuestionsCount} {secQuestionsCount === 1 ? 'question' : 'questions'}
                                </span>
                              </div>
                              <h4 className="text-sm font-semibold text-slate-800 truncate" title={sec.title}>
                                {sec.title}
                              </h4>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button 
                                disabled={idx === 0}
                                onClick={() => handleMoveSection(idx, 'up')}
                                className="p-1 bg-slate-50 border border-slate-200 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-slate-50 transition-colors"
                                title="Move Up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                disabled={idx === sections.length - 1}
                                onClick={() => handleMoveSection(idx, 'down')}
                                className="p-1 bg-slate-50 border border-slate-200 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-slate-50 transition-colors"
                                title="Move Down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => handleEditSectionClick(sec)}
                                className="p-1 bg-slate-50 border border-slate-200 rounded text-slate-700 hover:bg-slate-100 transition-colors"
                                title="Edit"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button 
                                onClick={() => handleDeleteSection(sec.id)}
                                className="p-1 bg-red-50 border border-red-100 rounded text-red-650 hover:bg-red-100 transition-colors"
                                title="Delete"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      {sections.length === 0 && (
                        <div className="p-6 text-center text-slate-400 text-xs italic">
                          No sections defined. Create a section to begin.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Questions List (2/3 width) */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden lg:col-span-2">
                    <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                      <div>
                        <h3 className="text-base font-bold text-slate-800">Survey Questions</h3>
                        <p className="text-[11px] text-slate-500">Manage prompts, styles, and response structures.</p>
                      </div>
                      <button 
                        onClick={handleAddQuestionClick}
                        className="flex items-center px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm transition-all text-xs"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" /> Add Question
                      </button>
                    </div>

                    <div className="p-6 space-y-8 max-h-[75vh] overflow-y-auto animate-in fade-in duration-300">
                      {sections.map((sec, secIdx) => {
                        const secQuestions = questions.filter(q => q.sectionId === sec.id);
                        return (
                          <div key={sec.id} className="space-y-4">
                            <div className="flex justify-between items-center bg-slate-50 p-2.5 px-3.5 rounded-lg border border-slate-150 shadow-sm">
                              <span className="text-xs font-bold text-slate-700">
                                Step {secIdx + 1}: {sec.title}
                              </span>
                              <span className="text-[10px] bg-slate-200 text-slate-650 px-2 py-0.5 rounded-full font-bold">
                                {secQuestions.length} Questions
                              </span>
                            </div>

                            <div className="divide-y divide-slate-100 pl-2">
                              {secQuestions.map((q, qIdx) => {
                                const sectionQuestionsIndices = questions.map((item, idx) => ({ ...item, globalIdx: idx })).filter(item => item.sectionId === sec.id);
                                const qInSecIdx = sectionQuestionsIndices.findIndex(item => item.id === q.id);
                                return (
                                  <div key={q.id} className="py-4 first:pt-0 last:pb-0 flex justify-between items-start gap-4 animate-in fade-in duration-300">
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                                        <span className="bg-slate-100 text-slate-650 text-[9px] px-1.5 py-0.5 rounded font-bold">
                                          Q{qIdx + 1}
                                        </span>
                                        <span className="bg-blue-50 text-blue-700 text-[9px] px-2 py-0.5 rounded-full font-semibold capitalize">
                                          Style: {(q.responseType || 'audio').replace('_', ' ')}
                                        </span>
                                        {q.mediaType && q.mediaType !== 'none' && (
                                          <span className="bg-purple-50 text-purple-700 text-[9px] px-2 py-0.5 rounded-full font-semibold capitalize">
                                            Media: {q.mediaType}
                                          </span>
                                        )}
                                      </div>
                                      <h4 className="text-sm font-semibold text-slate-800 mb-1.5">{q.title}</h4>
                                      
                                      {q.prompts && q.prompts.length > 0 && (
                                        <ul className="list-disc pl-5 text-[11px] text-slate-500 space-y-0.5">
                                          {q.prompts.map((p, i) => (
                                            <li key={i} className="truncate max-w-xl">{p}</li>
                                          ))}
                                        </ul>
                                      )}
                                      
                                      {(q.responseType === 'single_choice' || q.responseType === 'multi_choice') && q.options && q.options.length > 0 && (
                                        <div className="mt-2 flex flex-wrap gap-1 items-center">
                                          <span className="text-[9px] font-bold text-slate-400 mr-1">Choices:</span>
                                          {q.options.map((opt, i) => (
                                            <span key={i} className="bg-slate-100 text-slate-600 text-[9px] px-1.5 py-0.5 rounded border border-slate-200 font-medium">
                                              {opt}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>

                                    <div className="flex gap-2 shrink-0">
                                      <div className="flex gap-1">
                                        <button 
                                          disabled={qInSecIdx === 0}
                                          onClick={() => handleMoveQuestion(sectionQuestionsIndices[qInSecIdx].globalIdx, 'up')}
                                          className="p-1 bg-slate-50 border border-slate-200 rounded text-slate-650 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-slate-50 transition-colors"
                                          title="Move Up"
                                        >
                                          <ArrowUp className="w-3.5 h-3.5" />
                                        </button>
                                        <button 
                                          disabled={qInSecIdx === sectionQuestionsIndices.length - 1}
                                          onClick={() => handleMoveQuestion(sectionQuestionsIndices[qInSecIdx].globalIdx, 'down')}
                                          className="p-1 bg-slate-50 border border-slate-200 rounded text-slate-650 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-slate-50 transition-colors"
                                          title="Move Down"
                                        >
                                          <ArrowDown className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                      <button 
                                        onClick={() => handleEditQuestionClick(q)}
                                        className="flex items-center p-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded border border-slate-200 transition-colors"
                                        title="Edit Question"
                                      >
                                        <Edit2 className="w-3 h-3" />
                                      </button>
                                      <button 
                                        onClick={() => handleDeleteQuestion(q.id)}
                                        className="flex items-center p-1 bg-red-50 hover:bg-red-100 text-red-650 rounded border border-red-100 transition-colors"
                                        title="Delete Question"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                              {secQuestions.length === 0 && (
                                <div className="py-4 text-center text-slate-400 text-xs italic">
                                  No questions in this section. Click "Add Question" to assign one.
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {sections.length === 0 && (
                        <div className="p-6 text-center text-slate-500 text-sm">
                          Create a section first to view and add questions.
                        </div>
                      )}
                    </div>
                  </div>
                </div>

              </div>
            </div>
          ) : adminTab === 'landing-settings' ? (
            /* Landing Page Settings View */
            <div className="flex-1 bg-slate-50 overflow-y-auto p-6 md:p-10">
              <div className="max-w-6xl mx-auto space-y-8">
                <div>
                  <h2 className="text-2xl font-bold text-slate-800">Landing Page Settings</h2>
                  <p className="text-slate-500 mt-1">Configure the survey welcome page details that takers see when starting the survey.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Left Column: Settings Form (5 columns) */}
                  <form onSubmit={handleSaveLandingSettings} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6 lg:col-span-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Survey Title <span className="text-red-500">*</span>
                      </label>
                      <input 
                        type="text"
                        required
                        placeholder="e.g. Qualitative Questionnaire"
                        value={landingSettings.title}
                        onChange={e => setLandingSettings({...landingSettings, title: e.target.value})}
                        className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Survey Subtitle / Institution <span className="text-red-500">*</span>
                      </label>
                      <input 
                        type="text"
                        required
                        placeholder="e.g. Work Ability of Doctors in Tertiary Hospitals"
                        value={landingSettings.subtitle}
                        onChange={e => setLandingSettings({...landingSettings, subtitle: e.target.value})}
                        className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Introduction Description <span className="text-red-500">*</span>
                      </label>
                      <textarea 
                        required
                        rows={8}
                        placeholder="Explain the purpose of the study and provide instructions..."
                        value={landingSettings.description}
                        onChange={e => setLandingSettings({...landingSettings, description: e.target.value})}
                        className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">Supports multi-line formatting. Takers see this before launching.</p>
                    </div>

                    <button 
                      type="submit"
                      className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm transition-all text-sm"
                    >
                      Save Settings
                    </button>
                  </form>

                  {/* Right Column: Live Preview (7 columns) */}
                  <div className="lg:col-span-7 space-y-4 animate-in fade-in duration-300">
                    <span className="text-xs font-bold text-slate-450 uppercase tracking-wider block">Live Survey Taker Preview</span>
                    
                    {/* Mock Landing Page view */}
                    <div className="bg-slate-100 p-8 rounded-2xl border border-dashed border-slate-300 flex justify-center items-center min-h-[400px]">
                      <div className="max-w-md w-full bg-white rounded-2xl shadow-lg overflow-hidden">
                        <div className="bg-blue-600 p-6 text-center text-white">
                          <FileText className="w-12 h-12 text-white/90 mx-auto mb-3" />
                          <h1 className="text-xl font-bold mb-1.5 truncate" title={landingSettings.title}>
                            {landingSettings.title || 'Untitled Questionnaire'}
                          </h1>
                          <p className="text-xs text-blue-100 truncate" title={landingSettings.subtitle}>
                            {landingSettings.subtitle || 'Subtitle / Subheading'}
                          </p>
                        </div>
                        <div className="p-6">
                          <p className="text-slate-650 text-xs mb-6 text-center whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                            {landingSettings.description || 'Provide an introduction to display here.'}
                          </p>
                          <div className="flex gap-4 justify-center">
                            <button 
                              type="button"
                              className="flex-1 bg-blue-600 text-white font-semibold py-2.5 px-4 rounded-lg shadow-md text-xs cursor-not-allowed opacity-80"
                              disabled
                            >
                              Start Survey (Preview)
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          ) : (
            /* Summary Report View */
            <div className="flex-1 bg-slate-50 overflow-y-auto p-6 md:p-10">
              <div className="max-w-5xl mx-auto">
                <div className="mb-8 flex justify-between items-end">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-800">Summary Report</h2>
                    <p className="text-slate-500 mt-1">Aggregated statistics from all qualitative survey responses.</p>
                  </div>
                  <div className="text-right">
                    <div className="text-3xl font-black text-blue-600">{totalSubmissions}</div>
                    <div className="text-sm font-medium text-slate-500 uppercase tracking-wider">Total Responses</div>
                  </div>
                </div>

                {totalSubmissions === 0 ? (
                  <div className="bg-white p-12 rounded-xl border border-slate-200 text-center shadow-sm">
                    <AlertCircle className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-slate-700">No Data Available</h3>
                    <p className="text-slate-500 mt-2">Wait for users to submit responses before generating reports.</p>
                  </div>
                ) : (
                  <div className="space-y-8 animate-in fade-in duration-500">
                    {sections.map(sec => {
                      const secQuestions = questions.filter(q => 
                        q.sectionId === sec.id && 
                        ['single_choice', 'multi_choice', 'likert', 'binary'].includes(q.responseType)
                      );
                      
                      if (secQuestions.length === 0) return null;
                      
                      return (
                        <div key={sec.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
                          <h3 className="text-lg font-bold text-slate-800 border-b pb-3">{sec.title}</h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {secQuestions.map(q => (
                              <React.Fragment key={q.id}>
                                {renderBarChart(q.title, getDynamicDistribution(q))}
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Add/Edit Question Modal */}
        {showQuestionModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
              <div className="bg-slate-100 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                <h3 className="text-lg font-bold text-slate-800">
                  {editingQuestion ? 'Edit Question' : 'Add New Question'}
                </h3>
                <button 
                  onClick={() => setShowQuestionModal(false)}
                  className="text-slate-400 hover:text-slate-600 text-xl font-bold"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleSaveQuestion} className="flex-1 overflow-y-auto p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Assign to Section <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={questionForm.sectionId}
                    onChange={e => setQuestionForm({...questionForm, sectionId: e.target.value})}
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                  >
                    <option value="" disabled>-- Select Section --</option>
                    {sections.map(sec => (
                      <option key={sec.id} value={sec.id}>{sec.title}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Question Title / Title Text <span className="text-red-500">*</span>
                  </label>
                  <input 
                    type="text"
                    required
                    placeholder="e.g. F. Workplace Safety & Culture"
                    value={questionForm.title}
                    onChange={e => setQuestionForm({...questionForm, title: e.target.value})}
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Bullet Prompts (One per line)
                  </label>
                  <textarea 
                    placeholder="e.g. Prompt 1&#10;Prompt 2"
                    rows={4}
                    value={questionForm.promptsText}
                    onChange={e => setQuestionForm({...questionForm, promptsText: e.target.value})}
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-mono"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Provide helpful context or specific questions to display to respondents.</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Response Style</label>
                    <select
                      value={questionForm.responseType}
                      onChange={e => setQuestionForm({...questionForm, responseType: e.target.value})}
                      className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm capitalize"
                    >
                      <option value="audio">Audio Recording + Transcription</option>
                      <option value="text">Written Description (Text Area)</option>
                      <option value="single_choice">Multiple Choice (Single Select)</option>
                      <option value="multi_choice">Multiple Choice (Multi Select)</option>
                      <option value="likert">Agreement Rating Scale (1 to 5)</option>
                      <option value="binary">Binary Choice (Yes / No)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Prompt Media Type</label>
                    <select
                      value={questionForm.mediaType}
                      onChange={e => setQuestionForm({...questionForm, mediaType: e.target.value})}
                      className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm capitalize"
                    >
                      <option value="none">None</option>
                      <option value="audio">Audio Clip</option>
                      <option value="video">Video Clip</option>
                    </select>
                  </div>
                </div>

                {(questionForm.responseType === 'single_choice' || questionForm.responseType === 'multi_choice') && (
                  <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Multiple Choice Options (One per line) <span className="text-red-500">*</span>
                    </label>
                    <textarea 
                      required
                      placeholder="e.g. Option A&#10;Option B&#10;Option C"
                      rows={3}
                      value={questionForm.optionsText}
                      onChange={e => setQuestionForm({...questionForm, optionsText: e.target.value})}
                      className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-mono"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">Specify each choice on a new line.</p>
                  </div>
                )}

                {questionForm.mediaType !== 'none' && (
                  <div className="border border-slate-100 bg-slate-50 p-4 rounded-lg space-y-3">
                    <span className="text-xs font-semibold text-slate-600 block">Configure Prompt Media</span>
                    
                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">Paste Direct Media URL</label>
                      <input 
                        type="url"
                        placeholder="https://example.com/audio.mp3"
                        value={questionForm.mediaUrl}
                        onChange={e => setQuestionForm({...questionForm, mediaUrl: e.target.value, mediaFileBase64: ''})}
                        className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                      />
                    </div>

                    <div className="relative">
                      <div className="absolute inset-0 flex items-center" aria-hidden="true">
                        <div className="w-full border-t border-slate-200"></div>
                      </div>
                      <div className="relative flex justify-center text-xs">
                        <span className="px-2 bg-slate-50 text-slate-400">OR UPLOAD FILE</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">Choose File</label>
                      <input 
                        type="file"
                        accept={questionForm.mediaType === 'video' ? 'video/*' : 'audio/*'}
                        onChange={handleFileChange}
                        className="block w-full text-xs text-slate-500 file:mr-4 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                      />
                      {questionForm.mediaFileBase64 && (
                        <p className="text-[10px] text-green-600 mt-1 font-medium">&#10003; File uploaded successfully.</p>
                      )}
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
                  <button 
                    type="button"
                    onClick={() => setShowQuestionModal(false)}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-50 text-sm font-semibold transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-bold transition-colors shadow-sm"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add/Edit Section Modal */}
        {showSectionModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto animate-in fade-in duration-300">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-300">
              <div className="bg-slate-100 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                <h3 className="text-lg font-bold text-slate-800">
                  {editingSection ? 'Edit Survey Section' : 'Add Survey Section'}
                </h3>
                <button 
                  onClick={() => setShowSectionModal(false)}
                  className="text-slate-400 hover:text-slate-600 text-xl font-bold font-sans"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleSaveSection} className="flex-1 overflow-y-auto p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Section Title <span className="text-red-500">*</span>
                  </label>
                  <input 
                    type="text"
                    required
                    placeholder="e.g. Section A: Demographics"
                    value={sectionForm.title}
                    onChange={e => setSectionForm({...sectionForm, title: e.target.value})}
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
                  <button 
                    type="button"
                    onClick={() => setShowSectionModal(false)}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-slate-650 hover:bg-slate-50 text-sm font-semibold transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-bold transition-colors shadow-sm"
                  >
                    Save Section
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="font-sans text-slate-900 selection:bg-blue-200">
      {view === 'landing' && renderLanding()}
      {view === 'survey' && renderSurvey()}
      {view === 'adminLogin' && renderAdminLogin()}
      {view === 'adminDashboard' && renderAdminDashboard()}
      
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
