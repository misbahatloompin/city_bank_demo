import { runAnalysis } from './actions';

export default function UploadPage() {
  return (
    <div className="space-y-6">
      <section className="card">
        <div className="card-header">Upload & Configure</div>
        <div className="card-body">
          <form action={runAnalysis} className="grid gap-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium">Target Bank</label>
                <input name="targetBank" className="mt-1 w-full rounded border px-3 py-2" required />
              </div>
              <div>
                <label className="text-sm font-medium">Competitor Banks (comma separated)</label>
                <input name="competitorBanks" className="mt-1 w-full rounded border px-3 py-2" />
              </div>
              <div>
                <label className="text-sm font-medium">Time Window</label>
                <input name="timeWindow" className="mt-1 w-full rounded border px-3 py-2" placeholder="Last 90 days" />
              </div>
              <div>
                <label className="text-sm font-medium">Channels</label>
                <input name="channels" className="mt-1 w-full rounded border px-3 py-2" placeholder="google_play, apple_app_store, facebook" />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium">TAG_DICTIONARY_JSON</span>
                <input type="file" name="tagDictionary" accept="application/json" className="mt-1 block w-full" required />
              </label>
              <label className="block">
                <span className="text-sm font-medium">TARGET_REVIEWS (JSON/CSV)</span>
                <input type="file" name="targetReviews" accept=".json,.csv" className="mt-1 block w-full" required />
              </label>
              <label className="block">
                <span className="text-sm font-medium">COMPETITOR_REVIEWS (optional)</span>
                <input type="file" name="competitorReviews" accept=".json,.csv" className="mt-1 block w-full" />
              </label>
              <label className="block">
                <span className="text-sm font-medium">TARGET_FACEBOOK_OWNED (JSON/CSV)</span>
                <input type="file" name="targetFacebookOwned" accept=".json,.csv" className="mt-1 block w-full" required />
              </label>
              <label className="block">
                <span className="text-sm font-medium">FACEBOOK_EARNED (JSON/CSV)</span>
                <input type="file" name="facebookEarned" accept=".json,.csv" className="mt-1 block w-full" required />
              </label>
            </div>

            <button type="submit" className="inline-flex w-fit items-center rounded bg-brand-600 px-4 py-2 text-white">
              Run Analysis
            </button>
          </form>
        </div>
      </section>

      <section className="card">
        <div className="card-header">Connector Stubs (offline mode)</div>
        <div className="card-body text-sm text-slate-600">
          <p>
            API connectors are provided as stubs only. Use the upload form to ingest JSON/CSV files. Data is normalized
            into the canonical schema and processed by the reviews and Facebook pipelines.
          </p>
        </div>
      </section>
    </div>
  );
}
