export const viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Uni-Planner",
  description: "Academic workspace and planner",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="referrer" content="no-referrer" />
      </head>
      <body className="min-h-full flex flex-col bg-[#0d0d11]">
        {children}
      
        <script
          data-lg-specular="1"
          dangerouslySetInnerHTML={{
            __html: `(function(){if(window.__lgSpecular)return;window.__lgSpecular=1;var last=null;window.addEventListener('pointermove',function(e){var el=e.target&&e.target.closest?e.target.closest('.apple-liquid-glass, .apple-liquid-pill, .apple-liquid-glass-active, .liquid-glass-active, .lg-tilt-card, .liquid-glass-card'):null;if(!el){last=null;return;}var r=el.getBoundingClientRect();el.style.setProperty('--lg-x',(e.clientX-r.left)+'px');el.style.setProperty('--lg-y',(e.clientY-r.top)+'px');last=el;},{passive:true});})();`,
          }}
        />
      </body>
    </html>
  );
}
