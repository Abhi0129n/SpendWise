import {
  Activity,
  AlertOctagon,
  BarChart3,
  Check,
  Sparkles,
  Tags,
  TrendingUp,
} from "lucide-react";

function ComingSoonBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
      <Sparkles className="h-3 w-3" />
      Coming Soon
    </span>
  );
}

function CategorisationSection() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-900">
              <Tags className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Automatic Expense Categorisation
              </h3>
              <p className="text-xs text-slate-500">
                ML-powered category prediction with confidence score
              </p>
            </div>
          </div>
          <ComingSoonBadge />
        </div>

        <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-500">Predicted Category</span>
            <span className="font-medium text-slate-700">
              Awaiting ML integration
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-500">Prediction Confidence Score</span>
            <span className="font-medium text-slate-700">—</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          Human-in-the-loop feedback will improve future accuracy.
        </p>
        <button
          type="button"
          disabled
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-400 cursor-not-allowed"
        >
          <Check className="h-3.5 w-3.5" />
          Correct Category
        </button>
      </div>
    </section>
  );
}

function AnomalyDetectionSection() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
              <AlertOctagon className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Unusual Spending Alerts
              </h3>
              <p className="text-xs text-slate-500">
                Anomaly detection with explainable reason codes
              </p>
            </div>
          </div>
          <ComingSoonBadge />
        </div>

        <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-500">Detected Alerts</span>
            <span className="font-medium text-slate-700">No alerts yet</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-500">Anomaly Reason Codes</span>
            <span className="font-medium text-slate-700">—</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          Reason codes will highlight spikes in amount or frequency.
        </p>
        <button
          type="button"
          disabled
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-400 cursor-not-allowed"
        >
          Dismiss Alert
        </button>
      </div>
    </section>
  );
}

function ExpenditureForecastSection() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Next-Month Expenditure Forecast
            </h3>
            <p className="text-xs text-slate-500">
              Time-series spending projection and confidence interval
            </p>
          </div>
        </div>
        <ComingSoonBadge />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-medium text-slate-500">
            Projected Next-Month Spend
          </p>
          <p className="mt-1.5 text-lg font-semibold text-slate-400">—</p>
        </div>
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-medium text-slate-500">
            Forecast Confidence Range
          </p>
          <p className="mt-1.5 text-lg font-semibold text-slate-400">—</p>
        </div>
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Time-series forecasting models will populate projections once connected
        to the ML service.
      </p>
    </section>
  );
}

function ShapExplainabilitySection() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-900">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              SHAP Feature-Impact Visualisation
            </h3>
            <p className="text-xs text-slate-500">
              Transparent breakdown of factors driving each ML prediction
            </p>
          </div>
        </div>
        <ComingSoonBadge />
      </div>

      <div className="mt-5 flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
        <Activity className="h-7 w-7 text-slate-300 mb-2" />
        <p className="text-sm font-medium text-slate-600">
          SHAP feature-impact chart will appear here
        </p>
        <p className="mt-1 text-xs text-slate-400 max-w-md">
          No synthetic or placeholder model values are shown until real SHAP
          attribution endpoints are integrated.
        </p>
      </div>
    </section>
  );
}

export default function Insights() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            AI Financial Insights
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Upcoming machine-learning capabilities for smart categorisation,
            anomaly detection, forecasting, and explainability.
          </p>
        </div>
        <ComingSoonBadge />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <CategorisationSection />
        <AnomalyDetectionSection />
        <ExpenditureForecastSection />
        <ShapExplainabilitySection />
      </div>
    </div>
  );
}
