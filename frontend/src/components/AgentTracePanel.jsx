import React from 'react';
import {
  AlertTriangle,
  Bot,
  Building2,
  CheckCircle2,
  Cpu,
  FileText,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const AGENT_ICONS = {
  market_msp_agent: TrendingUp,
  buyer_offer_agent: Users,
  procurement_agent: Building2,
  quality_rules_agent: FileText,
  coordinator_agent: Cpu,
};

export default function AgentTracePanel({ trace = [], engineMeta = {} }) {
  const { lang } = useApp();

  if (!trace.length) return null;

  return (
    <div className="rounded-3xl border border-brand-green/15 bg-white p-5 shadow-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-brand-green" />
          <h3 className="text-base font-extrabold text-brand-dark">
            {lang === 'te'
              ? '5 AI ఏజెంట్ల విశ్లేషణ ప్రక్రియ'
              : '5-Agent AI Decision Pipeline'}
          </h3>
        </div>
        <span className="rounded-full bg-brand-light px-3 py-1 text-xs font-bold text-brand-dark">
          {engineMeta.orchestrator === 'langgraph' ? 'LangGraph' : 'State-Graph DAG'} + Python Calc
        </span>
      </div>

      <div className="space-y-3">
        {trace.map((step, idx) => {
          const Icon = AGENT_ICONS[step.agent_id] || Bot;
          const isWarn = step.status === 'warning';
          return (
            <div
              key={step.agent_id}
              className={`rounded-2xl border p-3.5 transition ${
                step.agent_id === 'coordinator_agent'
                  ? 'border-brand-green/40 bg-brand-light/60'
                  : isWarn
                  ? 'border-amber-200 bg-amber-50/70'
                  : 'border-gray-100 bg-brand-cream'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      step.agent_id === 'coordinator_agent'
                        ? 'bg-brand-green text-white'
                        : isWarn
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-brand-light text-brand-green'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wide text-brand-green">
                        #{idx + 1}
                      </span>
                      <span className="text-sm font-extrabold text-brand-dark">
                        {lang === 'te' ? step.agent_name_te : step.agent_name}
                      </span>
                      {isWarn ? (
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-brand-green" />
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-gray-700">
                      {lang === 'te' ? step.summary_te : step.summary}
                    </p>
                    {step.highlights?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {step.highlights.map((h, i) => (
                          <span
                            key={i}
                            className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-dark/80 ring-1 ring-gray-200"
                          >
                            {h}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-1.5 text-[11px] text-gray-500">
                      Source: {step.data_source}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-gray-500">
                  {step.duration_ms} ms
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
