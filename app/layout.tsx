import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'MiniDrama — séries em episódios curtos', description: 'Descubra minisséries e mini doramas em formato vertical.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-BR"><body>{children}</body></html>; }
