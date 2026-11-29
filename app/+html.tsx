import React from 'react';
import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';

export default function RootHtml({ children }: { children: React.ReactNode }) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } =
    useServerDocumentContext();

  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"
        />
        <title>WorkVoice by Dreki Solutions — Voice-to-PDF Field Invoicing</title>
        <meta
          name="description"
          content="Speak the job in the cab, send an itemized PDF invoice before you shift into drive. Veteran-built by Dreki Solutions for solo trades and field crews on Android and iPhone."
        />
        <meta name="theme-color" content="#141414" />
        <link rel="manifest" href="/manifest.json" />

        {/* Apple iOS Web Truck-Cab PWA Meta */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="WorkVoice" />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png"
        />

        <ScrollViewStyleReset />
        {headNodes}
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body {
                background-color: #141414;
                color: #E8E8E8;
                scroll-behavior: smooth;
                -webkit-font-smoothing: antialiased;
              }
              @media all and (display-mode: standalone) {
                body {
                  padding-top: env(safe-area-inset-top);
                  padding-bottom: env(safe-area-inset-bottom);
                }
              }
              [role="button"], [role="link"] {
                cursor: pointer;
              }
              [role="button"]:focus-visible,
              [role="link"]:focus-visible,
              input:focus-visible,
              textarea:focus-visible {
                outline: 2px solid #C4A05A;
                outline-offset: 2px;
              }
              @media (prefers-reduced-motion: reduce) {
                html {
                  scroll-behavior: auto;
                }
              }
            `,
          }}
        />
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
