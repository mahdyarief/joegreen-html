import { href, redirect } from "react-router";

export async function clientLoader() {
  throw redirect(href("/master-data/truck"));
}
