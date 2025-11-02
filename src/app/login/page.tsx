import { signIn } from "./signInAction";
import { signInWithGoogle } from "./signInWithGoogle";

export const metadata = { title: "Giriş - Masa Tenisi Platformu" };

// Next 15: searchParams -> Promise; önce await!
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const error = typeof sp?.error === "string" ? decodeURIComponent(sp.error) : undefined;
  const next = typeof sp?.next === "string" ? sp.next : "/";

  return (
    <div className="mx-auto mt-20 max-w-sm space-y-4">
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <form action={signIn} className="space-y-4 rounded-lg border bg-white p-6 shadow-md">
        <h1 className="text-xl font-semibold text-center">Giriş Yap</h1>
        <input
          name="email"
          type="email"
          placeholder="E-posta"
          required
          className="w-full rounded border px-3 py-2 text-sm"
        />
        <input
          name="password"
          type="password"
          placeholder="Şifre"
          required
          className="w-full rounded border px-3 py-2 text-sm"
        />
        <input type="hidden" name="next" value={next} />
        <button
          type="submit"
          className="w-full rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Giriş
        </button>
      </form>

      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <button className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm hover:bg-gray-50">
          Google ile devam et
        </button>
      </form>
    </div>
  );
}
