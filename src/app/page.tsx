import { redirect } from "next/navigation";

import { HOME_PATH } from "@/lib/routes";

/**
 * There is no landing page. The proxy has already sent signed-out visitors to
 * log in, so anyone who gets here goes to their lists.
 */
export default function Home() {
  redirect(HOME_PATH);
}