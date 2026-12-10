import fs from 'node:fs';
import path from 'node:path';

const USERNAME = process.env.GITHUB_USERNAME || 'akshayraj06';
const SVG_PATH = path.resolve('assets/id-dashboard.svg');
const FOOTER_PATH = path.resolve('assets/footer-quote.svg');
const TOKEN = process.env.GITHUB_TOKEN || '';

const DAILY_QUOTES = [
  { text: '“First, solve the problem. Then, write the code.”', author: '— John Johnson' },
  { text: '“Simplicity is the soul of efficiency.”', author: '— Austin Freeman' },
  { text: '“Make it work, make it right, make it fast.”', author: '— Kent Beck' },
  { text: '“The best way to predict the future is to build it.”', author: '— Alan Kay' },
  { text: '“Consistency turns small daily commits into real-world impact.”', author: '— Engineering Mindset' },
  { text: '“Code is like humor. When you have to explain it, it’s bad.”', author: '— Cory House' },
  { text: '“Stay curious, keep shipping, and let your projects speak.”', author: '— Builder’s Note' }
];

const apiHeaders = {
  'User-Agent': 'id-dashboard-updater',
  Accept: 'application/vnd.github+json',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {})
};

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: apiHeaders });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchContributions(username) {
  const res = await fetch(`https://github.com/users/${username}/contributions`, {
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching contributions`);
  const html = await res.text();

  const cells = [...html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"[^>]*id="([^"]+)"[^>]*data-level="(\d)"/g)];
  const tips = {};
  for (const m of html.matchAll(/for="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g)) {
    tips[m[1]] = m[2].trim();
  }

  const days = cells
    .map((c) => {
      const tip = tips[c[2]] || '';
      const numMatch = tip.match(/^(\d+)\s+contribution/);
      return {
        date: c[1],
        level: parseInt(c[3], 10),
        count: numMatch ? parseInt(numMatch[1], 10) : 0
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const today = new Date().toISOString().slice(0, 10);
  const total = days.reduce((s, d) => s + d.count, 0);
  const activeDays = days.filter((d) => d.count > 0).length;

  let longest = 0;
  let running = 0;
  for (const d of days) {
    if (d.count > 0) {
      running++;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  let cur = 0;
  let idx = days.length - 1;
  while (idx >= 0 && days[idx].date > today) idx--;
  if (idx >= 0 && days[idx].count === 0) idx--;
  while (idx >= 0 && days[idx].count > 0) {
    cur++;
    idx--;
  }

  return {
    today,
    first: days[0]?.date || today,
    last: days[days.length - 1]?.date || today,
    total,
    activeDays,
    longest,
    cur,
    totalDays: days.length || 1,
    dailyAvgAll: (total / (days.length || 1)).toFixed(2),
    dailyAvgActive: (total / (activeDays || 1)).toFixed(2),
    days
  };
}

function buildSummaryBlock(user, repos, c) {
  const ns = 'iddash';
  const totalStars = Array.isArray(repos)
    ? repos.reduce((s, r) => s + (r.stargazers_count || 0), 0)
    : 0;
  const featuredNames = ['EcoPulse-AI', 'Vyapaar-Saathi', 'Memory-Game'];
  const featured = featuredNames.map((name) => {
    const r = (Array.isArray(repos) ? repos : []).find((x) => x.name === name) || {};
    const lang = r.language || 'Code';
    const stars = r.stargazers_count ?? 0;
    const forks = r.forks_count ?? 0;
    const updated = (r.updated_at || '').slice(0, 10);
    const metaParts = [`★ ${stars}`];
    if (forks > 0) metaParts.push(`${forks} fork${forks > 1 ? 's' : ''}`);
    if (updated) metaParts.push(`updated ${updated}`);
    return {
      name,
      lang,
      langColor: lang === 'TypeScript' ? '#ff4f8b' : '#2bd9ff',
      meta: metaParts.join(' · ')
    };
  });

  const activePct = Math.round((c.activeDays / c.totalDays) * 100);

  return `<!-- DYNAMIC_SUMMARY_START -->
    <rect x="340" y="0" width="138" height="24" rx="8" fill="#13122a" stroke="#2bd9ff" stroke-opacity="0.45" stroke-width="1"/>
    <text x="409" y="15.5" text-anchor="middle" class="${ns}-mono" font-size="9.5" font-weight="600" fill="#2bd9ff">VERIFIED ${c.today}</text>

    <text x="0" y="50" class="${ns}-display" font-size="25" font-weight="700" fill="#f4f6ff">GitHub Activity &amp; Telemetry</text>

    <!-- 3x2 Verified Summary Cards -->
    <g transform="translate(0, 68)">
      <!-- Row 1 -->
      <rect x="0" y="0" width="152" height="82" rx="14" fill="#13122a" stroke="url(#${ns}_border)" stroke-width="1"/>
      <text x="14" y="22" class="${ns}-mono" font-size="9.5" font-weight="600" fill="#7c85ab">TOTAL CONTRIBS</text>
      <text x="14" y="53" class="${ns}-display" font-size="28" font-weight="700" fill="#2bd9ff">${c.total}</text>
      <text x="14" y="70" class="${ns}-mono" font-size="9.5" fill="#a8b0d3">last 12 months</text>

      <rect x="163" y="0" width="152" height="82" rx="14" fill="#13122a" stroke="url(#${ns}_border)" stroke-width="1"/>
      <text x="177" y="22" class="${ns}-mono" font-size="9.5" font-weight="600" fill="#7c85ab">CURRENT STREAK</text>
      <text x="177" y="53" class="${ns}-display" font-size="28" font-weight="700" fill="#f4f6ff">${c.cur}d</text>
      <text x="177" y="70" class="${ns}-mono" font-size="9.5" fill="#a8b0d3">as of ${c.today}</text>

      <rect x="326" y="0" width="152" height="82" rx="14" fill="#13122a" stroke="url(#${ns}_border)" stroke-width="1"/>
      <text x="340" y="22" class="${ns}-mono" font-size="9.5" font-weight="600" fill="#7c85ab">LONGEST STREAK</text>
      <text x="340" y="53" class="${ns}-display" font-size="28" font-weight="700" fill="#ff4f8b">${c.longest}d</text>
      <text x="340" y="70" class="${ns}-mono" font-size="9.5" fill="#a8b0d3">verified peak</text>

      <!-- Row 2 -->
      <rect x="0" y="92" width="152" height="82" rx="14" fill="#13122a" stroke="url(#${ns}_border)" stroke-width="1"/>
      <text x="14" y="114" class="${ns}-mono" font-size="9.5" font-weight="600" fill="#7c85ab">ACTIVE DAYS</text>
      <text x="14" y="145" class="${ns}-display" font-size="28" font-weight="700" fill="#2bd9ff">${c.activeDays}</text>
      <text x="14" y="162" class="${ns}-mono" font-size="9.5" fill="#a8b0d3">of ${c.totalDays} days (${activePct}%)</text>

      <rect x="163" y="92" width="152" height="82" rx="14" fill="#13122a" stroke="url(#${ns}_border)" stroke-width="1"/>
      <text x="177" y="114" class="${ns}-mono" font-size="9.5" font-weight="600" fill="#7c85ab">DAILY AVERAGE</text>
      <text x="177" y="145" class="${ns}-display" font-size="28" font-weight="700" fill="#f4f6ff">${c.dailyAvgAll}</text>
      <text x="177" y="162" class="${ns}-mono" font-size="9.5" fill="#a8b0d3">${c.dailyAvgActive} / active day</text>

      <rect x="326" y="92" width="152" height="82" rx="14" fill="#13122a" stroke="url(#${ns}_border)" stroke-width="1"/>
      <text x="340" y="114" class="${ns}-mono" font-size="9.5" font-weight="600" fill="#7c85ab">REPOS &amp; STARS</text>
      <text x="340" y="145" class="${ns}-display" font-size="26" font-weight="700" fill="#ff4f8b">${user.public_repos ?? 0} <tspan font-size="16" fill="#7c85ab">/</tspan> ${totalStars}★</text>
      <text x="340" y="162" class="${ns}-mono" font-size="9.5" fill="#a8b0d3">${user.followers ?? 0} followers · ${user.following ?? 0} fol.</text>
    </g>

    <!-- Featured Verified Repos -->
    <g transform="translate(0, 260)">
      <rect x="0" y="0" width="478" height="126" rx="16" fill="#13122a" stroke="url(#${ns}_border)" stroke-width="1"/>
      <text x="18" y="24" class="${ns}-mono" font-size="10.5" font-weight="600" fill="#ff4f8b" letter-spacing="0.8">FEATURED REPOSITORIES</text>

      <text x="18" y="52" class="${ns}-display" font-size="14" font-weight="700" fill="#f4f6ff">${esc(featured[0].name)}</text>
      <text x="150" y="52" class="${ns}-mono" font-size="11" fill="${featured[0].langColor}">${esc(featured[0].lang)}</text>
      <text x="458" y="52" text-anchor="end" class="${ns}-mono" font-size="11" fill="#a8b0d3">${esc(featured[0].meta)}</text>

      <line x1="18" y1="64" x2="460" y2="64" stroke="#252347" stroke-width="1"/>
      <text x="18" y="84" class="${ns}-display" font-size="14" font-weight="700" fill="#f4f6ff">${esc(featured[1].name)}</text>
      <text x="150" y="84" class="${ns}-mono" font-size="11" fill="${featured[1].langColor}">${esc(featured[1].lang)}</text>
      <text x="458" y="84" text-anchor="end" class="${ns}-mono" font-size="11" fill="#a8b0d3">${esc(featured[1].meta)}</text>

      <line x1="18" y1="96" x2="460" y2="96" stroke="#252347" stroke-width="1"/>
      <text x="18" y="114" class="${ns}-display" font-size="14" font-weight="700" fill="#f4f6ff">${esc(featured[2].name)}</text>
      <text x="150" y="114" class="${ns}-mono" font-size="11" fill="${featured[2].langColor}">${esc(featured[2].lang)}</text>
      <text x="458" y="114" text-anchor="end" class="${ns}-mono" font-size="11" fill="#a8b0d3">${esc(featured[2].meta)}</text>
    </g>
    <!-- DYNAMIC_SUMMARY_END -->`;
}

function buildGraphBlock(c) {
  const ns = 'iddash';
  const levelColors = ['#181733', '#124a68', '#1c86b5', '#2bd9ff', '#ff4f8b'];
  const days = c.days || [];
  const startDow = days.length ? new Date(`${days[0].date}T00:00:00Z`).getUTCDay() : 0;
  const cellsSvg = [];
  const weekTotals = [];
  const monthLabels = [];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let lastMonth = -1;

  days.forEach((d, idx) => {
    const pos = startDow + idx;
    const col = Math.floor(pos / 7);
    const row = pos % 7;
    const x = col * 14.5;
    const y = row * 14.5;
    const color = levelColors[d.level] || levelColors[0];
    cellsSvg.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="11" height="11" rx="2.5" fill="${color}"/>`);
    weekTotals[col] = (weekTotals[col] || 0) + d.count;
    const m = parseInt(d.date.slice(5, 7), 10) - 1;
    if (row === 0 && m !== lastMonth) {
      monthLabels.push(`<text x="${x.toFixed(1)}" y="-6" class="${ns}-mono" font-size="9" fill="#7c85ab">${monthNames[m]}</text>`);
      lastMonth = m;
    }
  });

  const maxWeek = Math.max(1, ...weekTotals);
  const sparkPts = weekTotals
    .map((v, col) => `${col === 0 ? 'M' : 'L'}${(col * 14.5 + 5.5).toFixed(1)},${(34 - (v / maxWeek) * 28).toFixed(1)}`)
    .join(' ');
  const sparkArea = `${sparkPts} L${((weekTotals.length - 1) * 14.5 + 5.5).toFixed(1)},36 L5.5,36 Z`;

  return `<!-- DYNAMIC_GRAPH_START -->
    <rect x="0" y="0" width="816" height="236" rx="18" fill="#13122a" stroke="url(#${ns}_border)" stroke-width="1.25"/>
    <text x="22" y="28" class="${ns}-mono" font-size="11" font-weight="600" fill="#2bd9ff" letter-spacing="1">CONTRIBUTION ACTIVITY GRAPH</text>
    <text x="255" y="28" class="${ns}-mono" font-size="10.5" fill="#9da6cc">${c.total} contributions · ${c.first} to ${c.last}</text>

    <!-- Legend -->
    <g transform="translate(664, 17)">
      <text x="0" y="10" class="${ns}-mono" font-size="9.5" fill="#7c85ab">Less</text>
      ${levelColors.map((col, i) => `<rect x="${30 + i * 14}" y="1" width="10" height="10" rx="2" fill="${col}"/>`).join('')}
      <text x="104" y="10" class="${ns}-mono" font-size="9.5" fill="#7c85ab">More</text>
    </g>

    <!-- 53-week Heatmap -->
    <g transform="translate(24, 58)">
      ${monthLabels.join('\n      ')}
      ${cellsSvg.join('\n      ')}
    </g>

    <!-- Weekly Activity Sparkline -->
    <g transform="translate(24, 176)">
      <text x="0" y="12" class="${ns}-mono" font-size="9" fill="#7c85ab">WEEKLY CADENCE</text>
      <g transform="translate(0, 12)">
        <path d="${sparkArea}" fill="url(#${ns}_spark_fill)"/>
        <path d="${sparkPts}" fill="none" stroke="url(#${ns}_accent)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </g>
    <!-- DYNAMIC_GRAPH_END -->`;
}

