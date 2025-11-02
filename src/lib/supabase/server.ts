import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

/** RSC/SSR: sadece okuma (cookie yazılmaz) */
export async function createRSCClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set() {},
        remove() {},
      },
    }
  );
}

/** Server Actions / Route Handlers: okuma + yazma */
export async function createActionClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          // Next 15: cookieStore.set mevcut; tip dar olduğu için cast
          (cookieStore as unknown as { set: (n: string, v: string, o?: CookieOptions) => void })
            .set(name, value, options);
        },
        remove(name: string, options: CookieOptions) {
          (cookieStore as unknown as { set: (n: string, v: string, o?: CookieOptions) => void })
            .set(name, "", { ...options, maxAge: 0 });
        },
      },
    }
  );
}
