"use client";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { META_PIXEL_ID, fbqTrack } from "@/lib/metaPixel";

/** Código base do Pixel + PageView a cada troca de página (nunca no /admin). */
export function MetaPixel() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; } // o primeiro PageView sai no código base
    fbqTrack("PageView");
    if (pathname === "/") fbqTrack("ViewContent", { content_name: "Caderno PenseiAzul Edição 001", content_type: "product", currency: "BRL" });
  }, [pathname]);

  if (pathname?.startsWith("/admin")) return null;

  return (
    <Script id="meta-pixel" strategy="afterInteractive">{`
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.disablePushState=!0;n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${META_PIXEL_ID}');fbq('track','PageView');
if(location.pathname==='/')fbq('track','ViewContent',{content_name:'Caderno PenseiAzul Edição 001',content_type:'product',currency:'BRL'});
`}</Script>
  );
}
