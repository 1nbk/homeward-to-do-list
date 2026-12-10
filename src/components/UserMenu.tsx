import { logOut } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth";

import { secondaryButtonClass } from "./styles";

/**
 * The signed-in user's email and the log out button.
 *
 * Logging out is a form that POSTs to a Server Action. It is deliberately not
 * a link: a GET request could be triggered by a prefetch or by another site.
 */
export async function UserMenu() {
  const { user } = await getCurrentUser();
  if (!user) return null;

  return (
    <>
      <span
        className="hidden min-w-0 truncate text-sm text-muted sm:inline"
        title={user.email ?? undefined}
      >
        <span className="sr-only">Signed in as </span>
        {user.email}
      </span>
      <form action={logOut}>
        <button type="submit" className={`${secondaryButtonClass} whitespace-nowrap`}>
          Log out
        </button>
      </form>
    </>
  );
}
