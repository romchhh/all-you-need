'use client';

interface ChartDataPoint {
  date: string;
  count: number;
}

interface SimpleChartProps {
  data: ChartDataPoint[];
  title: string;
  color?: string;
  height?: number;
}

export default function SimpleChart({
  data,
  title,
  color = '#1A1A1A',
  height = 200,
}: SimpleChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="h-full rounded-lg border border-[#EAEAEA] bg-white p-4">
        <h3 className="text-sm font-semibold text-[#1A1A1A]">{title}</h3>
        <div className="flex h-32 items-center justify-center text-sm text-[#787774]">Немає даних</div>
      </div>
    );
  }

  const maxCount = Math.max(...data.map((d) => d.count), 1);
  const chartHeight = height - 48;
  const barWidth = Math.max(4, (100 / data.length) * 0.72);

  return (
    <div className="w-full max-w-full rounded-lg border border-[#EAEAEA] bg-white p-4">
      <h3 className="mb-3 text-sm font-semibold text-[#1A1A1A]">{title}</h3>
      <div className="relative w-full max-w-full" style={{ height: `${height}px` }}>
        <svg
          width="100%"
          height={height}
          className="w-full overflow-visible"
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
        >
          {[0, maxCount / 2, maxCount].map((value, idx) => {
            const y = height - 28 - (value / maxCount) * chartHeight;
            return (
              <g key={idx}>
                <line x1="0" y1={y} x2="100" y2={y} stroke="#EAEAEA" strokeWidth="0.4" />
                <text x="0" y={y - 2} className="fill-[#787774]" fontSize="3.2">
                  {Math.round(value)}
                </text>
              </g>
            );
          })}
          {data.map((point, index) => {
            const barHeight = maxCount > 0 ? (point.count / maxCount) * chartHeight : 0;
            const x = (index / data.length) * 100 + (100 / data.length - barWidth) / 2;
            return (
              <rect
                key={index}
                x={`${x}%`}
                y={height - 28 - barHeight}
                width={`${barWidth}%`}
                height={Math.max(barHeight, point.count > 0 ? 1 : 0)}
                fill={color}
                opacity={0.86}
              />
            );
          })}
        </svg>
        <div className="mt-2 flex justify-between overflow-x-auto text-[11px] text-[#787774]">
          {data.map((point, index) => {
            if (index % 5 === 0 || index === data.length - 1) {
              const date = new Date(point.date);
              return (
                <span key={index} className="shrink-0 whitespace-nowrap tabular-nums">
                  {Number.isNaN(date.getTime())
                    ? point.date
                    : `${date.getDate()}/${date.getMonth() + 1}`}
                </span>
              );
            }
            return <span key={index} className="hidden" />;
          })}
        </div>
      </div>
    </div>
  );
}
