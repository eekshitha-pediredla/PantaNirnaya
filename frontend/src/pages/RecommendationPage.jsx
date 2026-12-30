import React from 'react';
import { Award, BookOpen, Mic } from 'lucide-react';
import { useApp } from '../context/AppContext';
import AudioPlayButton from '../components/AudioPlayButton';
import ProfitBreakdownCard from '../components/ProfitBreakdownCard';
import AgentTracePanel from '../components/AgentTracePanel';

export default function RecommendationPage() {
  const { lang, latestRecommendation, navigate } = useApp();
  const rec = latestRecommendation;

  if (!rec) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-brand-green/15 bg-white p-10 text-center shadow-card">
        <Award className="mx-auto h-12 w-12 text-brand-green" />
        <h2 className="mt-3 text-xl font-extrabold text-brand-dark">
          {lang === 'te' ? 'ఇంకా సిఫార్సు సిద్ధంగా లేదు' : 'No Recommendation Generated Yet'}
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          {lang === 'te'
            ? 'పూర్తి నివేదిక చూడటానికి వాయిస్ AI సహాయకుడిని అడగండి.'
            : 'Ask the Voice AI Assistant to run the 5 agents and generate a detailed decision report.'}
        </p>
        <button
          onClick={() => navigate('/assistant')}
          className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-brand-green px-6 py-3 text-sm font-extrabold text-white hover:bg-brand-dark"
        >
          <Mic className="h-4 w-4" />
          {lang === 'te' ? 'వాయిస్ AI తెరవండి' : 'Open Voice AI'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="rounded-3xl bg-gradient-to-br from-brand-dark to-brand-green p-6 text-white shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-yellow px-3 py-1 text-xs font-extrabold text-brand-dark">
            <Award className="h-4 w-4" />
            {lang === 'te' ? 'నిర్ణయ నివేదిక' : 'Decision Support Report'}
          </span>
          <AudioPlayButton
            text={lang === 'te' ? rec.explanation_te : rec.explanation_en}
            language={lang}
          />
        </div>
        <h1 className="mt-3 text-2xl font-extrabold">
          “{rec.query_text}”
        </h1>
        <p className="mt-3 text-base leading-relaxed text-brand-light">
          {lang === 'te' ? rec.explanation_te : rec.explanation_en}
        </p>
        <p className="mt-3 text-xs text-brand-yellow/90">
          {lang === 'te' ? rec.disclaimer_te : rec.disclaimer_en}
        </p>
      </div>

      {/* All Ranked Options */}
      <div className="grid gap-5 lg:grid-cols-2">
        {(rec.all_options || []).map((opt) => (
          <ProfitBreakdownCard
            key={opt.option_id}
            result={opt}
            isRecommended={opt.option_id === rec.recommended_option?.option_id}
            isHighestQuoted={opt.option_id === rec.highest_quoted_option?.option_id}
            isLowestTransport={opt.option_id === rec.lowest_transport_option?.option_id}
          />
        ))}
      </div>

      {/* RAG Sources */}
      {rec.rag_sources?.length > 0 && (
        <div className="rounded-3xl border border-brand-green/15 bg-white p-5 shadow-card">
          <div className="mb-3 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-brand-green" />
            <h3 className="text-base font-extrabold text-brand-dark">
              {lang === 'te' ? 'RAG అధికారిక మూలాలు' : 'RAG Knowledge Sources Consulted'}
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {rec.rag_sources.map((s) => (
              <span
                key={s.id}
                className="rounded-xl bg-brand-light px-3 py-1.5 text-xs font-bold text-brand-dark"
              >
                {s.title} ({s.source})
              </span>
            ))}
          </div>
        </div>
      )}

      <AgentTracePanel trace={rec.agent_trace} engineMeta={rec.engine_meta} />
    </div>
  );
}
