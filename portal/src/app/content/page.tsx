import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth/next';
import ImageGenerator from '@/components/ImageGenerator';

export const metadata = {
  title: 'Content Generator | 1INAI',
  description: 'Generate images using AI',
};

export default async function ContentPage() {
  const session = await getServerSession();

  if (!session) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-slate-950">
      <ImageGenerator />
    </div>
  );
}
