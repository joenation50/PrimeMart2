import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';

export const runtime = 'edge';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const title = searchParams.get('title') || 'PrimeMart Store';
    const subtitle = searchParams.get('subtitle') || 'Shop verified items on PrimeMart.';
    const image = searchParams.get('image') || '';
    const link = searchParams.get('link') || 'primemartapp.name.ng';
    
    // Theme color (remove # if present)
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
            padding: '40px',
          }}
        >
          {/* Massive Glassmorphism Container */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: 'rgba(255, 255, 255, 0.05)', // Glass effect
              border: '2px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '48px',
              padding: '60px',
              width: '1100px',
              height: '550px',
              boxShadow: `0 40px 80px -20px ${themeColor}50`, // Glowing shadow
            }}
          >
            {/* Left Side: Text Info */}
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, paddingRight: '60px', overflow: 'hidden' }}>
              
              {/* Top Badge */}
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '24px' }}>
                <div style={{ display: 'flex', backgroundColor: `${themeColor}20`, padding: '10px 20px', borderRadius: '30px', border: `2px solid ${themeColor}50` }}>
                  <span style={{ color: themeColor, fontSize: '22px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '2px' }}>PrimeMart Verified</span>
                </div>
              </div>
              
              {/* Title */}
              <h1 style={{ 
                color: 'white', 
                fontSize: '64px', 
                fontWeight: 900, 
                lineHeight: 1.1, 
                margin: 0, 
                marginBottom: '20px',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                wordBreak: 'break-word'
              }}>
                {title}
              </h1>
              
              {/* Subtitle (Bio / Price) */}
              <p style={{ 
                color: '#a1a1aa', 
                fontSize: '32px', 
                margin: 0, 
                marginBottom: '40px', 
                lineHeight: 1.4,
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                wordBreak: 'break-word'
              }}>
                {subtitle}
              </p>
              
              {/* CTA Button */}
              <div style={{ display: 'flex', backgroundColor: themeColor, color: '#000', padding: '18px 45px', borderRadius: '40px', fontSize: '28px', fontWeight: 'bold', width: 'auto', maxWidth: '100%', boxShadow: `0 15px 30px -10px ${themeColor}` }}>
                <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{link}</span>
              </div>
            </div>

            {/* Right Side: Image */}
            {image && (
              <div style={{ display: 'flex', width: '400px', height: '100%', borderRadius: '36px', overflow: 'hidden', border: `6px solid ${themeColor}60`, backgroundColor: '#121212', flexShrink: 0 }}>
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