async function main() {
  const [user, repos, contribs] = await Promise.all([
    fetchJson(`https://api.github.com/users/${USERNAME}`),
    fetchJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100`),
    fetchContributions(USERNAME)
  ]);

  let svg = fs.readFileSync(SVG_PATH, 'utf8');
  const summaryRe = /<!-- DYNAMIC_SUMMARY_START -->[\s\S]*?<!-- DYNAMIC_SUMMARY_END -->/;
  const graphRe = /<!-- DYNAMIC_GRAPH_START -->[\s\S]*?<!-- DYNAMIC_GRAPH_END -->/;

  if (!summaryRe.test(svg) || !graphRe.test(svg)) {
    throw new Error('Dynamic markers not found in assets/id-dashboard.svg');
  }

  svg = svg.replace(summaryRe, buildSummaryBlock(user, repos, contribs));
  svg = svg.replace(graphRe, buildGraphBlock(contribs));
  fs.writeFileSync(SVG_PATH, svg, 'utf8');

  if (fs.existsSync(FOOTER_PATH)) {
    let footer = fs.readFileSync(FOOTER_PATH, 'utf8');
    const quoteRe = /<!-- DYNAMIC_QUOTE_START -->[\s\S]*?<!-- DYNAMIC_QUOTE_END -->/;
    if (quoteRe.test(footer)) {
      const dayIdx = Math.floor(Date.now() / 86400000) % DAILY_QUOTES.length;
      const q = DAILY_QUOTES[dayIdx];
      const block = `<!-- DYNAMIC_QUOTE_START -->
  <g transform="translate(42, 66)">
    <rect x="0" y="0" width="816" height="68" rx="14" fill="#13122a" stroke="url(#foot_border)" stroke-width="1"/>
    <rect x="0" y="14" width="3.5" height="40" rx="1.75" fill="url(#foot_accent)"/>
    <text x="22" y="31" class="foot-display" font-size="17" font-weight="700" fill="#f4f6ff">${esc(q.text)}</text>
    <text x="22" y="52" class="foot-mono" font-size="11.5" font-weight="600" fill="#2bd9ff">${esc(q.author)}</text>
  </g>
  <!-- DYNAMIC_QUOTE_END -->`;
      footer = footer.replace(quoteRe, block);
      fs.writeFileSync(FOOTER_PATH, footer, 'utf8');
    }
  }

  console.log(
    `Updated id-dashboard.svg (${contribs.total} contribs, cur=${contribs.cur}d, longest=${contribs.longest}d, active=${contribs.activeDays}d, repos=${user.public_repos})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
