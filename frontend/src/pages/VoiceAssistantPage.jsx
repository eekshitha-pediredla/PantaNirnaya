import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ExternalLink,
  Keyboard,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import {
  isSpeechRecognitionSupported,
  speakText,
  startSpeechRecognition,
  stopAllSpeech,
  unlockAudioPlayback,
} from '../services/speech';
import VoiceMicButton from '../components/VoiceMicButton';
import AudioPlayButton from '../components/AudioPlayButton';
import AgentTracePanel from '../components/AgentTracePanel';
import ProfitBreakdownCard from '../components/ProfitBreakdownCard';

export default function VoiceAssistantPage() {
  const { lang, t, farmer, latestRecommendation, setLatestRecommendation, navigate } = useApp();
  const [queryText, setQueryText] = useState(
    'నా దగ్గర 30 క్వింటాళ్ల ధాన్యం ఉంది. ఎక్కడ అమ్మితే ఎక్కువ లాభం వస్తుంది?'
  );
  const [inputMode, setInputMode] = useState('voice');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [activeVoiceProvider, setActiveVoiceProvider] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [audioWarning, setAudioWarning] = useState('');
  const [voiceMeta, setVoiceMeta] = useState(null);
  const [moisturePct, setMoisturePct] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const recognitionRef = useRef(null);

  const speechSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    api
      .getVoiceStatus()
      .then((res) => setVoiceMeta(res))
      .catch(() => null);
    return () => {
      recognitionRef.current?.stop?.();
      stopAllSpeech();
    };
  }, []);

  const handleSpeakReply = async (text, targetLang = lang) => {
    setAudioWarning('');
    await speakText(text, targetLang, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onProvider: (prov) => setActiveVoiceProvider(prov),
      onError: (msg) => setAudioWarning(msg),
    });
  };

  const handleMicToggle = () => {
    setError('');
    setAudioWarning('');
    unlockAudioPlayback();
    stopAllSpeech();

    if (listening) {
      recognitionRef.current?.stop?.();
      setListening(false);
      return;
    }

    if (!speechSupported) {
      setError(
        lang === 'te'
          ? 'ఈ బ్రౌజర్‌లో మైక్ గుర్తింపు అందుబాటులో లేదు. దయచేసి కింద టైప్ చేయండి లేదా నమూనా ప్రశ్న నొక్కండి.'
          : 'Browser speech recognition is unavailable here. Please type or tap any quick question below.'
      );
      setInputMode('text');
      return;
    }

    let finalSpoken = '';
    setInputMode('voice');
    setListening(true);
    recognitionRef.current = startSpeechRecognition({
      lang: lang === 'te' ? 'te-IN' : 'en-IN',
      onResult: (transcript, isFinal) => {
        setQueryText(transcript);
        if (isFinal) finalSpoken = transcript;
      },
      onError: (msg) => {
        setError(msg);
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
        // Automatically answer and talk back when farmer finishes speaking!
        if (finalSpoken.trim()) {
          runQuery(finalSpoken.trim(), 'voice');
        }
      },
    });
  };

  const runQuery = async (customText, mode = inputMode) => {
    const text = (customText ?? queryText).trim();
    if (!text) {
      setError(
        lang === 'te' ? 'దయచేసి ప్రశ్న మాట్లాడండి లేదా టైప్ చేయండి.' : 'Please speak or type a question.'
      );
      return;
    }
    // Unlock HTMLAudioElement synchronously inside the click handler before any await!
    unlockAudioPlayback();
    setLoading(true);
    setError('');
    setAudioWarning('');
    try {
      const res = await api.askAssistant({
        query_text: text,
        farmer_id: farmer?.id,
        district: farmer?.district || 'East Godavari',
        village: farmer?.village || '',
        moisture_pct: moisturePct ? Number(moisturePct) : null,
        language: lang,
        input_mode: mode,
      });
      setLatestRecommendation(res);
      const replyText = lang === 'te' ? res.explanation_te : res.explanation_en;
      setChatHistory((prev) => [
        {
          id: res.id,
          question: text,
          answer: replyText,
          mode: res.response_mode,
          webCount: res.web_sources?.length || 0,
        },
        ...prev.slice(0, 5),
      ]);
      // Always speak aloud whenever autoSpeak is ON (voice AND quick-tap/text!)
      if (autoSpeak && replyText) {
        handleSpeakReply(replyText, lang);
      }
    } catch (err) {
      setError(err.message || 'Assistant failed to respond.');
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    {
      label: lang === 'te' ? '💰 30 క్వింటాళ్ల అమ్మకం లాభం' : '💰 30 qtl Selling Profit',
      text: 'నా దగ్గర 30 క్వింటాళ్ల ధాన్యం ఉంది. ఎక్కడ అమ్మితే ఎక్కువ లాభం వస్తుంది?',
    },
    {
      label: lang === 'te' ? '🌱 వరి విత్తనాలు & సీజన్లు' : '🌱 Paddy Seeds & Varieties',
      text: 'ఆంధ్రప్రదేశ్‌లో సార్వా మరియు దాళ్వాకు ఏ వరి విత్తనాలు ఉత్తమం?',
    },
    {
      label: lang === 'te' ? '🧪 ఎరువుల యాజమాన్యం' : '🧪 Fertilizer Schedule',
      text: 'వరి పంటకు ఏ ఎరువు ఎప్పుడు వేయాలి? యూరియా ఎంత వేయాలి?',
    },
    {
      label: lang === 'te' ? '🐛 దోమపోటు & అగ్గి తెగులు' : '🐛 BPH & Blast Control',
      text: 'వరిలో దోమపోటు మరియు అగ్గి తెగులు నివారణ ఎలా చేయాలి?',
    },
    {
      label: lang === 'te' ? '💧 నీటి యాజమాన్యం & కోత' : '💧 Irrigation & Harvest',
      text: 'వరి పంటకు నీరు ఎలా పెట్టాలి? కోత ఎప్పుడు కోసి నిల్వ చేయాలి?',
    },
    {
      label: lang === 'te' ? '🏛️ ప్రభుత్వ పథకాలు & e-Crop' : '🏛️ Schemes & e-Crop',
      text: 'రైతులకు PM-KISAN, అన్నదాత సుఖీభవ, బీమా మరియు ఇ-పంట పథకాల వివరాలు చెప్పండి.',
    },
    {
      label: lang === 'te' ? '📈 ఈరోజు మార్కెట్ & MSP' : '📈 Market Price & MSP',
      text: 'ఈరోజు ధాన్యం మార్కెట్ ధరలు మరియు MSP ఎంత ఉంది?',
    },
  ];

  const rec = latestRecommendation;
  const providerLabel =
    voiceMeta?.active_tts_provider === 'bhashini'
      ? 'Voice: Bhashini Telugu'
      : voiceMeta?.active_tts_provider === 'edge_neural_tts'
      ? 'Voice: Neural Telugu (Shruti)'
      : voiceMeta?.active_tts_provider === 'gtts'
      ? 'Voice: gTTS Telugu MP3'
      : 'Voice: Browser Fallback';

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-24">
      {/* Main Voice Hero Panel */}
      <section className="rounded-[2rem] border border-brand-green/15 bg-white p-6 shadow-soft sm:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-brand-dark sm:text-3xl">
              {lang === 'te'
                ? 'మాట్లాడే తెలుగు AI వ్యవసాయ సహాయకుడు'
                : 'Talking Telugu AI Farm-to-Market Agent'}
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              {lang === 'te'
                ? 'పంట సాగు, విత్తనాలు, ఎరువులు, తెగుళ్లు, నిల్వ, పథకాల నుండి మార్కెట్ అమ్మకం లాభం వరకు ఏదైనా అడగండి — AI నేరుగా తెలుగులో మాట్లాడుతుంది.'
                : 'Ask anything from crop production, seeds, fertilizers, pests & schemes to market prices & net profit — it speaks back aloud.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (autoSpeak) stopAllSpeech();
                setAutoSpeak((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                autoSpeak
                  ? 'bg-brand-green text-white'
                  : 'bg-gray-200 text-gray-700'
              }`}
            >
              {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {autoSpeak
                ? lang === 'te'
                  ? 'ఆటో వాయిస్: ON'
                  : 'Auto-Speak: ON'
                : lang === 'te'
                ? 'ఆటో వాయిస్: OFF'
                : 'Auto-Speak: OFF'}
            </button>
            <span className="rounded-full bg-brand-light px-3 py-1.5 text-xs font-bold text-brand-dark">
              {activeVoiceProvider ? `Active: ${activeVoiceProvider}` : providerLabel}
            </span>
          </div>
        </div>

        {/* Big Accessible Mic Button + Live Speaking Status */}
        <div className="flex flex-col items-center justify-center rounded-3xl bg-brand-cream py-7 px-4">
          <VoiceMicButton
            size="xl"
            listening={listening}
            disabled={loading}
            onClick={handleMicToggle}
          />
          {speaking && (
            <div className="mt-3 flex items-center gap-2 rounded-full bg-brand-green px-4 py-1.5 text-xs font-extrabold text-white shadow">
              <Volume2 className="h-4 w-4 animate-pulse" />
              <span>
                {lang === 'te' ? 'AI మాట్లాడుతోంది...' : 'AI Voice Agent is speaking...'}
              </span>
              <button
                type="button"
                onClick={() => {
                  stopAllSpeech();
                  setSpeaking(false);
                }}
                className="ml-1 rounded-full bg-white/25 px-2 py-0.5 text-[11px] hover:bg-white/40"
              >
                {t.stopAudio}
              </button>
            </div>
          )}
          {!speechSupported && (
            <p className="mt-3 text-center text-xs font-semibold text-amber-800">
              {lang === 'te'
                ? 'గమనిక: మీ బ్రౌజర్ మైక్ గుర్తింపును సపోర్ట్ చేయదు. కింద ప్రశ్నలు నొక్కండి — సమాధానం తెలుగు ఆడియోలో వినిపిస్తుంది.'
                : 'Note: Browser mic input unavailable. Tap any question or type below — Telugu audio playback still works.'}
            </p>
          )}
        </div>

        {/* Editable Question Input */}
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-brand-dark">
              <Keyboard className="h-4 w-4 text-brand-green" />
              {t.editTranscript}
            </label>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-gray-600">
                {lang === 'te' ? 'తేమ % (ఐచ్ఛికం):' : 'Moisture % (optional):'}
              </span>
              <input
                type="number"
                step="0.5"
                min="10"
                max="35"
                value={moisturePct}
                onChange={(e) => setMoisturePct(e.target.value)}
                placeholder="16.5"
                className="w-20 rounded-xl border border-gray-200 bg-brand-cream px-2.5 py-1 text-center font-bold focus:border-brand-green focus:outline-none"
              />
            </div>
          </div>

          <textarea
            rows={2}
            value={queryText}
            onChange={(e) => {
              setQueryText(e.target.value);
              setInputMode('text');
            }}
            className="w-full rounded-2xl border-2 border-brand-green/20 bg-brand-cream p-4 text-base font-medium text-brand-dark focus:border-brand-green focus:outline-none"
            placeholder={
              lang === 'te'
                ? 'ఉదా: వరి పంటకు ఏ ఎరువు వేయాలి? లేదా 30 క్వింటాళ్ల ధాన్యం ఎక్కడ అమ్మాలి?'
                : 'Ask about seeds, fertilizers, pests, irrigation, storage, schemes, MSP, or where to sell...'
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {quickPrompts.map((qp, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setQueryText(qp.text);
                    runQuery(qp.text, 'text');
                  }}
                  className="rounded-xl bg-brand-light px-3 py-2 text-xs font-bold text-brand-dark transition hover:bg-brand-green hover:text-white disabled:opacity-50"
                >
                  <Sparkles className="mr-1 inline h-3.5 w-3.5" />
                  {qp.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => runQuery(queryText, inputMode)}
              disabled={loading}
              className="tap-target inline-flex items-center gap-2 rounded-2xl bg-brand-green px-6 py-3 text-base font-extrabold text-white shadow-lg transition hover:bg-brand-dark disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              {loading ? t.processing : lang === 'te' ? 'అడగండి & వినండి' : 'Ask & Listen'}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-2xl bg-red-50 p-3.5 text-sm font-semibold text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {audioWarning && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-amber-50 p-3 text-xs font-bold text-amber-900">
            <Volume2 className="h-4 w-4 shrink-0 text-amber-700" />
            <span>{audioWarning}</span>
          </div>
        )}
      </section>

      {/* AI Spoken Response */}
      {rec && (
        <section className="space-y-6">
          <div className="rounded-3xl bg-gradient-to-br from-brand-dark to-brand-green p-6 text-white shadow-soft">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wide text-brand-yellow">
                  {rec.response_mode === 'selling_decision'
                    ? lang === 'te'
                      ? 'నికర లాభం అమ్మకం సిఫార్సు'
                      : 'Net Profit Selling Decision'
                    : rec.response_mode === 'market_info'
                    ? lang === 'te'
                      ? 'మార్కెట్ & MSP సమాచారం'
                      : 'Market & MSP Update'
                    : lang === 'te'
                    ? 'పంట సాగు & వ్యవసాయ సలహా'
                    : 'Crop-to-Market Advisory'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <AudioPlayButton
                  text={lang === 'te' ? rec.explanation_te : rec.explanation_en}
                  language={lang}
                  size="sm"
                />
                {rec.response_mode === 'selling_decision' && (
                  <button
                    onClick={() => navigate('/recommendation')}
                    className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25"
                  >
                    {lang === 'te' ? 'పూర్తి నివేదిక' : 'Full Report'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <p className="text-lg font-semibold leading-relaxed sm:text-xl">
              {lang === 'te' ? rec.explanation_te : rec.explanation_en}
            </p>

            <div className="mt-4 rounded-2xl bg-white/10 p-3.5 text-xs text-brand-light">
              <strong className="text-brand-yellow">
                {lang === 'te' ? 'నాణ్యత & తేమ సూచన: ' : 'Quality & Moisture Advisory: '}
              </strong>
              {lang === 'te' ? rec.quality_advisory_te : rec.quality_advisory_en}
            </div>

            <div className="mt-3 text-[11px] text-brand-light/80">
              {lang === 'te' ? rec.disclaimer_te : rec.disclaimer_en}
            </div>
          </div>

          {/* External Web Sources (when fetched from Wikipedia open API) */}
          {rec.web_sources?.length > 0 && (
            <div className="rounded-3xl border border-sky-200 bg-sky-50/70 p-5 shadow-card">
              <h3 className="mb-3 text-sm font-extrabold text-sky-900">
                {lang === 'te'
                  ? 'బాహ్య వెబ్ ఆధారాలు (అధికారిక ఓపెన్ API)'
                  : 'External Web References Consulted'}
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {rec.web_sources.map((src, i) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-2xl border border-sky-200 bg-white p-3.5 transition hover:border-sky-400"
                  >
                    <div className="flex items-center justify-between gap-2 text-sm font-extrabold text-brand-dark">
                      <span>{src.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-sky-700" />
                    </div>
                    <p className="mt-1 line-clamp-3 text-xs text-gray-600">{src.snippet}</p>
                    <div className="mt-1 text-[10px] font-bold uppercase text-sky-700">
                      {src.source}
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Winner & Runner-Up Breakdown (always highlighted for selling decisions) */}
          {rec.response_mode === 'selling_decision' && rec.recommended_option && (
            <div className="grid gap-5 lg:grid-cols-2">
              <ProfitBreakdownCard result={rec.recommended_option} isRecommended />
              {rec.highest_quoted_option &&
                rec.highest_quoted_option.option_id !== rec.recommended_option.option_id && (
                  <ProfitBreakdownCard result={rec.highest_quoted_option} isHighestQuoted />
                )}
            </div>
          )}

          {/* Recent Voice Conversation Turns */}
          {chatHistory.length > 1 && (
            <div className="rounded-3xl border border-brand-green/15 bg-white p-5 shadow-card">
              <div className="mb-3 flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-brand-green" />
                <h3 className="text-base font-extrabold text-brand-dark">
                  {lang === 'te' ? 'సంభాషణ చరిత్ర' : 'Conversation History'}
                </h3>
              </div>
              <div className="space-y-3">
                {chatHistory.slice(1).map((item) => (
                  <div key={item.id} className="rounded-2xl bg-brand-cream p-3.5 text-xs">
                    <div className="font-extrabold text-brand-dark">🧑‍🌾 {item.question}</div>
                    <p className="mt-1 text-gray-700">{item.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5-Agent Execution Trace */}
          <AgentTracePanel trace={rec.agent_trace} engineMeta={rec.engine_meta} />
        </section>
      )}
    </div>
  );
}
