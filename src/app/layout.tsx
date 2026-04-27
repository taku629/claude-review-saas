import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Claude Review — AI-Powered Code Reviews",
  description:
    "Automated, intelligent code reviews for your GitHub pull requests using Claude AI. Catch bugs, improve code quality, and ship with confidence.",
  keywords: ["code review", "AI", "Claude", "GitHub", "pull requests"],
  openGraph: {
    title: "Claude Review — AI-Powered Code Reviews",
    description:
      "Automated, intelligent code reviews for your GitHub pull requests using Claude AI.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="font-sans antialiased bg-neutral-950 text-neutral-100 min-h-screen">
        {children}
      </body>
    </html>
  );
}
