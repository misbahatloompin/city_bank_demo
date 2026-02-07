"use client";

import { useFormState } from "react-dom";
import { runAnalysis } from "./actions";

const initialState: { error?: string; runId?: string } = {};

export default function UploadPage() {
  const [state, formAction] = useFormState(runAnalysis, initialState);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold">Upload & Configure</h2>
        <p className="text-sm text-slate-300">
          Upload your taxonomy and datasets to run the Ratings/Reviews and Facebook pipelines.
        </p>
      </div>

      <form action={formAction} className="space-y-6 rounded-xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">Target bank</span>
            <input
              name="targetBank"
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              placeholder="City Bank"
              required
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">Competitor banks (comma separated)</span>
            <input
              name="competitorBanks"
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              placeholder="DBBL, BRAC Bank"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">Tag dictionary JSON</span>
            <input name="tagDictionary" type="file" accept=".json" required />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">Target reviews (JSON/CSV)</span>
            <input name="targetReviews" type="file" accept=".json,.csv" required />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">Competitor reviews (JSON/CSV)</span>
            <input name="competitorReviews" type="file" accept=".json,.csv" />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">Target Facebook owned (JSON/CSV)</span>
            <input name="targetFacebookOwned" type="file" accept=".json,.csv" required />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">Facebook earned (JSON/CSV)</span>
            <input name="facebookEarned" type="file" accept=".json,.csv" required />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">Tagging mode</span>
            <select name="taggingMode" className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm">
              <option value="hybrid_regex_semantic">Hybrid (regex + semantic)</option>
              <option value="strict_regex">Strict regex</option>
            </select>
          </label>
        </div>

        {state?.error ? <p className="text-sm text-rose-400">{state.error}</p> : null}

        <button
          type="submit"
          className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950"
        >
          Run Analysis
        </button>
      </form>
    </div>
  );
}
