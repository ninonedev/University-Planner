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
            __html: `(function(){if(window.__lgSpecular)return;window.__lgSpecular=1;var raf=0,ev=null;window.addEventListener('pointermove',function(e){ev=e;if(raf)return;raf=requestAnimationFrame(function(){raf=0;if(!ev)return;var el=ev.target&&ev.target.closest?ev.target.closest('.lg-tilt-card'):null;if(!el)return;var r=el.getBoundingClientRect();el.style.setProperty('--spot-x',(ev.clientX-r.left).toFixed(1)+'px');el.style.setProperty('--spot-y',(ev.clientY-r.top).toFixed(1)+'px');});},{passive:true});})();`,
          }}
        />
      </body>
    </html>
  );
}
