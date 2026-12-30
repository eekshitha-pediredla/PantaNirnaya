import React, { useState } from 'react';
import { CheckCircle2, SkipForward, Sprout, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { startSpeechRecognition } from '../services/speech';
import AudioPlayButton from '../components/AudioPlayButton';
import VoiceMicButton from '../components/VoiceMicButton';

export default function RegisterPage() {
  const { lang, t, setFarmer, navigate, setLang } = useApp();
  const [form, setForm] = useState({
    name: '',
    village: '',
    district: 'East Godavari',
    preferred_language: lang,
    crop_type: 'Paddy',
    variety: 'BPT-5204 (Sona Masoori)',
    quantity_quintals: 30,
    mobile: '',
    assisted_by: '',
  });
  const [listeningField, setListeningField] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const voicePrompt =
    lang === 'te'
      ? 'మీ పేరు, గ్రామం మరియు మీ దగ్గర ఎంత ధాన్యం ఉందో సులభంగా నమోదు చేయండి. అవసరం లేని వివరాలను వదిలివేయవచ్చు.'
      : 'Enter your name, village, and paddy quantity. You can skip optional fields and use the voice mic button.';

  const captureVoice = (field) => {
    setListeningField(field);
    setError('');
    startSpeechRecognition({
      lang: form.preferred_language === 'te' ? 'te-IN' : 'en-IN',
      onResult: (transcript, isFinal) => {
        if (field === 'quantity_quintals') {
          const num = parseFloat(transcript.replace(/[^0-9.]/g, ''));
          if (!Number.isNaN(num) && num > 0) {
            setForm((f) => ({ ...f, quantity_quintals: num }));
          }
        } else {
          setForm((f) => ({ ...f, [field]: transcript }));
        }
        if (isFinal) setListeningField(null);
      },
      onError: (msg) => {
        setError(msg);
        setListeningField(null);
      },
      onEnd: () => setListeningField(null),
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError(lang === 'te' ? 'దయచేసి రైతు పేరు నమోదు చేయండి.' : 'Please enter farmer name.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = await api.registerFarmer({
        ...form,
        quantity_quintals: Number(form.quantity_quintals),
      });
      setFarmer(saved);
      setLang(saved.preferred_language || 'te');
      navigate('/dashboard');
    } catch (err) {
      // Allow graceful demo fallback if backend unreachable
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const skipToDemo = () => {
    navigate('/dashboard');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-20">
      <div className="rounded-3xl bg-gradient-to-r from-brand-dark to-brand-green p-6 text-white shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <UserCheck className="h-6 w-6 text-brand-yellow" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold">
                {lang === 'te' ? 'రైతు నమోదు' : 'Farmer Registration'}
              </h1>
              <p className="text-sm text-brand-light">
                {lang === 'te'
                  ? 'సులభమైన 1-నిమిషం నమోదు • మైక్‌తో మాట్లాడి నింపవచ్చు'
                  : 'Simple 1-minute onboarding • Fill by speaking'}
              </p>
            </div>
          </div>
          <AudioPlayButton text={voicePrompt} size="sm" />
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-3xl border border-brand-green/15 bg-white p-6 shadow-card"
      >
        {/* Voice Quick Question for Quantity */}
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-brand-light/70 p-4 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            <div className="text-sm font-extrabold text-brand-dark">
              {lang === 'te' ? '“మీ దగ్గర ఎంత ధాన్యం ఉంది?”' : '“How many quintals of paddy do you have?”'}
            </div>
            <div className="text-xs text-gray-600">
              {lang === 'te'
                ? 'ఉదా: “30 క్వింటాళ్లు” అని చెప్పండి లేదా కింద ఎంచుకోండి'
                : 'Say e.g. “30 quintals” or tap a quick button below'}
            </div>
            <div className="mt-2.5 flex flex-wrap justify-center gap-2 sm:justify-start">
              {[15, 30, 50, 100].map((q) => (
                <button
                  type="button"
                  key={q}
                  onClick={() => setForm((f) => ({ ...f, quantity_quintals: q }))}
                  className={`rounded-xl px-3.5 py-2 text-sm font-extrabold transition ${
                    Number(form.quantity_quintals) === q
                      ? 'bg-brand-green text-white shadow'
                      : 'bg-white text-brand-dark ring-1 ring-brand-green/25 hover:bg-brand-green/10'
                  }`}
                >
                  {q} {t.quintals}
                </button>
              ))}
            </div>
          </div>
          <VoiceMicButton
            size="sm"
            listening={listeningField === 'quantity_quintals'}
            onClick={() => captureVoice('quantity_quintals')}
            label={listeningField === 'quantity_quintals' ? t.listening : t.tapToSpeak}
          />
        </div>

        {/* Farmer Name */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-brand-dark">
            {lang === 'te' ? 'రైతు పేరు *' : 'Farmer Name *'}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder={lang === 'te' ? 'ఉదా: వెంకటేశ్వర రావు' : 'e.g. Venkateswara Rao'}
              className="tap-target w-full rounded-2xl border border-gray-200 bg-brand-cream px-4 py-3 text-base font-medium focus:border-brand-green focus:outline-none focus:ring-2 focus:ring-brand-light"
            />
            <button
              type="button"
              onClick={() => captureVoice('name')}
              className="tap-target shrink-0 rounded-2xl bg-brand-light px-4 text-sm font-bold text-brand-green hover:bg-brand-green hover:text-white"
            >
              🎤
            </button>
          </div>
        </div>

        {/* District + Village */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-brand-dark">
              {lang === 'te' ? 'జిల్లా *' : 'District *'}
            </label>
            <select
              value={form.district}
              onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
              className="tap-target w-full rounded-2xl border border-gray-200 bg-brand-cream px-4 py-3 text-base font-medium focus:border-brand-green focus:outline-none"
            >
              {t.districts.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-brand-dark">
              {lang === 'te' ? 'గ్రామం (ఐచ్ఛికం)' : 'Village (Optional)'}
            </label>
            <input
              type="text"
              value={form.village}
              onChange={(e) => setForm((f) => ({ ...f, village: e.target.value }))}
              placeholder={lang === 'te' ? 'ఉదా: మండపేట' : 'e.g. Mandapeta'}
              className="tap-target w-full rounded-2xl border border-gray-200 bg-brand-cream px-4 py-3 text-base font-medium focus:border-brand-green focus:outline-none"
            />
          </div>
        </div>

        {/* Quantity + Crop */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-brand-dark">
              {lang === 'te' ? 'అంచనా ధాన్యం పరిమాణం (క్వింటాళ్లు) *' : 'Harvest Quantity (Quintals) *'}
            </label>
            <input
              type="number"
              min="1"
              step="0.5"
              value={form.quantity_quintals}
              onChange={(e) => setForm((f) => ({ ...f, quantity_quintals: e.target.value }))}
              className="tap-target w-full rounded-2xl border border-gray-200 bg-brand-cream px-4 py-3 text-base font-bold focus:border-brand-green focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-brand-dark">
              {lang === 'te' ? 'పంట రకం' : 'Crop Type'}
            </label>
            <div className="tap-target flex items-center gap-2 rounded-2xl border border-brand-green/25 bg-brand-light px-4 py-3 font-bold text-brand-dark">
              <Sprout className="h-5 w-5 text-brand-green" />
              <span>{lang === 'te' ? 'వరి / ధాన్యం (Paddy)' : 'Paddy (వరి / ధాన్యం)'}</span>
            </div>
          </div>
        </div>

        {/* Preferred Language */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-brand-dark">
            {lang === 'te' ? 'భాష ఎంపిక' : 'Preferred Language'}
          </label>
          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'te', label: 'తెలుగు (ప్రధాన భాష)' },
              { id: 'en', label: 'English' },
            ].map((opt) => (
              <button
                type="button"
                key={opt.id}
                onClick={() => setForm((f) => ({ ...f, preferred_language: opt.id }))}
                className={`tap-target rounded-2xl border-2 px-4 py-3 text-sm font-extrabold transition ${
                  form.preferred_language === opt.id
                    ? 'border-brand-green bg-brand-light text-brand-dark'
                    : 'border-gray-200 bg-white text-gray-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Mobile & Assisted By */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-gray-600">
              {lang === 'te' ? 'మొబైల్ నంబర్ (ఐచ్ఛికం)' : 'Mobile Number (Optional)'}
            </label>
            <input
              type="tel"
              value={form.mobile}
              onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
              placeholder="98765XXXXX"
              className="tap-target w-full rounded-2xl border border-gray-200 bg-brand-cream px-4 py-3 text-base focus:border-brand-green focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-gray-600">
              {lang === 'te' ? 'సహాయకుడు / RBK వాలంటీర్ (ఐచ్ఛికం)' : 'Assisted By (Optional)'}
            </label>
            <input
              type="text"
              value={form.assisted_by}
              onChange={(e) => setForm((f) => ({ ...f, assisted_by: e.target.value }))}
              placeholder={lang === 'te' ? 'వాలంటీర్ / FPO పేరు' : 'Volunteer / FPO Name'}
              className="tap-target w-full rounded-2xl border border-gray-200 bg-brand-cream px-4 py-3 text-base focus:border-brand-green focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-3 pt-2 sm:flex-row">
          <button
            type="submit"
            disabled={saving}
            className="tap-target flex flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-green px-6 py-4 text-base font-extrabold text-white shadow-lg transition hover:bg-brand-dark disabled:opacity-60"
          >
            <CheckCircle2 className="h-5 w-5" />
            {saving
              ? lang === 'te'
                ? 'నమోదు అవుతోంది...'
                : 'Saving...'
              : lang === 'te'
              ? 'నమోదు చేసి డ్యాష్‌బోర్డ్‌కు వెళ్లండి'
              : 'Save & Go to Dashboard'}
          </button>

          <button
            type="button"
            onClick={skipToDemo}
            className="tap-target inline-flex items-center justify-center gap-2 rounded-2xl border border-brand-green/25 bg-white px-5 py-4 text-sm font-bold text-brand-dark hover:bg-brand-light"
          >
            <SkipForward className="h-4 w-4" />
            {lang === 'te' ? 'డెమోతో కొనసాగండి' : 'Skip to Demo'}
          </button>
        </div>
      </form>
    </div>
  );
}
