import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const title = searchParams.get('title') || 'PrimeMart';
    const subtitle = searchParams.get('subtitle') || 'Shop at its prime.';
    const image = searchParams.get('image') || '';
    const link = searchParams.get('link') || 'primemartapp.name.ng';

    return new ImageResponse(
      (
        <div
          style={{
            height: '100%',
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#0a0a0a',
            fontFamily: 'sans-serif',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '2px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '40px',
              padding: '40px',
              width: '900px',
              height: '500px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, paddingRight: '40px' }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '20px' }}>
                <span style={{ color: 'white', fontSize: '28px', fontWeight: 'bold' }}>PrimeMart</span>
              </div>
              
              <h1 style={{ color: 'white', fontSize: '56px', fontWeight: 900, margin: 0, marginBottom: '20px' }}>
                {title}
              </h1>
              <p style={{ color: '#a1a1aa', fontSize: '28px', margin: 0, marginBottom: '40px' }}>
                {subtitle}
              </p>
              
              {/* FIXED: Removed fit-content, using flex instead */}
              <div style={{ display: 'flex', backgroundColor: '#22c55e', color: '#0a0a0a', padding: '12px 30px', borderRadius: '30px', fontSize: '24px', fontWeight: 'bold', width: 'auto' }}>
                {link}
              </div>
            </div>

            {image && (
              <div style={{ display: 'flex', width: '350px', height: '100%', borderRadius: '24px', overflow: 'hidden', border: '4px solid rgba(34, 197, 94, 0.3)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image} alt="Mockup" style={{ objectFit: 'cover', width: '100%', height: '100%' }} />
              </div>
            )}
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
      }
    );
  } catch (e: any) {
    console.log(e.message);
    return new Response(`Failed to generate the image`, { status: 500 });
  }
}