"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { animate, stagger } from "animejs";
import {
  AlertCircle,
  CheckCircle2,
  CircleUserRound,
  FileText,
  LoaderCircle,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

import { ask, getContext } from "@/lib/api";

gsap.registerPlugin(useGSAP);

type Decision = {
  decision_id?: string;
  decision_title?: string;
  summary?: string;
  rationale?: string;
  decision_status?: string;
  project_name?: string;
  business_domain?: string;
  technology_name?: string;
  proposed_by?: string;
  approved_by?: string;
  approval_role?: string;
};

type Evidence = {
  document_id: string;
  title: string;
  document_type?: string;
  source_uri?: string;
  evidence_type?: string;
};

type Alternative = {
  alternative_id: string;
  alternative_name: string;
  description?: string;
  evaluation_score?: number;
  rejection_reason?: string;
};

type DirectImpact = {
  application_id: string;
  application_name: string;
  criticality?: string;
  environment?: string;
  owner_team?: string;
  impact_type?: string;
};

type DownstreamImpact = {
  direct_application?: string;
  downstream_application?: string;
  criticality?: string;
  owner_team?: string;
  dependency_type?: string;
};

type Risk = {
  risk_id: string;
  risk_title: string;
  severity?: string;
  risk_status?: string;
  response_type?: string;
};

type DecisionContext = {
  decision: Decision;
  evidence: Evidence[];
  alternatives: Alternative[];
  direct_impact: DirectImpact[];
  downstream_impact: DownstreamImpact[];
  risks: Risk[];
};

type TabName =
  | "overview"
  | "evidence"
  | "alternatives"
  | "impact"
  | "risks";

const TABS: Array<{
  id: TabName;
  label: string;
}> = [
  {
    id: "overview",
    label: "Overview",
  },
  {
    id: "evidence",
    label: "Evidence",
  },
  {
    id: "alternatives",
    label: "Alternatives",
  },
  {
    id: "impact",
    label: "Impact",
  },
  {
    id: "risks",
    label: "Risks",
  },
];

const SUGGESTED_QUESTIONS = [
  "Why was BigQuery selected for Project Atlas?",
  "Who proposed and approved this decision?",
  "Which documents supported the decision?",
  "Why was Snowflake rejected?",
  "What applications will be affected if BigQuery is replaced?",
];

function getCriticalityStyle(criticality?: string) {
  switch (criticality?.toLowerCase()) {
    case "critical":
      return "border-red-300/25 bg-red-300/10 text-red-200";

    case "high":
      return "border-amber-300/25 bg-amber-300/10 text-amber-200";

    case "medium":
      return "border-sky-300/25 bg-sky-300/10 text-sky-200";

    default:
      return "border-white/10 bg-white/5 text-slate-300";
  }
}

function getRiskStyle(severity?: string) {
  switch (severity?.toLowerCase()) {
    case "critical":
      return "bg-red-300/10 text-red-200 border-red-300/20";

    case "high":
      return "bg-amber-300/10 text-amber-200 border-amber-300/20";

    case "medium":
      return "bg-sky-300/10 text-sky-200 border-sky-300/20";

    default:
      return "bg-white/5 text-slate-300 border-white/10";
  }
}

export default function Dashboard() {
  const root = useRef<HTMLDivElement>(null);

  const [ctx, setCtx] = useState<DecisionContext | null>(null);
  const [question, setQuestion] = useState(
    "Why was BigQuery selected for Project Atlas?"
  );
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [contextLoading, setContextLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<TabName>("overview");

  /**
   * Initial context loading.
   *
   * StringTune has intentionally been removed because its dynamically
   * generated ESM chunk can fail under Next.js/Turbopack.
   */
  useEffect(() => {
    let cancelled = false;

    async function loadContext() {
      setContextLoading(true);
      setError("");

      try {
        const result = (await getContext()) as DecisionContext;

        if (!cancelled) {
          setCtx(result);
        }
      } catch (loadError) {
        console.error("Could not load decision context:", loadError);

        if (!cancelled) {
          setError(
            "Could not load the decision context. Verify that the FastAPI backend is running on port 8000."
          );
        }
      } finally {
        if (!cancelled) {
          setContextLoading(false);
        }
      }
    }

    loadContext();

    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * GSAP handles the coordinated page-entry animation.
   */
  useGSAP(
    () => {
      gsap.from(".hero-item", {
        y: 28,
        opacity: 0,
        stagger: 0.07,
        duration: 0.75,
        ease: "power3.out",
      });

      gsap.from(".dashboard-panel", {
        y: 24,
        opacity: 0,
        stagger: 0.1,
        delay: 0.28,
        duration: 0.7,
        ease: "power3.out",
      });
    },
    {
      scope: root,
    }
  );

  /**
   * Anime.js animates the summary metric cards when context arrives.
   */
  useEffect(() => {
    if (!ctx) {
      return;
    }

    animate(".summary-metric", {
      scale: [0.92, 1],
      opacity: [0, 1],
      translateY: [12, 0],
      delay: stagger(70),
      duration: 550,
      ease: "outExpo",
    });
  }, [ctx]);

  async function submit(customQuestion?: string) {
    const finalQuestion = customQuestion?.trim() || question.trim();

    if (!finalQuestion || loading) {
      return;
    }

    setQuestion(finalQuestion);
    setLoading(true);
    setAnswer("");
    setError("");

    try {
      const result = await ask(finalQuestion);

      setCtx(result.context as DecisionContext);
      setAnswer(result.answer);
    } catch (requestError) {
      console.error("Agent request failed:", requestError);

      setError(
        "The agent could not reach the backend. Confirm that FastAPI is running at http://localhost:8000."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleInputKeyDown(
    event: React.KeyboardEvent<HTMLInputElement>
  ) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  const decision = ctx?.decision ?? {};

  const rationale = decision.rationale
    ? decision.rationale
        .split(";")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

  const allImpacts = [
    ...(ctx?.direct_impact ?? []).map((impact) => ({
      id: impact.application_id,
      name: impact.application_name,
      criticality: impact.criticality,
      ownerTeam: impact.owner_team,
      impactType: impact.impact_type,
      category: "Direct impact",
    })),
    ...(ctx?.downstream_impact ?? []).map((impact, index) => ({
      id: `downstream-${index}`,
      name: impact.downstream_application ?? "Downstream application",
      criticality: impact.criticality,
      ownerTeam: impact.owner_team,
      impactType: impact.dependency_type,
      category: "Downstream impact",
    })),
  ];

  return (
    <div
      ref={root}
      className="
        min-h-screen
        overflow-x-hidden
        bg-[#07110f]
        p-5
        text-[#edf8f3]
        md:p-8
      "
    >
      {/* Decorative background */}
      <div
        aria-hidden="true"
        className="
          pointer-events-none
          fixed
          inset-0
          bg-[radial-gradient(circle_at_15%_10%,rgba(32,210,150,.14),transparent_30%),radial-gradient(circle_at_85%_20%,rgba(70,120,255,.12),transparent_28%)]
        "
      />

      <main className="relative mx-auto max-w-7xl">
        {/* Header */}
        <header className="mb-8">
          <div className="hero-item flex items-center gap-2 text-sm text-emerald-300">
            <Sparkles size={18} aria-hidden="true" />
            <span>Spanner Graph Context Layer</span>
          </div>

          <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-6xl">
            <span className="hero-item inline-block">Enterprise</span>{" "}
            <span className="hero-item inline-block">Decision</span>{" "}
            <span className="hero-item inline-block">Memory</span>
          </h1>

          <p className="hero-item mt-3 max-w-3xl text-slate-400">
            Rationale, evidence, alternatives, risks, and downstream
            impact combined into one relationship-aware enterprise
            context layer.
          </p>
        </header>

        {/* Main two column section */}
        <section className="grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
          {/* Agent question panel */}
          <div className="dashboard-panel glass overflow-hidden rounded-3xl">
            <div className="border-b border-white/10 p-5">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div
                  className="
                    flex
                    flex-1
                    items-center
                    gap-3
                    rounded-2xl
                    border
                    border-white/10
                    bg-black/20
                    px-4
                    transition
                    focus-within:border-emerald-300/50
                    focus-within:ring-2
                    focus-within:ring-emerald-300/10
                  "
                >
                  <Search
                    size={18}
                    className="shrink-0 text-slate-500"
                    aria-hidden="true"
                  />

                  <input
                    aria-label="Ask a decision question"
                    value={question}
                    onChange={(event) =>
                      setQuestion(event.target.value)
                    }
                    onKeyDown={handleInputKeyDown}
                    placeholder="Ask about the decision..."
                    className="
                      w-full
                      bg-transparent
                      py-4
                      text-sm
                      outline-none
                      placeholder:text-slate-600
                      md:text-base
                    "
                  />
                </div>

                <motion.button
                  type="button"
                  onClick={() => submit()}
                  disabled={loading || !question.trim()}
                  whileHover={
                    loading
                      ? undefined
                      : {
                          y: -2,
                          scale: 1.02,
                        }
                  }
                  whileTap={
                    loading
                      ? undefined
                      : {
                          scale: 0.98,
                        }
                  }
                  className="
                    inline-flex
                    min-w-28
                    items-center
                    justify-center
                    gap-2
                    rounded-2xl
                    bg-emerald-300
                    px-6
                    py-4
                    font-semibold
                    text-black
                    transition-colors
                    hover:bg-emerald-200
                    disabled:cursor-not-allowed
                    disabled:opacity-50
                  "
                >
                  {loading ? (
                    <>
                      <LoaderCircle
                        size={17}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                      Thinking
                    </>
                  ) : (
                    "Ask"
                  )}
                </motion.button>
              </div>

              {/* Suggested questions */}
              <div className="mt-4 flex flex-wrap gap-2">
                {SUGGESTED_QUESTIONS.slice(0, 3).map(
                  (suggestedQuestion) => (
                    <button
                      key={suggestedQuestion}
                      type="button"
                      disabled={loading}
                      onClick={() => submit(suggestedQuestion)}
                      className="
                        rounded-full
                        border
                        border-white/10
                        bg-white/5
                        px-3
                        py-2
                        text-left
                        text-xs
                        text-slate-400
                        transition
                        hover:border-emerald-300/25
                        hover:bg-emerald-300/5
                        hover:text-emerald-200
                        disabled:opacity-50
                      "
                    >
                      {suggestedQuestion}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="min-h-72 p-6">
              <AnimatePresence mode="wait">
                {loading ? (
                  <motion.div
                    key="loading"
                    initial={{
                      opacity: 0,
                    }}
                    animate={{
                      opacity: 1,
                    }}
                    exit={{
                      opacity: 0,
                    }}
                    className="space-y-4"
                  >
                    <div className="flex items-center gap-3 text-emerald-200">
                      <LoaderCircle
                        className="animate-spin"
                        size={18}
                      />
                      <span>Traversing the context graph...</span>
                    </div>

                    <div className="space-y-3">
                      <div className="h-4 w-3/4 animate-pulse rounded bg-white/10" />
                      <div className="h-4 w-full animate-pulse rounded bg-white/10" />
                      <div className="h-4 w-5/6 animate-pulse rounded bg-white/10" />
                      <div className="h-4 w-2/3 animate-pulse rounded bg-white/10" />
                    </div>
                  </motion.div>
                ) : error ? (
                  <motion.div
                    key="error"
                    initial={{
                      opacity: 0,
                      y: 12,
                    }}
                    animate={{
                      opacity: 1,
                      y: 0,
                    }}
                    exit={{
                      opacity: 0,
                      y: -8,
                    }}
                    className="
                      flex
                      gap-3
                      rounded-2xl
                      border
                      border-red-300/20
                      bg-red-300/10
                      p-4
                      text-red-100
                    "
                  >
                    <AlertCircle
                      size={20}
                      className="mt-0.5 shrink-0 text-red-300"
                    />

                    <div>
                      <div className="font-medium">
                        Unable to retrieve context
                      </div>
                      <p className="mt-1 text-sm text-red-100/70">
                        {error}
                      </p>
                    </div>
                  </motion.div>
                ) : answer ? (
                  <motion.div
                    key="answer"
                    initial={{
                      opacity: 0,
                      y: 14,
                    }}
                    animate={{
                      opacity: 1,
                      y: 0,
                    }}
                    exit={{
                      opacity: 0,
                      y: -10,
                    }}
                    transition={{
                      type: "spring",
                      stiffness: 220,
                      damping: 25,
                    }}
                  >
                    <div
                      className="
                        mb-4
                        flex
                        items-center
                        gap-2
                        text-xs
                        uppercase
                        tracking-[0.2em]
                        text-emerald-300
                      "
                    >
                      <CheckCircle2 size={16} />
                      Grounded answer
                    </div>

                    <p className="whitespace-pre-line text-lg leading-8 text-slate-200">
                      {answer}
                    </p>

                    {ctx?.evidence?.length ? (
                      <div className="mt-6">
                        <div className="mb-3 text-xs uppercase tracking-widest text-slate-500">
                          Sources
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {ctx.evidence.map((source) => (
                            <button
                              key={source.document_id}
                              type="button"
                              onClick={() => setTab("evidence")}
                              className="
                                inline-flex
                                items-center
                                gap-2
                                rounded-full
                                border
                                border-white/10
                                bg-white/5
                                px-3
                                py-2
                                text-xs
                                text-slate-300
                                transition
                                hover:border-sky-300/30
                                hover:bg-sky-300/10
                                hover:text-sky-200
                              "
                            >
                              <FileText size={13} />
                              {source.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </motion.div>
                ) : (
                  <motion.div
                    key="empty"
                    initial={{
                      opacity: 0,
                    }}
                    animate={{
                      opacity: 1,
                    }}
                    className="
                      flex
                      min-h-56
                      items-center
                      justify-center
                      text-center
                    "
                  >
                    <div>
                      <Sparkles
                        className="mx-auto text-emerald-300"
                        size={30}
                      />

                      <p className="mt-4 text-slate-300">
                        Ask a grounded question about this decision.
                      </p>

                      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                        The agent will retrieve relationships from
                        Spanner Graph and use the connected context to
                        generate an evidence-based response.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Decision summary */}
          <aside className="dashboard-panel glass rounded-3xl p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs uppercase tracking-widest text-slate-500">
                Decision summary
              </div>

              <span
                className="
                  rounded-full
                  border
                  border-emerald-300/20
                  bg-emerald-300/10
                  px-3
                  py-1
                  text-xs
                  text-emerald-200
                "
              >
                {decision.decision_status || "Loading"}
              </span>
            </div>

            {contextLoading ? (
              <div className="mt-5 space-y-4">
                <div className="h-6 w-full animate-pulse rounded bg-white/10" />
                <div className="h-6 w-4/5 animate-pulse rounded bg-white/10" />
                <div className="grid grid-cols-2 gap-3 pt-4">
                  {[1, 2, 3, 4].map((item) => (
                    <div
                      key={item}
                      className="h-24 animate-pulse rounded-2xl bg-white/10"
                    />
                  ))}
                </div>
              </div>
            ) : (
              <>
                <h2 className="mt-3 text-xl font-semibold leading-8">
                  {decision.decision_title || "Decision unavailable"}
                </h2>

                {decision.business_domain ? (
                  <p className="mt-2 text-sm text-slate-500">
                    {decision.business_domain}
                  </p>
                ) : null}

                <div className="mt-6 grid grid-cols-2 gap-3">
                  {[
                    {
                      label: "Project",
                      value: decision.project_name,
                    },
                    {
                      label: "Technology",
                      value: decision.technology_name,
                    },
                    {
                      label: "Proposed by",
                      value: decision.proposed_by,
                    },
                    {
                      label: "Approved by",
                      value: decision.approved_by,
                    },
                  ].map((item) => (
                    <div
                      className="
                        summary-metric
                        rounded-2xl
                        border
                        border-white/10
                        bg-black/20
                        p-4
                      "
                      key={item.label}
                    >
                      <small className="text-xs text-slate-500">
                        {item.label}
                      </small>

                      <div className="mt-1 text-sm leading-5">
                        {item.value || "—"}
                      </div>
                    </div>
                  ))}
                </div>

                {decision.approval_role ? (
                  <div
                    className="
                      mt-4
                      flex
                      items-center
                      gap-3
                      rounded-2xl
                      border
                      border-white/10
                      bg-white/5
                      p-4
                    "
                  >
                    <CircleUserRound
                      size={19}
                      className="shrink-0 text-emerald-300"
                    />

                    <div>
                      <div className="text-xs text-slate-500">
                        Approval role
                      </div>
                      <div className="mt-1 text-sm">
                        {decision.approval_role}
                      </div>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </aside>
        </section>

        {/* Context detail section */}
        <section className="dashboard-panel glass mt-5 overflow-hidden rounded-3xl">
          <div
            className="
              flex
              gap-1
              overflow-x-auto
              border-b
              border-white/10
              p-2
            "
          >
            {TABS.map((item) => (
              <button
                type="button"
                onClick={() => setTab(item.id)}
                className={`
                  whitespace-nowrap
                  rounded-xl
                  px-4
                  py-2
                  text-sm
                  capitalize
                  transition
                  ${
                    tab === item.id
                      ? "bg-white/10 text-white"
                      : "text-slate-500 hover:bg-white/5 hover:text-slate-300"
                  }
                `}
                key={item.id}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="min-h-80 p-6">
            <AnimatePresence mode="wait">
              {tab === "overview" ? (
                <motion.div
                  key="overview"
                  initial={{
                    opacity: 0,
                    y: 10,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                  }}
                  exit={{
                    opacity: 0,
                    y: -8,
                  }}
                  className="grid gap-4 md:grid-cols-2"
                >
                  {rationale.length ? (
                    rationale.map((item, index) => (
                      <motion.div
                        key={`${item}-${index}`}
                        initial={{
                          opacity: 0,
                          y: 10,
                        }}
                        animate={{
                          opacity: 1,
                          y: 0,
                        }}
                        transition={{
                          delay: index * 0.05,
                        }}
                        className="
                          flex
                          gap-3
                          rounded-2xl
                          border
                          border-white/10
                          bg-black/20
                          p-4
                        "
                      >
                        <span
                          className="
                            flex
                            h-7
                            w-7
                            shrink-0
                            items-center
                            justify-center
                            rounded-full
                            bg-emerald-300/10
                            text-xs
                            text-emerald-300
                          "
                        >
                          {index + 1}
                        </span>

                        <span className="leading-6 text-slate-200">
                          {item}
                        </span>
                      </motion.div>
                    ))
                  ) : (
                    <EmptyState message="No rationale is available for this decision." />
                  )}
                </motion.div>
              ) : null}

              {tab === "evidence" ? (
                <motion.div
                  key="evidence"
                  initial={{
                    opacity: 0,
                    y: 10,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                  }}
                  exit={{
                    opacity: 0,
                    y: -8,
                  }}
                  className="grid gap-4 md:grid-cols-3"
                >
                  {ctx?.evidence?.length ? (
                    ctx.evidence.map((item) => (
                      <motion.article
                        key={item.document_id}
                        whileHover={{
                          y: -4,
                        }}
                        className="
                          rounded-2xl
                          border
                          border-white/10
                          bg-black/20
                          p-5
                        "
                      >
                        <div
                          className="
                            flex
                            h-10
                            w-10
                            items-center
                            justify-center
                            rounded-xl
                            bg-sky-300/10
                          "
                        >
                          <FileText className="text-sky-300" size={19} />
                        </div>

                        <h3 className="mt-4 font-medium leading-6">
                          {item.title}
                        </h3>

                        <p className="mt-2 text-xs text-slate-500">
                          {item.document_type || "Supporting evidence"}
                        </p>

                        {item.evidence_type ? (
                          <div
                            className="
                              mt-4
                              inline-flex
                              rounded-full
                              border
                              border-white/10
                              bg-white/5
                              px-3
                              py-1
                              text-xs
                              text-slate-400
                            "
                          >
                            {item.evidence_type}
                          </div>
                        ) : null}

                        {item.source_uri ? (
                          <p
                            className="
                              mt-4
                              break-all
                              border-t
                              border-white/10
                              pt-4
                              text-xs
                              leading-5
                              text-slate-600
                            "
                          >
                            {item.source_uri}
                          </p>
                        ) : null}
                      </motion.article>
                    ))
                  ) : (
                    <EmptyState message="No supporting evidence was found." />
                  )}
                </motion.div>
              ) : null}

              {tab === "alternatives" ? (
                <motion.div
                  key="alternatives"
                  initial={{
                    opacity: 0,
                    y: 10,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                  }}
                  exit={{
                    opacity: 0,
                    y: -8,
                  }}
                  className="space-y-4"
                >
                  {ctx?.alternatives?.length ? (
                    ctx.alternatives.map((item) => (
                      <article
                        key={item.alternative_id}
                        className="
                          grid
                          gap-5
                          rounded-2xl
                          border
                          border-white/10
                          bg-black/20
                          p-5
                          md:grid-cols-[1fr_auto]
                        "
                      >
                        <div>
                          <div className="text-xs uppercase tracking-widest text-slate-500">
                            Rejected alternative
                          </div>

                          <h3 className="mt-2 text-lg font-medium">
                            {item.alternative_name}
                          </h3>

                          {item.description ? (
                            <p className="mt-2 text-sm leading-6 text-slate-400">
                              {item.description}
                            </p>
                          ) : null}

                          {item.rejection_reason ? (
                            <div
                              className="
                                mt-4
                                rounded-xl
                                border
                                border-red-300/15
                                bg-red-300/5
                                p-4
                              "
                            >
                              <div className="text-xs uppercase tracking-widest text-red-200/60">
                                Rejection reason
                              </div>
                              <p className="mt-2 text-sm leading-6 text-red-100/80">
                                {item.rejection_reason}
                              </p>
                            </div>
                          ) : null}
                        </div>

                        {typeof item.evaluation_score === "number" ? (
                          <div
                            className="
                              flex
                              h-20
                              min-w-20
                              flex-col
                              items-center
                              justify-center
                              rounded-2xl
                              border
                              border-white/10
                              bg-white/5
                            "
                          >
                            <div className="text-2xl font-semibold">
                              {item.evaluation_score}
                            </div>
                            <div className="text-xs text-slate-500">
                              Score
                            </div>
                          </div>
                        ) : null}
                      </article>
                    ))
                  ) : (
                    <EmptyState message="No rejected alternatives were found." />
                  )}
                </motion.div>
              ) : null}

              {tab === "impact" ? (
                <motion.div
                  key="impact"
                  initial={{
                    opacity: 0,
                    y: 10,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                  }}
                  exit={{
                    opacity: 0,
                    y: -8,
                  }}
                  className="grid gap-4 md:grid-cols-2"
                >
                  {allImpacts.length ? (
                    allImpacts.map((item) => (
                      <article
                        key={item.id}
                        className={`
                          rounded-2xl
                          border
                          p-5
                          ${getCriticalityStyle(item.criticality)}
                        `}
                      >
                        <div className="flex items-start gap-3">
                          <ShieldAlert
                            className="mt-0.5 shrink-0"
                            size={20}
                          />

                          <div className="min-w-0">
                            <div className="text-xs uppercase tracking-widest opacity-60">
                              {item.category}
                            </div>

                            <h3 className="mt-2 font-medium">
                              {item.name}
                            </h3>

                            <div className="mt-3 flex flex-wrap gap-2">
                              {item.criticality ? (
                                <span
                                  className="
                                    rounded-full
                                    border
                                    border-current/20
                                    px-2.5
                                    py-1
                                    text-xs
                                  "
                                >
                                  {item.criticality}
                                </span>
                              ) : null}

                              {item.ownerTeam ? (
                                <span
                                  className="
                                    rounded-full
                                    border
                                    border-current/20
                                    px-2.5
                                    py-1
                                    text-xs
                                  "
                                >
                                  {item.ownerTeam}
                                </span>
                              ) : null}
                            </div>

                            {item.impactType ? (
                              <p className="mt-3 text-sm leading-6 opacity-70">
                                {item.impactType}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    ))
                  ) : (
                    <EmptyState message="No affected applications were found." />
                  )}
                </motion.div>
              ) : null}

              {tab === "risks" ? (
                <motion.div
                  key="risks"
                  initial={{
                    opacity: 0,
                    y: 10,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                  }}
                  exit={{
                    opacity: 0,
                    y: -8,
                  }}
                  className="space-y-3"
                >
                  {ctx?.risks?.length ? (
                    ctx.risks.map((item) => (
                      <article
                        key={item.risk_id}
                        className="
                          flex
                          flex-col
                          justify-between
                          gap-4
                          rounded-2xl
                          border
                          border-white/10
                          bg-black/20
                          p-5
                          sm:flex-row
                          sm:items-center
                        "
                      >
                        <div>
                          <h3 className="font-medium leading-6">
                            {item.risk_title}
                          </h3>

                          <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                            {item.risk_status ? (
                              <span>Status: {item.risk_status}</span>
                            ) : null}

                            {item.response_type ? (
                              <span>Response: {item.response_type}</span>
                            ) : null}
                          </div>
                        </div>

                        <span
                          className={`
                            self-start
                            rounded-full
                            border
                            px-3
                            py-1.5
                            text-xs
                            sm:self-auto
                            ${getRiskStyle(item.severity)}
                          `}
                        >
                          {item.severity || "Unknown"}
                        </span>
                      </article>
                    ))
                  ) : (
                    <EmptyState message="No related risks were found." />
                  )}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </section>

        {/* Footer/status area */}
        <footer
          className="
            mt-5
            flex
            flex-col
            justify-between
            gap-3
            px-2
            pb-4
            pt-2
            text-xs
            text-slate-600
            sm:flex-row
          "
        >
          <p>
            Enterprise Decision Memory · Spanner Graph context layer
          </p>

          <p>
            {ctx
              ? `${ctx.evidence.length} evidence records · ${allImpacts.length} impacted applications`
              : "Waiting for context"}
          </p>
        </footer>
      </main>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div
      className="
        col-span-full
        flex
        min-h-44
        items-center
        justify-center
        rounded-2xl
        border
        border-dashed
        border-white/10
        bg-black/10
        p-6
        text-center
      "
    >
      <div>
        <AlertCircle
          className="mx-auto text-slate-600"
          size={24}
        />
        <p className="mt-3 text-sm text-slate-500">{message}</p>
      </div>
    </div>
  );
}