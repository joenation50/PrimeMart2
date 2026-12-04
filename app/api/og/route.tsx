import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';

export const runtime = 'edge';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const title = searchParams.get('title') || 'PrimeMart';
    const subtitle = searchParams.get('subtitle') || 'Shop at its prime.';
    const image = searchParams.get('image') || '';
    const link = searchParams.get('link') || 'primemartapp.name.ng';
    
    // Get theme color (remove the # symbol if it exists)
    let color = searchParams.get('color') || '22c55e'; 
    if (color.startsWith('#')) color = color.substring(1);
    const themeColor = `#${color}`;

    return new ImageResponse(
      (
        <div
          style={{
            height: '100%',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#050505',
            backgroundImage: `radial-gradient(circle at 25px 25px, ${themeColor}33 2%, transparent 0%), radial-gradient(circle at 75px 75px, ${themeColor}33 2%, transparent 0%)`,
            backgroundSize: '100px 100px',
            fontFamily: 'sans-serif',
          }}
        >
          {/* Main Glassmorphism Card */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '40px',
              padding: '50px',
              width: '1000px',
              height: '520px',
              boxShadow: `0 30px 60px -15px ${themeColor}40`,
            }}
          >
            {/* Left Side: Text Info */}
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, paddingRight: '50px' }}>
              
              {/* Top Badge */}
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '30px' }}>
                <div style={{ display: 'flex', backgroundColor: `${themeColor}20`, padding: '8px 16px', borderRadius: '20px', border: `1px solid ${themeColor}40` }}>
                  <span style={{ color: themeColor, fontSize: '20px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '2px' }}>PrimeMart Official</span>
                </div>
              </div>
              
              {/* Store Name / Product Name */}
              <h1 style={{ color: 'white', fontSize: '64px', fontWeight: 900, lineHeight: 1.1, margin: 0, marginBottom: '20px' }}>
                {title}
              </h1>
              
              {/* Bio / Price */}
              <p style={{ color: '#a1a1aa', fontSize: '32px', margin: 0, marginBottom: '40px', lineHeight: 1.4 }}>
                {subtitle}
              </p>
              
              {/* CTA Button with Theme Color */}
              <div style={{ display: 'flex', backgroundColor: themeColor, color: '#000', padding: '16px 40px', borderRadius: '30px', fontSize: '28px', fontWeight: 'bold', width: 'fit-content', boxShadow: `0 10px 30px -10px ${themeColor}` }}>
                {link}
              </div>
            </div>

            {/* Right Side: Image with Themed Ring */}
            {image && (
              <div style={{ display: 'flex', width: '380px', height: '100%', borderRadius: '30px', overflow: 'hidden', border: `6px solid ${themeColor}50`, backgroundColor: '#121212' }}>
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
    console.error(e.message);
    return new Response(`Failed to generate the image`, { status: 500 });
  }
}