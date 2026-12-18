// Grafici delle dashboard con Bklit UI (registry shadcn, componenti in src/components/charts).
import '../styles/charts.css';
import { AreaChart } from '@/components/charts/area-chart';
import { Area } from '@/components/charts/area';
import { Grid } from '@/components/charts/grid';
import { XAxis } from '@/components/charts/x-axis';
import { ChartTooltip } from '@/components/charts/tooltip/chart-tooltip';
import { FunnelChart } from '@/components/charts/funnel-chart';
import { RingChart } from '@/components/charts/ring-chart';
import { Ring } from '@/components/charts/ring';
import { useState } from 'react';
import { AreaSparkline, BarSparkline } from '@/components/charts/sparkline';

const NAVY = '#13254a';
const FRUIT = '#f25c4f';
const SKY = '#8a9bc0';

/** Andamento degli ultimi 30 giorni: click, prenotazioni e nuovi clienti */
export function TrendChart({ series }) {
  const data = series.map((d) => ({
    date: new Date(`${d.day}T12:00:00`),
    Click: d.clicks,
    Prenotazioni: d.leads,
    Clienti: d.conversions,
  }));
  return (
    <div className="bk-chart" role="img" aria-label="Click, prenotazioni e nuovi clienti negli ultimi 30 giorni">
      <AreaChart data={data} aspectRatio="3.4 / 1" margin={{ top: 24, right: 16, bottom: 36, left: 16 }}>
        <Grid horizontal />
        <Area dataKey="Click" fill={NAVY} fillOpacity={0.22} fadeEdges />
        <Area dataKey="Prenotazioni" fill={SKY} fillOpacity={0.25} fadeEdges />
        <Area dataKey="Clienti" fill={FRUIT} fillOpacity={0.35} />
        <XAxis numTicks={4} />
        <ChartTooltip />
      </AreaChart>
      <p className="bk-legend"><i style={{ background: NAVY }} />Click <i style={{ background: SKY }} />Prenotazioni <i style={{ background: FRUIT }} />Clienti</p>
    </div>
  );
}

/** Imbuto del passaparola: dal click al cliente pagante */
export function Funnel({ clicks, leads, conversions }) {
  const data = [
    { label: 'Click', value: Math.max(clicks, 0), color: NAVY },
    { label: 'Prenotazioni', value: Math.max(leads, 0), color: '#3d5a99' },
    { label: 'Clienti', value: Math.max(conversions, 0), color: FRUIT },
  ];
  if (!clicks) return <p className="muted">Ancora nessun click: condividi i link degli Ambassador.</p>;
  return (
    <div className="bk-funnel">
      <FunnelChart data={data} layers={3} gap={6} formatValue={(v) => v.toLocaleString('it-IT')} formatPercentage={(p) => `${p.toFixed(p < 10 ? 1 : 0).replace('.', ',')}%`} />
    </div>
  );
}

/** Anelli: Ambassador attivi sul totale e crediti già spesi in negozio */
export function HealthRings({ active, total, credits, redeemed }) {
  const data = [
    { label: 'Ambassador attivi', value: Math.round((active / Math.max(total, 1)) * 100), maxValue: 100, color: NAVY },
    { label: 'Crediti spesi', value: Math.round((redeemed / Math.max(credits, 1)) * 100), maxValue: 100, color: FRUIT },
  ];
  const pct = (v, m) => `${Math.round((v / Math.max(m, 1)) * 100)}%`;
  // Al centro la percentuale dell'anello sotto il cursore (di base: Ambassador attivi)
  const [hover, setHover] = useState(null);
  const shown = data[hover ?? 0];
  return (
    <div className="bk-rings">
      <div className="bk-ring-wrap">
        <RingChart data={data} size={200} strokeWidth={14} ringGap={8} baseInnerRadius={52} hoveredIndex={hover} onHoverChange={setHover}>
          {data.map((d, i) => <Ring key={d.label} index={i} />)}
        </RingChart>
        <div className="bk-center" aria-hidden="true"><b>{shown.value}%</b><span>{shown.label}</span></div>
      </div>
      <ul>
        <li><i style={{ background: NAVY }} /><span>Ambassador attivi</span><b>{pct(active, total)}</b><small>{active} su {total}</small></li>
        <li><i style={{ background: FRUIT }} /><span>Crediti spesi in negozio</span><b>{pct(redeemed, credits)}</b><small>del totale erogato</small></li>
      </ul>
    </div>
  );
}

/** Mini grafici dentro le card KPI */
export function KpiSpark({ series, k, kind = 'area', color = NAVY }) {
  const rows = series.map((d) => ({ v: d[k] }));
  const C = kind === 'bar' ? BarSparkline : AreaSparkline;
  return (
    <div className="kpi-spark" aria-hidden="true">
      <C data={rows} dataKey="v" height={36} color={color} {...(kind === 'bar' ? { barRadius: 2 } : { fill: 'gradient' })} />
    </div>
  );
}
