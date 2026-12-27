'use client';

import { useEffect, useState } from 'react';

type MonitorCheck = {
  service: string;
  status: 'ok' | 'warning' | 'error';
  message: string;
  latencyMs?: number;
};

type MonitorLog = {
  id: number;
  serviceName: string;
  status: string;
  message: string;
  latencyMs: number | null;
  checkedAt: string;
};

type MonitoringConfig = {
  alertsEnabled: boolean;
  notifyOnWarning: boolean;
  alertCooldownMinutes: number;
};

function statusTone(status: string) {
  if (status === 'ok') return 'bg-[#EDF3EC] text-[#346538]';
  if (status === 'warning') return 'bg-[#FBF3DB] text-[#956400]';
  if (status === 'error') return 'bg-[#FDEBEC] text-[#9F2F2D]';
  return 'bg-[#F0EFEC] text-[#787774]';
}

const fieldClass =
  'mt-1 w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#1A1A1A]';

export default function AdminMonitoringPage() {
  const [checks, setChecks] = useState<MonitorCheck[]>([]);
  const [logs, setLogs] = useState<MonitorLog[]>([]);
  const [config, setConfig] = useState<MonitoringConfig>({
    alertsEnabled: true,
    notifyOnWarning: false,
    alertCooldownMinutes: 30,
  });
  const [adminCount, setAdminCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/monitoring');
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || 'Не вдалося завантажити моніторинг');
        return;
      }
      setChecks(data.checks || []);
      setLogs(data.logs || []);
      if (data.config) setConfig(data.config);
      setAdminCount(data.administratorsConfigured || 0);
    } catch {
      setError('Помилка підключення до сервера');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const saveConfig = async () => {
    setNotice('');
    const response = await fetch('/api/admin/monitoring', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'save_config', config }),
    });
    setNotice(response.ok ? 'Налаштування збережено' : 'Не вдалося зберегти налаштування');
  };

  const runChecks = async () => {
    setRunning(true);
    setNotice('');
    try {
      const response = await fetch('/api/admin/monitoring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'run_checks' }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setChecks(data.checks || []);
        setLogs(data.logs || []);
      } else {
        setError(data.error || 'Перевірка не виконалась');
      }
    } finally {
      setRunning(false);
    }
  };

  const testAlert = async () => {
    const response = await fetch('/api/admin/monitoring', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'test_alert' }),
    });
    const data = await response.json().catch(() => ({}));
    setNotice(`Тестове сповіщення: надіслано ${data.sent ?? 0}, помилок ${data.failed ?? 0}`);
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#787774]">
        Завантаження…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">Огляд</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">Моніторинг</h1>
          <p className="mt-1 text-sm text-[#787774]">Стан додатку, бази, бота, модерації та парсера</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => void runChecks()}
            disabled={running}
            className="rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {running ? 'Перевірка…' : 'Запустити перевірку'}
          </button>
          <button
            type="button"
            onClick={() => void testAlert()}
            className="rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm font-medium text-[#2F3437]"
          >
            Тест сповіщення
          </button>
        </div>
      </header>

      {error ? (
        <div className="rounded-lg border border-[#FDEBEC] bg-[#FDEBEC] px-4 py-3 text-sm text-[#9F2F2D]">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-lg border border-[#EAEAEA] bg-white px-4 py-3 text-sm text-[#1A1A1A]">
          {notice}
        </div>
      ) : null}

      <div className="rounded-lg border border-[#EAEAEA] bg-white px-4 py-3 text-sm text-[#2F3437]">
        Адмінів для сповіщень у Telegram: <b>{adminCount}</b>. Cron:{' '}
        <code className="text-xs">POST /api/cron/monitor-systems</code>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {checks.map((check) => (
          <article key={check.service} className="rounded-lg border border-[#EAEAEA] bg-white p-4">
            <div className="mb-2 flex items-start justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#1A1A1A]">{check.service}</h3>
              <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${statusTone(check.status)}`}>
                {check.status}
              </span>
            </div>
            <p className="text-sm text-[#787774]">{check.message}</p>
            {check.latencyMs != null ? (
              <p className="mt-2 text-xs tabular-nums text-[#787774]">{check.latencyMs} ms</p>
            ) : null}
          </article>
        ))}
      </div>

      <section className="rounded-lg border border-[#EAEAEA] bg-white p-4">
        <h2 className="mb-4 text-sm font-semibold text-[#1A1A1A]">Сповіщення адмінам</h2>
        <div className="space-y-4">
          <label className="flex items-center justify-between gap-4 text-sm text-[#1A1A1A]">
            <span>Увімкнути сповіщення про проблеми</span>
            <input
              type="checkbox"
              checked={config.alertsEnabled}
              onChange={(e) => setConfig({ ...config, alertsEnabled: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between gap-4 text-sm text-[#1A1A1A]">
            <span>Сповіщати також про попередження</span>
            <input
              type="checkbox"
              checked={config.notifyOnWarning}
              onChange={(e) => setConfig({ ...config, notifyOnWarning: e.target.checked })}
            />
          </label>
          <label className="block text-sm text-[#1A1A1A]">
            Кулдаун між однаковими алертами (хв)
            <input
              type="number"
              min={5}
              max={1440}
              value={config.alertCooldownMinutes}
              onChange={(e) =>
                setConfig({ ...config, alertCooldownMinutes: Number(e.target.value) || 30 })
              }
              className={fieldClass}
            />
          </label>
          <button
            type="button"
            onClick={() => void saveConfig()}
            className="rounded-md bg-[#1A1A1A] px-3 py-2 text-sm font-medium text-white"
          >
            Зберегти налаштування
          </button>
        </div>
      </section>

      <section className="rounded-lg border border-[#EAEAEA] bg-white">
        <div className="border-b border-[#EAEAEA] px-4 py-3">
          <h2 className="text-sm font-semibold text-[#1A1A1A]">Журнал перевірок</h2>
        </div>
        <div className="admin-table-wrap hidden lg:block">
          <table>
            <thead>
              <tr className="border-b border-[#EAEAEA] text-left text-[11px] uppercase tracking-[0.06em] text-[#787774]">
                <th className="px-3 py-2.5 font-medium">Час</th>
                <th className="px-3 py-2.5 font-medium">Сервіс</th>
                <th className="px-3 py-2.5 font-medium">Статус</th>
                <th className="px-3 py-2.5 font-medium">Повідомлення</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-center text-sm text-[#787774]">
                    Записів ще немає
                  </td>
                </tr>
              ) : null}
              {logs.map((row) => (
                <tr key={row.id} className="border-b border-[#F0EFEC] last:border-0">
                  <td className="whitespace-nowrap px-3 py-2.5 text-sm tabular-nums text-[#787774]">
                    {row.checkedAt?.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="px-3 py-2.5 text-sm text-[#1A1A1A]">{row.serviceName}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${statusTone(row.status)}`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-sm text-[#787774]">{row.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="space-y-2 p-3 lg:hidden">
          {logs.map((row) => (
            <div key={row.id} className="rounded-md border border-[#F0EFEC] px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-[#1A1A1A]">{row.serviceName}</p>
                <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${statusTone(row.status)}`}>
                  {row.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#787774]">{row.message}</p>
              <p className="mt-1 text-[11px] tabular-nums text-[#787774]">
                {row.checkedAt?.replace('T', ' ').slice(0, 19)}
              </p>
            </div>
          ))}
          {logs.length === 0 ? (
            <p className="px-1 py-4 text-center text-sm text-[#787774]">Записів ще немає</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
