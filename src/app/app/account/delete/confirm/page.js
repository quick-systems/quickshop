import { redirect } from "next/navigation";

export default function DeleteConfirmPage() {
  redirect("/app/account/delete");
}
