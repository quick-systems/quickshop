import { githubAppConfig, githubWriter } from "@/lib/theme-github-app";
import { themesRepo } from "@/lib/theme-review";

export function appWriter(env = process.env) {
  const config = githubAppConfig(env);
  const repo = themesRepo(env);
  return config && repo ? githubWriter({ config, repo }) : null;
}
