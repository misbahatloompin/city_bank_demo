import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/storage';

export const GET = async () => {
  const run = await prisma.analysisRun.findFirst({ orderBy: { createdAt: 'desc' } });
  const actions = run ? await prisma.nba.findMany({ where: { runId: run.id } }) : [];

  const headers = [
    'nba_id',
    'title',
    'objective',
    'primary_tags',
    'channels_impacted',
    'root_cause_hypothesis',
    'recommended_actions',
    'metrics_to_track',
    'PXS_lift_est',
    'BXS_lift_est',
    'churn_risk_reduction_est_pct',
    'effort',
    'time_to_value',
    'score'
  ];

  const rows = actions.map((action) => {
    const data = action.nba as Record<string, any>;
    return [
      data.nba_id,
      data.title,
      (data.objective ?? []).join('; '),
      (data.primary_tags ?? []).join('; '),
      (data.channels_impacted ?? []).join('; '),
      data.root_cause_hypothesis,
      (data.recommended_actions ?? []).join('; '),
      (data.metrics_to_track ?? []).join('; '),
      data.expected_impact?.PXS_lift_est,
      data.expected_impact?.BXS_lift_est,
      data.expected_impact?.churn_risk_reduction_est_pct,
      data.effort,
      data.time_to_value,
      data.score
    ];
  });

  const csv = [headers, ...rows]
    .map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': 'attachment; filename="nbas.csv"'
    }
  });
};
