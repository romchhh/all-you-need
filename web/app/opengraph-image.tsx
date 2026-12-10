import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const alt = 'TradeGround';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#1E201D',
          padding: '64px',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            color: '#DDEFBC',
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          TradeGround
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div
            style={{
              color: '#FFFFFF',
              fontSize: 64,
              fontWeight: 700,
              lineHeight: 1.1,
              maxWidth: 900,
            }}
          >
            Маркетплейс объявлений в Германии
          </div>
          <div style={{ color: '#ABACAB', fontSize: 28, maxWidth: 820 }}>
            Купить · Продать · Найти услуги и бизнес
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            color: '#DDEFBC',
            fontSize: 22,
          }}
        >
          <span>web.tradegrnd.com</span>
          <span
            style={{
              background: '#DDEFBC',
              color: '#131313',
              borderRadius: 999,
              padding: '12px 22px',
              fontWeight: 700,
              fontSize: 20,
            }}
          >
            Разместить +
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
