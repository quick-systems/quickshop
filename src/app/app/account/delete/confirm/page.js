'use client';

import { useSession, signOut } from 'next-auth/react';
import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function DeleteConfirm() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  useEffect(() => {
    if (authStatus === 'loading') return;

    if (!session) {
      router.replace('/');
      return;
    }

    const deleteUser = async () => {
      if (!token) {
        router.replace('/app/account');
        return;
      }

      try {
        const res = await fetch(`/api/account?token=${encodeURIComponent(token)}`, { method: "DELETE" });

        const data = await res.json();

        if (!data.error) {
          await signOut({ redirect: false });
          router.replace('/');
        } else {
          console.warn('API error:', data.message);
          router.replace('/app/account');
        }
      } catch (error) {
        console.error('Request failed:', error);
        router.replace('/app/account');
      }
    };

    deleteUser();
  }, [session, authStatus, router, token]);

  return (
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
      <h1 className="text-4xl font-black">Deleting your account...</h1>
    </div>
  );
}

export default function DeleteConfirmPage() {
  return (
    <Suspense fallback={null}>
      <DeleteConfirm />
    </Suspense>
  );
}
