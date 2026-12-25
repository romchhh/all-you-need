'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface ImportResult {
  success: number;
  failed: number;
  skipped: number;
  errors: string[];
}

const fileClass =
  'block w-full text-sm text-[#787774] file:mr-3 file:rounded-md file:border-0 file:bg-[#F0EFEC] file:px-3 file:py-2 file:text-sm file:font-medium file:text-[#1A1A1A]';

export default function ImportListingsPage() {
  const router = useRouter();
  const [jsonFile, setJsonFile] = useState<File | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState('');

  const handleImport = async () => {
    if (!jsonFile) {
      alert('Будь ласка, виберіть JSON файл');
      return;
    }

    setLoading(true);
    setResult(null);
    setProgress('Завантаження файлів...');

    try {
      const formData = new FormData();
      formData.append('json', jsonFile);
      if (zipFile) formData.append('zip', zipFile);

      const response = await fetch('/api/admin/listings/import', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Помилка імпорту');
      }

      setResult({
        success: data.success || 0,
        failed: data.failed || 0,
        skipped: data.skipped || 0,
        errors: data.errors || [],
      });
      setProgress('Імпорт завершено');
    } catch (error) {
      setResult({
        success: 0,
        failed: 0,
        skipped: 0,
        errors: [error instanceof Error ? error.message : 'Невідома помилка'],
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#787774]">Каталог</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1A1A]">Імпорт оголошень</h1>
        <p className="mt-1 text-sm text-[#787774]">
          JSON з оголошеннями та за потреби ZIP з фотографіями
        </p>
      </header>

      <section className="space-y-5 rounded-lg border border-[#EAEAEA] bg-white p-4 sm:p-5">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[#1A1A1A]">JSON файл з оголошеннями</span>
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => setJsonFile(e.target.files?.[0] || null)}
            className={fileClass}
            disabled={loading}
          />
          {jsonFile ? (
            <p className="mt-2 text-sm text-[#787774]">
              Вибрано: {jsonFile.name} ({(jsonFile.size / 1024).toFixed(2)} KB)
            </p>
          ) : null}
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[#1A1A1A]">ZIP з фотографіями</span>
          <input
            type="file"
            accept=".zip,application/zip"
            onChange={(e) => setZipFile(e.target.files?.[0] || null)}
            className={fileClass}
            disabled={loading}
          />
          {zipFile ? (
            <p className="mt-2 text-sm text-[#787774]">
              Вибрано: {zipFile.name} ({(zipFile.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          ) : null}
        </label>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => void handleImport()}
            disabled={loading || !jsonFile}
            className="rounded-md bg-[#1A1A1A] px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            {loading ? 'Імпорт…' : 'Почати імпорт'}
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/listings?source=marketplace')}
            className="rounded-md border border-[#EAEAEA] bg-white px-4 py-2 text-sm font-medium text-[#2F3437]"
          >
            До оголошень
          </button>
        </div>

        {loading && progress ? (
          <div className="rounded-md bg-[#F7F6F3] px-3 py-2 text-sm text-[#1A1A1A]">{progress}</div>
        ) : null}

        {result ? (
          <div className="rounded-md border border-[#EAEAEA] bg-[#F7F6F3] p-4 text-sm">
            <p className="font-medium text-[#1A1A1A]">Результати імпорту</p>
            <p className="mt-2 text-[#346538]">Успішно: {result.success}</p>
            {result.failed > 0 ? <p className="text-[#9F2F2D]">Помилок: {result.failed}</p> : null}
            {result.skipped > 0 ? <p className="text-[#787774]">Пропущено дублікатів: {result.skipped}</p> : null}
            {result.errors.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[#9F2F2D]">
                {result.errors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div className="rounded-lg bg-[#F7F6F3] p-4">
          <h2 className="mb-2 text-sm font-semibold text-[#1A1A1A]">Формат JSON</h2>
          <pre className="admin-table-wrap max-w-full overflow-x-auto rounded-md border border-[#EAEAEA] bg-white p-3 text-xs text-[#1A1A1A]">
{`[
  {
    "telegramId": "123456789",
    "title": "Назва товару",
    "description": "Опис товару",
    "price": "100",
    "currency": "EUR",
    "isFree": false,
    "category": "electronics",
    "subcategory": "smartphones",
    "location": "Гамбург",
    "condition": "used",
    "images": ["photo1.jpg", "photo2.jpg"]
  }
]`}
          </pre>
          <p className="mt-2 text-sm text-[#787774]">
            Назви фото в ZIP мають збігатися з полем images кожного оголошення.
          </p>
        </div>
      </section>
    </div>
  );
}
