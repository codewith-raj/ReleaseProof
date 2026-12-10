import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  Cell,
} from 'recharts';
export default function Chart({ releases }) {
  const data = [
    ['Blocked', '#f1aa70'],
    ['Ready for review', '#5ce0bd'],
    ['Requires reanalysis', '#9e9bf7'],
  ].map(([label, color]) => ({
    label,
    color,
    count: releases.filter((r) => r.decision === label).length,
  }));
  return (
    <section className="panel chart">
      <div className="panel-head">
        <h2>Policy decisions</h2>
        <small>{releases.length} candidates</small>
      </div>
      <div aria-label={data.map((d) => d.label + ' ' + d.count).join(', ')}>
        <ResponsiveContainer width="100%" height={155}>
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 8, right: 25, left: 6, bottom: 4 }}
          >
            <XAxis type="number" allowDecimals={false} hide />
            <YAxis
              type="category"
              width={132}
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#b5c3cf', fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: '#24313a' }}
              contentStyle={{
                background: '#17232d',
                border: '1px solid #37505a',
              }}
            />
            <Bar
              dataKey="count"
              name="Candidates"
              barSize={12}
              radius={[0, 4, 4, 0]}
            >
              {data.map((d) => (
                <Cell key={d.label} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
